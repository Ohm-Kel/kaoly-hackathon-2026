"""Build web/data/parts-model.json and stock.json.

The model ranks catalogue parts from the customer's words, machine type and brand:
word frequencies (TF-IDF) and logistic regression, both small enough to run in TypeScript.
It is measured on later visits it has never seen, then refitted on all the history.

Run: python3 scripts/data/build_parts.py
"""
import json
from collections import defaultdict

import numpy as np
import pandas as pd
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression

from common import OUT, load_visits, paris

CUT = pd.Timestamp("2026-06-01")
MIN_WEIGHT = 0.2  # smaller weights are dropped; accuracy below is measured after dropping them

V = load_visits()
EQ = paris("parc/parc_equipements.csv").set_index("equipement_id")
CAT = paris("stock/catalogue_pieces.csv").set_index("ref")
STAFF = paris("rh/salaries.csv").set_index("matricule")


def text(symptom, kind, brand):
    return f"{symptom} T_{kind.replace(' ', '_')} B_{brand}"


r = V[V.done & V.type.eq("depannage") & V.is_eq & V.ref.isin(CAT.index)].copy()
r["kind"], r["brand"] = r["eq"].map(EQ.type), r["eq"].map(EQ.marque)
r["x"] = [text(s if pd.notna(s) else "", k, b) for s, k, b in zip(r.symptom, r.kind, r.brand)]


def fit(rows):
    vec = TfidfVectorizer(ngram_range=(1, 2), min_df=3)
    clf = LogisticRegression(max_iter=600, C=5).fit(vec.fit_transform(rows.x), rows.ref)
    w = np.round(clf.coef_, 2)
    return vec, np.where(np.abs(w) <= MIN_WEIGHT, 0, w), np.round(clf.intercept_, 3), clf.classes_


def fits_brand(refs, brand):
    b = np.array([CAT.marque[x] for x in refs])
    return (b == brand) | ~np.isin(b, EQ.marque.dropna().unique())


def top3(model, rows):
    vec, w, b, classes = model
    s = vec.transform(rows.x) @ w.T + b
    allowed = {m: fits_brand(classes, m) for m in rows.brand.unique()}
    s = np.where(np.stack([allowed[m] for m in rows.brand]), s, -np.inf)
    return classes[np.argsort(-s, axis=1, kind="stable")[:, :3]]


train, test = r[r.date < CUT], r[(r.date >= CUT) & r.result.eq("piece_a_commander")]
model = fit(train)
got = top3(model, test)
usual = train.groupby(["kind", "brand"]).ref.agg(lambda s: list(s.value_counts().index[:3])).to_dict()
metrics = {}
for branch, label in (("Gennevilliers", "Paris"), ("Vénissieux", "Lyon")):
    m = test.branch.eq(branch).values
    hit = np.array([a in g for a, g in zip(test.ref, got)])
    base = np.array([a in usual.get((k, b), []) for a, k, b in zip(test.ref, test.kind, test.brand)])
    metrics[label] = dict(n=int(m.sum()), top3=round(float(hit[m].mean()), 3), baseline=round(float(base[m].mean()), 3))
print(metrics)

vec, w, b, classes = fit(r)
names = vec.get_feature_names_out()
features = {}
for j, term in enumerate(names):
    k = np.nonzero(w[:, j])[0]
    features[term] = [round(float(vec.idf_[j]), 4), [int(i) for i in k], [float(x) for x in w[k, j]]]

evidence = defaultdict(dict)  # ref -> "type|brand" -> [repairs, latest three record IDs]
for (ref, kind, brand), g in r.sort_values("date").groupby(["ref", "kind", "brand"]):
    evidence[ref][f"{kind}|{brand}"] = [len(g), list(g.id.tail(3))[::-1]]

dump = lambda name, x: (OUT / name).write_text(json.dumps(x, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
sample = r.sample(300, random_state=7)
dump("parts-model.json", dict(
    trainedOn=len(r), testedFrom="2026-06-01", metrics=metrics, classes=list(classes), intercept=[float(x) for x in b],
    features=features, evidence=evidence,
    catalogue={ref: [c.libelle.strip(), c.marque if c.marque in set(EQ.marque) else None] for ref, c in CAT.iterrows()}))
fixture = OUT.parents[1] / "scripts/data/fixtures/parts_parity.json"
fixture.parent.mkdir(exist_ok=True)
fixture.write_text(json.dumps([dict(symptom=s if pd.notna(s) else "", type=k, brand=m, top3=list(t)) for s, k, m, t in
                               zip(sample.symptom, sample.kind, sample.brand, top3((vec, w, b, classes), sample))], ensure_ascii=False))

site = {"Gennevilliers": "Paris", "Vénissieux": "Lyon"}
stock = defaultdict(list)  # ref -> [branch, quantity, technician ID or null, technician name or null]
for ref, row in paris("stock/stock_magasins.csv").set_index("ref").astype(int).iterrows():
    for branch, col in (("Paris", "stock_gennevilliers"), ("Lyon", "stock_venissieux")):
        if row[col] > 0:
            stock[ref].append([branch, int(row[col]), None, None])
for v in paris("stock/stock_vehicules.csv").itertuples():
    t = STAFF.loc[v.technicien]
    if int(v.quantite) > 0 and pd.isna(t.date_sortie):
        stock[v.ref].append([site[t.site], int(v.quantite), v.technicien, f"{t.prenom} {t.nom}"])
dump("stock.json", stock)
print({p.name: p.stat().st_size // 1024 for p in OUT.glob("*.json")}, "KB")

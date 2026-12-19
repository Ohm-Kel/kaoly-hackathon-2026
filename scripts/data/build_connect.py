"""Build the data behind automatic quotes, the API and the file import.

- web/data/quotes.json   price of past replacement quotes, by machine type
- web/data/repairs.json  parts replaced and maintenance done in the last 180 days, by customer
- web/data/sources.json  what was read from each company tool
- web/public/exemple-planning.csv  an extract of the real December schedule, to try the import

Run: python3 scripts/data/build_connect.py
Deterministic rules only: no language model and no manual values.
"""
import json

import pandas as pd

from common import DATA, OUT, TODAY, load_visits, lyon, numbers, paris

WINDOW = 180
FEW = 20  # below this many past quotes, a machine type uses the general price


def write(name, obj):
    (OUT / name).write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")


# 1. Past replacement quotes ------------------------------------------------------------
q = paris("commerce/devis.csv")
q["m"] = numbers(q.montant_ht)
q = q[q.m > 0]
general = "Remplacement équipement"


def spread(s):
    return dict(n=int(len(s)), low=round(float(s.quantile(.25)), 2), mid=round(float(s.median()), 2), high=round(float(s.quantile(.75)), 2))


quotes = {k[len("Remplacement "):]: spread(g.m) for k, g in q[q.objet.str.startswith("Remplacement ")].groupby("objet") if len(g) >= FEW and k != general}
write("quotes.json", dict(byType=quotes, general=spread(q[q.objet.eq(general)].m)))

# 2. Recent repairs and maintenance ------------------------------------------------------
V = load_visits().drop_duplicates("id")
CAT = set(paris("stock/catalogue_pieces.csv").ref)
sage, ebp = paris("finance/factures_idf_sage.csv"), lyon("finance/factures_lyon_ebp.csv")
INVOICE = {**dict(zip(sage.intervention_id, sage.numero)), **dict(zip(ebp["Réf. bon"], ebp["N° pièce"]))}
names = dict(zip(*[paris("crm/clients_idf_sellsy.csv")[c] for c in ("id_client", "raison_sociale")]))
names |= dict(zip(*[lyon("crm/clients_lyon_ebp.csv")[c] for c in ("Code", "Nom")]))
recent = V[V.done & (V.date >= TODAY - pd.Timedelta(days=WINDOW)) & (V.date < TODAY)].sort_values("date", ascending=False)
iso = lambda d: d.strftime("%Y-%m-%d")
fixed = recent[recent.result.eq("resolu") & recent.ref.isin(CAT) & recent.plain.str.contains("rempla|change")]
repairs = {c: [[r.id, iso(r.date), r.ref, INVOICE.get(r.id)] for r in g.itertuples()] for c, g in fixed.groupby("client")}
care = {c: [g.iloc[0].id, iso(g.iloc[0].date)] for c, g in recent[recent.type.eq("preventive")].groupby("client")}
write("repairs.json", dict(days=WINDOW, names=names, repairs=repairs, maintenance=care))

# 3. What was read -------------------------------------------------------------------------
rows = lambda path, sep=",": len(pd.read_csv(DATA / path, sep=sep, dtype=str, encoding="utf-8-sig"))
write("sources.json", [
    dict(branch="Paris", tool="Sellsy", what="Clients", rows=rows("crm/clients_idf_sellsy.csv")),
    dict(branch="Paris", tool="Application terrain", what="Interventions", rows=rows("interventions/interventions_idf.csv")),
    dict(branch="Paris", tool="Sage", what="Factures", rows=rows("finance/factures_idf_sage.csv")),
    dict(branch="Lyon", tool="EBP", what="Clients", rows=rows("crm/clients_lyon_ebp.csv", ";")),
    dict(branch="Lyon", tool="EBP", what="Interventions", rows=rows("interventions/interventions_lyon.csv", ";")),
    dict(branch="Lyon", tool="EBP", what="Factures", rows=rows("finance/factures_lyon_ebp.csv", ";")),
])

# 4. An extract to try the import ------------------------------------------------------------
plan = paris("interventions/interventions_planifiees.csv")
keep = pd.concat([plan[plan.type.eq(t) & plan.agence.eq(a)].head(n) for t, a, n in
                  [("revisite", "Gennevilliers", 8), ("revisite", "Vénissieux", 4), ("preventive", "Gennevilliers", 4), ("preventive", "Vénissieux", 2), ("depannage", "Gennevilliers", 2)]])
keep.sort_values("date_prevue").to_csv(OUT.parent / "public" / "exemple-planning.csv", index=False)
print("quotes", {k: (v["n"], v["mid"]) for k, v in quotes.items()}, "| repairs", sum(map(len, repairs.values())), "| maintenance", len(care), "| extract", len(keep))

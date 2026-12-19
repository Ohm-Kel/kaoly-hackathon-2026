"""Check web/data/*.json against the raw files, using plain csv (not the builder's code).

Run: python3 scripts/data/validate_visits.py
"""
import csv
import json
import re
from datetime import date

from common import DATA, OUT


def rows(path, sep=","):
    with open(DATA / path, encoding="utf-8-sig", newline="") as f:
        return list(csv.DictReader(f, delimiter=sep))


def day(s):
    s = s.split(" ")[0]
    if re.match(r"\d{4}-", s):
        return s
    d, m, y = s.split("/")
    return f"{2000 + int(y) if len(y) == 2 else int(y)}-{int(m):02d}-{int(d):02d}"


idf = {r["intervention_id"]: (r["client_ref"], day(r["debut_intervention"]) if r["debut_intervention"] else None, r["compte_rendu"], r["equipement_id"]) for r in rows("interventions/interventions_idf.csv")}
lyo = {r["N° bon"]: (r["Code client"], day(r["Date interv"]) if r["Date interv"] else None, r["Observations"], r["Matériel"]) for r in rows("interventions/interventions_lyon.csv", ";")}
hist = {**idf, **lyo}
inv = {r["numero"]: r["client_ref"] for r in rows("finance/factures_idf_sage.csv")}
inv |= {r["N° pièce"]: r["Code client"] for r in rows("finance/factures_lyon_ebp.csv", ";")}
eq = {r["equipement_id"]: r for r in rows("parc/parc_equipements.csv")}
cat = {r["ref"]: r["libelle"] for r in rows("stock/catalogue_pieces.csv")}
wh = {r["ref"]: r for r in rows("stock/stock_magasins.csv")}
van = {(r["technicien"], r["ref"]): int(r["quantite"]) for r in rows("stock/stock_vehicules.csv")}
staff = {r["matricule"]: r for r in rows("rh/salaries.csv")}
ct = {r["contrat_id"]: r for r in rows("contrats/contrats_maintenance.csv")}
plan = {r["planif_id"]: r for r in rows("interventions/interventions_planifiees.csv")}
KEYS = "id date slot branch status type priority customer equipment technician contract problem expectedPart originId dispatchNote history preflight".split()

BRANCH = {"Paris": "Gennevilliers", "Lyon": "Vénissieux"}
STATUS = {"in_progress": "en_cours", "scheduled": "planifiee", "awaiting_part": "en_attente_piece"}
SEED = OUT.parent / "lib/db/seed/visits.json"  # the facts the app already shows
errors = []


def check(ok, v, msg):
    if not ok:
        errors.append(f"{v['id']}: {msg}")


def validate(v):
    p = plan[v["id"]]
    check(list(v) == KEYS, v, "keys differ from the contract")
    got = (v["date"], v["slot"], BRANCH[v["branch"]], STATUS[v["status"]], v["type"], v["priority"], v["customer"]["id"], v["customer"]["name"], v["equipment"]["id"], v["technician"]["id"])
    want = tuple(p[k] for k in "date_prevue creneau_prevu agence statut type priorite client_ref client_nom equipement_id technicien".split())
    check(got == want, v, f"planning fields differ {got} {want}")
    e, t, cl = eq[p["equipement_id"]], staff[p["technicien"]], p["client_ref"]
    check((v["equipment"]["type"], v["equipment"]["brand"]) == (e["type"], e["marque"]), v, "equipment")
    check(v["technician"]["name"] == f"{t['prenom']} {t['nom']}", v, "technician name")
    if v["contract"]:
        c = ct[v["contract"]["id"]]
        check((c["client_ref"], c["statut"], c["formule"]) == (cl, "actif", v["contract"]["plan"]), v, "contract")
    for h in v["history"]:
        c, d, note, _ = hist[h["sourceId"]]
        check(c == cl and d == h["date"] and h["note"].endswith(note), v, f"history {h['sourceId']}")
    dates = [h["date"] for h in v["history"]]
    check(dates == sorted(dates, reverse=True), v, "history order")
    pf = v["preflight"]
    check(pf["necessity"]["status"] in ("needed", "to_check"), v, "necessity status")
    for s in pf["necessity"]["evidence"]:
        owner = hist[s][0] if s in hist else inv.get(s) or (cl if s in eq else None)
        check(owner == cl, v, f"evidence {s}")
    for c in pf["concerns"]:
        s = c["sourceId"]
        owner = hist[s][0] if s in hist else eq[s]["client_ref"]
        check(owner == cl, v, f"concern {s}")
        check(s not in hist or hist[s][1] == c["date"], v, f"concern date {s}")
        check(c["date"] is None or date.fromisoformat(c["date"]) <= date(2026, 12, 1), v, "concern in the future")
    for q in pf["parts"]:
        check(q["ref"] in cat and q["label"] == cat[q["ref"]], v, f"part {q['ref']}")
        for s in q["stock"]:
            m = re.match(r"Véhicule (E\d+)", s["place"])
            n = van[(m[1], q["ref"])] if m else int(wh[q["ref"]]["stock_" + {"Gennevilliers": "gennevilliers", "Vénissieux": "venissieux"}[s["place"].split()[1]]])
            check(n == s["qty"] > 0, v, f"stock {q['ref']} {s}")


if __name__ == "__main__":
    visits = json.loads((OUT / "visits.json").read_text("utf-8"))
    samples = json.loads((OUT / "samples.json").read_text("utf-8"))
    for v in visits:
        validate(v)
    if SEED.exists():
        for s in json.loads(SEED.read_text("utf-8")):
            v = next(x for x in visits if x["id"] == s["id"])
            diff = [k for k in s if v.get(k) != s[k]]
            check(not diff, v, f"facts differ from the app: {[(k, v.get(k), s[k]) for k in diff]}")
    if {v["id"] for v in visits} != set(plan) or len(visits) != 190:
        errors.append("visits.json does not hold exactly the 190 planned visits")
    if len(samples) != 3 or any(s not in visits for s in samples):
        errors.append("samples.json is not three records of visits.json")
    print("\n".join(errors[:30]) or f"OK: {len(visits)} visits and {len(samples)} samples match the raw files")
    raise SystemExit(bool(errors))

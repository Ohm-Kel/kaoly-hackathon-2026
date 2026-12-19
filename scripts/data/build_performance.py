"""Build web/data/performance.json: the last twelve months by branch, and who works from 1 to 5 December.

Only recorded facts. Projections are computed, and labelled, in web/lib/intelligence/performance.ts.

Run: python3 scripts/data/build_performance.py
"""
import json

import pandas as pd

from common import OUT, TODAY, YEAR_AGO, dates, load_visits, lyon, numbers, paris

NAME = {"Gennevilliers": "Paris", "Vénissieux": "Lyon"}
v = load_visits()
v["b"] = v.branch.map(NAME)
year = v[(v.date >= YEAR_AGO) & (v.date < TODAY)]
p, l = paris("finance/factures_idf_sage.csv"), lyon("finance/factures_lyon_ebp.csv")
F = pd.concat([
    pd.DataFrame(dict(id=p.numero, b="Paris", kind=p.nature, visit=p.intervention_id, date=dates(p.date_facture), ht=numbers(p.montant_ht),
                      ttc=numbers(p.montant_ttc), due=dates(p.date_echeance), paid=dates(p.date_reglement))),
    pd.DataFrame(dict(id=l["N° pièce"], b="Lyon", kind=l["Nature"].str.lower(), visit=l["Réf. bon"], date=dates(l["Date"]), ht=numbers(l["Total HT"]),
                      ttc=numbers(l["Total TTC"]), due=dates(l["Echéance"]), paid=dates(l["Réglée le"])))], ignore_index=True).drop_duplicates("id")
F = F[F.date < TODAY]
done = dict(zip(v.id, v.date.dt.normalize()))
F["lag"] = (F.date.dt.normalize() - pd.to_datetime(F.visit.map(done))).dt.days
out = {}
for b in ("Paris", "Lyon"):
    y, f = year[(year.b == b) & year.done], F[F.b == b]
    repairs, recent = y[y.type == "depannage"], f[f.date >= YEAR_AGO]
    late = f[(f.paid.isna() | (f.paid >= TODAY)) & (f.due < TODAY)]
    out[b] = dict(visits=len(y), repairs=len(repairs), fixed=round(float(repairs.result.eq("resolu").mean()) * 100, 1),
                  partMissing=round(float(repairs.result.eq("piece_a_commander").mean()) * 100, 1),
                  invoiceDays=int(recent[recent.lag >= 0].lag.median()), invoicedHT=round(float(recent.ht.sum())),
                  visitsHT=round(float(recent[recent.kind == "intervention"].ht.sum())), lateCount=len(late), lateTTC=round(float(late.ttc.sum()), 2))
w = paris("rh/planning_techniciens.csv")
w = w[w.date.between("2026-12-01", "2026-12-05") & w.statut.eq("travail")]
(OUT / "performance.json").write_text(json.dumps(dict(branches=out, working={d: sorted(g.matricule) for d, g in w.groupby("date")}), ensure_ascii=False, indent=1) + "\n")
print(out, {d: len(g) for d, g in w.groupby("date")})

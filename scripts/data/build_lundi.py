"""Build web/data/lundi.json: the two finance lists behind the Lundi actions.

1. Completed visits with no invoice found that can still be invoiced (accounting rule: six weeks).
   Only facts are exported. The app prices them with its own pricing engine.
2. Overdue invoices with no reminder recorded.

Run: python3 scripts/data/build_lundi.py
"""
import json
import re

import pandas as pd

from common import OUT, TODAY, YEAR_AGO, dates, load_visits, lyon, numbers, paris

CUTOFF = pd.Timedelta(days=42)
V = load_visits()
EQ = paris("parc/parc_equipements.csv").set_index("equipement_id")
CT = paris("contrats/contrats_maintenance.csv").set_index("contrat_id")
CT["a"], CT["z"] = dates(CT.date_debut), dates(CT.date_fin)
used = paris("interventions/pieces_utilisees.csv")
CAT = set(paris("stock/catalogue_pieces.csv").ref)
names = dict(zip(*[paris("crm/clients_idf_sellsy.csv")[c] for c in ("id_client", "raison_sociale")]))
names |= dict(zip(*[lyon("crm/clients_lyon_ebp.csv")[c] for c in ("Code", "Nom")]))

p, l = paris("finance/factures_idf_sage.csv"), lyon("finance/factures_lyon_ebp.csv")
F = pd.concat([
    pd.DataFrame(dict(id=p.numero, branch="Paris", client=p.client_ref, kind=p.nature, visit=p.intervention_id, date=dates(p.date_facture),
                      ttc=numbers(p.montant_ttc), due=dates(p.date_echeance), paid=dates(p.date_reglement), reminders=numbers(p.nb_relances))),
    pd.DataFrame(dict(id=l["N° pièce"], branch="Lyon", client=l["Code client"], kind=l["Nature"].str.lower(), visit=l["Réf. bon"], date=dates(l["Date"]),
                      ttc=numbers(l["Total TTC"]), due=dates(l["Echéance"]), paid=dates(l["Réglée le"]), reminders=numbers(l["Relances"])))],
    ignore_index=True)


def minutes(x):
    if pd.isna(x):
        return None
    m = re.fullmatch(r"(\d+)h(\d*)", str(x).strip())
    n = int(m[1]) * 60 + int(m[2] or 0) if m else int(float(x))
    return n if n > 0 else None  # negative durations exist in the Paris export


i, b = paris("interventions/interventions_idf.csv"), lyon("interventions/interventions_lyon.csv")
DUR = {**dict(zip(i.intervention_id, i.duree_sur_site_min)), **dict(zip(b["N° bon"], b["Durée"]))}


def plan_on(eq, day):
    c = EQ.contrat_id.get(eq)
    if pd.isna(c) or c not in CT.index:
        return None
    k = CT.loc[c]
    return k.formule if k.a <= day and (pd.isna(k.z) or day <= k.z) else None


# 1. Visits with no invoice, still inside the six-week limit --------------------------
open_ = V[V.done & V.type.eq("depannage") & (V.date >= TODAY - CUTOFF) & (V.date < TODAY) & ~V.id.isin(F.visit.dropna())].sort_values("date")
# Lyon invoices without a job-sheet number: give each to at most one visit of the same customer.
loose = F[F.branch.eq("Lyon") & F.kind.eq("intervention") & F.visit.isna()]
taken, visits = set(), []
dropped = dict(matched=0, unclear_contract=0)
for v in open_.itertuples():
    if v.branch == "Vénissieux":
        hit = next((f.Index for f in loose[loose.client.eq(v.client)].itertuples()
                    if f.Index not in taken and 0 <= (f.date - v.date.normalize()).days <= 60), None)
        if hit is not None:
            taken.add(hit)
            dropped["matched"] += 1
            continue
        if not v.is_eq and v.client in set(CT.client_ref):
            dropped["unclear_contract"] += 1  # free-text machine: contract cover cannot be established
            continue
    parts = [[u.ref_piece, float(u.quantite)] for u in used[used.intervention_id.eq(v.id)].itertuples()]
    if not parts and v.result == "resolu" and v.ref in CAT and re.search("rempla|change", v.plain):
        parts = [[v.ref, 1.0]]
    visits.append(dict(id=v.id, date=v.date.strftime("%Y-%m-%d"), deadline=(v.date.normalize() + CUTOFF).strftime("%Y-%m-%d"),
                       branch="Paris" if v.branch == "Gennevilliers" else "Lyon", customerId=v.client, customer=names.get(v.client, v.client),
                       plan=plan_on(v.eq, v.date.normalize()), minutes=minutes(DUR.get(v.id)), parts=parts))

# 2. Overdue with no reminder --------------------------------------------------------
late = F[(F.date < TODAY) & (F.paid.isna() | (F.paid >= TODAY)) & (F.due < TODAY)]
none = late[late.reminders.fillna(0).eq(0)]
overdue = {}
for branch, g in none.groupby("branch"):
    by = g.groupby("client").agg(total=("ttc", "sum"), n=("id", "size"), oldest=("due", "min"), ids=("id", list), dues=("due", list), sums=("ttc", list)).sort_values("total", ascending=False)
    overdue[branch] = dict(count=len(g), totalTTC=round(float(g.ttc.sum()), 2), blank=int(g.reminders.isna().sum()), top=[
        dict(customerId=c, customer=names.get(c, c), totalTTC=round(float(x.total), 2), invoices=x.ids[:5], count=int(x.n), oldestDue=x.oldest.strftime("%Y-%m-%d"),
             lines=sorted([i, d.strftime("%Y-%m-%d"), round(float(s), 2)] for i, d, s in zip(x.ids, x.dues, x.sums)))
        for c, x in by.head(20).iterrows()])

(OUT / "lundi.json").write_text(json.dumps(dict(uninvoiced=visits, overdue=overdue), ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print("uninvoiced", len(visits), pd.Series([v["branch"] for v in visits]).value_counts().to_dict(), "left out", dropped)
print(pd.Series([v["deadline"] for v in visits]).value_counts().sort_index().to_dict())
print({k: (v["count"], v["totalTTC"], v["blank"], v["top"][0]) for k, v in overdue.items()})

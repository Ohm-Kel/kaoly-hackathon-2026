"""Builds the compact, read-only data the web app needs from the raw Brevane exports.

Run from /web with `npm run data`. Outputs:
  web/lib/pricing/data/parts.json   catalogue: ref -> [label, sell price]
  web/lib/db/seed/visits.json       the 190 planned visits (facts only, no AI)
  web/tests/fixtures/invoices.json  past visits + the amount really invoiced (git-ignored)
"""
import json
import re
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DATA, WEB = ROOT / "data", ROOT / "web"
LYON = dict(sep=";", encoding="utf-8-sig", dtype=str)
LYON_TYPES = {"DEP": "depannage", "RETOUR": "revisite", "CTRL FLUIDE": "controle_etancheite",
              "PREV": "preventive", "INSTAL": "installation", "VISITE": "visite_devis"}


def read(path, **kw):
    return pd.read_csv(DATA / path, low_memory=False, **kw)


def fr_number(s):
    return pd.to_numeric(s.str.replace("[\u00a0\u202f ]", "", regex=True).str.replace(",", "."))


def fr_date(s):
    return pd.to_datetime(s, dayfirst=True, format="mixed", errors="coerce")


def minutes(v):
    """'1h16' -> 76, '45' -> 45"""
    if pd.isna(v):
        return None
    m = re.match(r"(\d+)h(\d*)$", str(v).strip())
    return int(m[1]) * 60 + int(m[2] or 0) if m else int(float(v))


def write(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(obj, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{path.relative_to(ROOT)}: {len(obj)} rows, {path.stat().st_size // 1024} KB")


equipment = read("parc/parc_equipements.csv").drop_duplicates("equipement_id").set_index("equipement_id")
contracts = read("contrats/contrats_maintenance.csv").drop_duplicates("contrat_id").set_index("contrat_id")
contracts["start"] = pd.to_datetime(contracts.date_debut)
contracts["end"] = pd.to_datetime(contracts.date_fin).fillna(pd.Timestamp("2099-01-01"))
contract_clients = set(contracts.client_ref)


def active_contract(equipment_id, date):
    """The installed-base file is the authority on which machine a contract covers."""
    if equipment_id not in equipment.index:
        return None
    ct = equipment.at[equipment_id, "contrat_id"]
    if pd.isna(ct) or ct not in contracts.index:
        return None
    c = contracts.loc[ct]
    return {"id": ct, "plan": c.formule} if c.start <= date <= c.end else None


# 1. Catalogue ---------------------------------------------------------------
catalogue = read("stock/catalogue_pieces.csv")
write(WEB / "lib/pricing/data/parts.json",
      {r.ref: [r.libelle.strip(), round(float(r.prix_vente_ht), 2)] for r in catalogue.itertuples()})

# 2. Planned visits ----------------------------------------------------------
idf = read("interventions/interventions_idf.csv").drop_duplicates("intervention_id")
lyon = read("interventions/interventions_lyon.csv", **LYON)
staff = read("rh/salaries.csv").set_index("matricule")
symptom = {**dict(zip(idf.intervention_id, idf.symptome_client)),
           **dict(zip(lyon["N° bon"], lyon["Panne signalée"]))}
address = {}
for r in read("crm/clients_idf_sellsy.csv", dtype=str).itertuples():
    address[r.id_client] = f"{r.adresse}, {r.code_postal} {r.ville}"
for r in read("crm/clients_lyon_ebp.csv", **LYON).to_dict("records"):
    address[r["Code"]] = f"{r['Adresse 1']}, {r['CP']} {r['Ville']}"
text = lambda v: None if pd.isna(v) else str(v).strip()

visits = []
for p in read("interventions/interventions_planifiees.csv").itertuples():
    eq = equipment.loc[p.equipement_id] if p.equipement_id in equipment.index else None
    tech = staff.loc[p.technicien]
    visits.append(dict(
        id=p.planif_id, date=p.date_prevue, slot=p.creneau_prevu,
        branch="Paris" if p.agence == "Gennevilliers" else "Lyon",
        status={"en_cours": "in_progress", "planifiee": "scheduled", "en_attente_piece": "awaiting_part"}[p.statut],
        type=p.type, priority=p.priorite,
        customer=dict(id=p.client_ref, name=p.client_nom.strip(), address=address.get(p.client_ref)),
        equipment=None if eq is None else dict(id=p.equipement_id, type=eq.type, brand=eq.marque,
                                               model=text(eq.modele), location=text(eq.localisation)),
        technician=dict(id=p.technicien, name=f"{tech.prenom} {tech.nom}"),
        contract=active_contract(p.equipement_id, pd.Timestamp(p.date_prevue)),
        problem=text(symptom.get(p.intervention_origine)),
        expectedPart=text(p.piece_attendue), originId=text(p.intervention_origine),
        dispatchNote=text(p.notes_dispatch)))
write(WEB / "lib/db/seed/visits.json", visits)

# 3. Pricing test set: only visits explicitly linked to an invoice --------------
used = read("interventions/pieces_utilisees.csv").groupby("intervention_id").apply(
    lambda g: [[a, float(b)] for a, b in zip(g.ref_piece, g.quantite)], include_groups=False).to_dict()
sage = read("finance/factures_idf_sage.csv")
sage = sage[(sage.nature == "intervention") & sage.intervention_id.notna()].set_index("intervention_id").montant_ht
ebp = read("finance/factures_lyon_ebp.csv", **LYON)
ebp = ebp[(ebp.Nature == "INTERVENTION") & ebp["Réf. bon"].notna()]
ebp = pd.Series(fr_number(ebp["Total HT"]).values, index=ebp["Réf. bon"])

rows = []


def add(vid, branch, client, eq, vtype, absent, mins, date, invoiced):
    ct = active_contract(eq, date)
    unclear = eq not in equipment.index and client in contract_clients
    rows.append([vid, branch, ct["plan"] if ct else None, vtype, absent, mins, used.get(vid, []),
                 round(float(invoiced), 2), unclear])


for r in idf[idf.intervention_id.isin(sage.index) & (idf.statut != "annulee")].itertuples():
    add(r.intervention_id, "Paris", r.client_ref, r.equipement_id, r.type, r.statut == "client_absent",
        int(r.duree_sur_site_min) if pd.notna(r.duree_sur_site_min) else None,
        pd.Timestamp(r.debut_intervention).normalize(), sage[r.intervention_id])
lyon["date"] = fr_date(lyon["Date interv"])
for r in lyon[lyon["N° bon"].isin(ebp.index) & (lyon.Etat != "ANNULEE")].to_dict("records"):
    add(r["N° bon"], "Lyon", r["Code client"], r["Matériel"], LYON_TYPES[r["Type"]], r["Etat"] == "CLIENT ABSENT",
        minutes(r["Durée"]), r["date"], ebp[r["N° bon"]])
write(WEB / "tests/fixtures/invoices.json", rows)

"""Build web/data/visits.json (190 planned visits) and samples.json (three of them).

Run: python3 scripts/data/build_visits.py
Deterministic rules only: no language model and no manual values.
"""
import json

import pandas as pd

from common import DATA, OUT, TODAY, YEAR_AGO, dates, load_visits, lyon, numbers, paris

SAMPLES = [
    "PLAN-2026-0008",  # Paris: compressor apparently already replaced
    "PLAN-2026-0037",  # Paris: waiting for a part recorded in stock, plus an open point
    "PLAN-2026-0055",  # Lyon: return visit for the voice report and commercial draft
]
MAX_HISTORY = 8
RECENT_PREVENTIVE_DAYS = 60
OPEN_REPAIR_DAYS = 180
GWP = {"R404A": 3922, "R134a": 1430, "R452A": 2140, "R449A": 1397, "R290": 3, "R744": 1}
# marker in the technician's note -> (text, families of parts that would close the point)
CONCERNS = {
    "ventilo condenseur bruyant": ("Ventilateur de condenseur bruyant", ("VCOND",)),
    "evap a nettoyer": ("Évaporateur à nettoyer", ()),
    "armoire ancienne": ("Équipement ancien, remplacement à prévoir", ()),
    "joint cf a prevoir": ("Joint de chambre froide à prévoir", ("JOINT",)),
    "givrage occasionnel": ("Givrage occasionnel", ("VEVAP", "RESIS", "SONDE", "DETEN")),
}

fr = lambda d: d.strftime("%d/%m/%Y")
iso = lambda d: None if pd.isna(d) else d.strftime("%Y-%m-%d")
val = lambda x: None if pd.isna(x) or x == "" else x

V = load_visits()
VI = V.drop_duplicates("id").set_index("id")
BY_CLIENT = {k: g.sort_values("date") for k, g in V.groupby("client")}
PLAN = paris("interventions/interventions_planifiees.csv")
EQ = paris("parc/parc_equipements.csv").set_index("equipement_id")
CT = paris("contrats/contrats_maintenance.csv").set_index("contrat_id")
CAT = paris("stock/catalogue_pieces.csv").set_index("ref")
WH = paris("stock/stock_magasins.csv").set_index("ref").astype(int)
VAN = paris("stock/stock_vehicules.csv")
VAN["quantite"] = VAN.quantite.astype(int)
STAFF = paris("rh/salaries.csv").set_index("matricule")
QUOTES = paris("commerce/devis.csv")
QUOTES["d"] = dates(QUOTES.date_demande)
QUOTES = QUOTES.groupby("client_ref").d.apply(list).to_dict()
sage = paris("finance/factures_idf_sage.csv")
ebp = lyon("finance/factures_lyon_ebp.csv")
INVOICE = {**dict(zip(sage.intervention_id, sage.numero)), **dict(zip(ebp["Réf. bon"], ebp["N° pièce"]))}
ADDRESS = {r.id_client: f"{r.adresse}, {r.code_postal} {r.ville}" for r in paris("crm/clients_idf_sellsy.csv").itertuples()}
ADDRESS |= {r["Code"]: f"{r['Adresse 1']}, {r['CP']} {r['Ville']}" for r in lyon("crm/clients_lyon_ebp.csv").to_dict("records")}
BRANCH = {"Gennevilliers": "Paris", "Vénissieux": "Lyon"}
STATUS = {"en_cours": "in_progress", "planifiee": "scheduled", "en_attente_piece": "awaiting_part"}
name = lambda m: f"{STAFF.prenom[m]} {STAFF.nom[m]}"

# Leak checks. Any check at the customer counts for all its machines, so we under-flag.
EQ["kg"] = numbers(EQ.charge_kg)
EQ["co2"] = EQ.kg * EQ.fluide.map(GWP) / 1000
leak = EQ[EQ.co2 > 5].copy()
last_check = V[V.done & V.type.eq("controle_etancheite")].groupby("client").date.max()
leak["last"] = pd.concat([dates(leak.dernier_controle_etancheite), leak.client_ref.map(last_check)], axis=1).max(axis=1)
leak["limit"] = leak.co2.gt(50).map({True: 183, False: 365})
leak = leak[leak["last"].isna() | ((TODAY - leak["last"]).dt.days > leak.limit)]
LATE = {k: g for k, g in leak.groupby("client_ref")}

# Parts recorded in past repairs, by machine type and brand.
rep = V[V.done & V.type.eq("depannage") & V.is_eq & V.ref.isin(CAT.index)].copy()
rep["t"], rep["b"] = rep["eq"].map(EQ.type), rep["eq"].map(EQ.marque)
USUAL = {k: g.ref.value_counts() for k, g in rep.groupby(["t", "b"])}


def stock(ref, tech, branch):
    """Recorded stock: both warehouses, the assigned van, then the best other vans."""
    out = []
    for place, col in (("Gennevilliers", "stock_gennevilliers"), ("Vénissieux", "stock_venissieux")):
        if ref in WH.index and WH[col][ref] > 0:
            out.append((0 if place == branch else 2, f"Magasin {place}", int(WH[col][ref])))
    vans = VAN[(VAN.ref == ref) & (VAN.quantite > 0)]
    vans = vans[vans.technicien.map(STAFF.date_sortie).isna()]
    for r in vans.itertuples():
        site = STAFF.site[r.technicien]
        rank = -1 if r.technicien == tech else 1 if site == branch else 3
        out.append((rank, f"Véhicule {r.technicien} {name(r.technicien)} ({site})", r.quantite))
    out.sort(key=lambda x: (x[0], -x[2], x[1]))
    fixed = [x for x in out if x[0] in (-1, 0, 2)]
    others = [x for x in out if x[0] in (1, 3)]
    keep = sorted(fixed + others[:3], key=lambda x: x[0])
    return [dict(place=p, qty=q) for _, p, q in keep]


def part(ref, reason, r):
    return dict(ref=ref, label=CAT.libelle[ref], reason=reason, stock=stock(ref, r.technicien, r.agence))


def necessity(r, g):
    bad_machine = EQ.client_ref[r.equipement_id] != r.client_ref
    if r.type == "revisite":
        origin = VI.loc[r.intervention_origine]
        fix = g[g.type.eq("revisite") & g.done & g.result.eq("resolu") & g.ref.eq(r.piece_attendue)
                & g.plain.str.contains("rempla|change") & (g.date >= origin.date)]
        if len(fix):
            f = fix.iloc[0]
            same = f["eq"] == r.equipement_id
            reason = (f"La pièce {r.piece_attendue} semble déjà remplacée le {fr(f.date)} "
                      f"({f.id}, intervention notée résolue).")
            evidence = [r.intervention_origine, f.id]
            if INVOICE.get(f.id):
                reason += f" Cette intervention est déjà facturée ({INVOICE[f.id]})."
                evidence.append(INVOICE[f.id])
            if not same:
                seen = f"« {f['eq']} »" if pd.notna(f["eq"]) else "non précisée"
                reason += f" Machine notée : {seen}, à confirmer."
            return dict(status="to_check", reason=reason + " À vérifier avec le client avant le départ.", evidence=evidence)
        return dict(status="needed", evidence=[r.intervention_origine],
                    reason=f"Pièce {r.piece_attendue} demandée le {fr(origin.date)} ; aucun remplacement retrouvé depuis.")
    if bad_machine:
        return dict(status="to_check", evidence=[r.equipement_id],
                    reason=f"La machine {r.equipement_id} est enregistrée chez un autre client "
                           f"({EQ.client_ref[r.equipement_id]}). Machine à confirmer avant le départ.")
    if r.type == "preventive":
        past = g[g.type.eq("preventive") & g.done]
        if len(past) and (TODAY - past.iloc[-1].date).days <= RECENT_PREVENTIVE_DAYS:
            p = past.iloc[-1]
            return dict(status="to_check", evidence=[p.id],
                        reason=f"Une visite préventive a déjà été faite chez ce client le {fr(p.date)} ({p.id}). "
                               "Vérifier si cette nouvelle visite est utile maintenant.")
        return dict(status="needed", evidence=[p for p in past.id.tail(1)],
                    reason=f"Dernière visite préventive retrouvée le {fr(past.iloc[-1].date)}." if len(past)
                    else "Aucune visite préventive retrouvée dans l'historique.")
    return dict(status="needed", evidence=[],
                reason="Dépannage planifié ; rien dans l'historique n'indique qu'il est déjà fait.")


def concerns(r, g):
    out = []
    planned = set(PLAN.intervention_origine.dropna())
    done = g[g.done]
    # 1. Repairs left open on another job, with no later visit that could have closed them.
    for c in done[done.result.isin(["non_resolu", "piece_a_commander"])].itertuples():
        if (TODAY - c.date).days > OPEN_REPAIR_DAYS or c.id in planned:
            continue
        after = done[(done.date >= c.date) & (done.id != c.id)]
        if c.is_eq:
            after = after[(after["eq"] == c.eq) | ~after.is_eq]
        if len(after):
            continue
        what = "pièce à commander" if c.result == "piece_a_commander" else "panne non résolue"
        out.append(dict(text=f"Réparation restée ouverte : {what}, aucun passage retrouvé depuis.", sourceId=c.id, date=iso(c.date)))
    # 2. Points noted on preventive visits in the last 12 months.
    for c in done[done.type.eq("preventive") & (done.date >= YEAR_AGO)].itertuples():
        for marker, (text, families) in CONCERNS.items():
            if marker not in c.plain:
                continue
            after = done[done.date > c.date]
            closed = after.type.eq("preventive").any() or (families and after.ref.fillna("").str.startswith(families).any())
            if marker == "armoire ancienne":
                closed = closed or any(-3 <= (q - c.date.normalize()).days <= 90 for q in QUOTES.get(r.client_ref, []))
            if not closed:
                out.append(dict(text=f"{text} : noté en visite préventive, aucune suite retrouvée. Machine à confirmer sur place.",
                                sourceId=c.id, date=iso(c.date)))
    # 3. Leak checks with no recent trace in our records.
    late = LATE.get(r.client_ref)
    if late is not None:
        late = late.assign(first=late.index != r.equipement_id).sort_values(["first", "co2"], ascending=[True, False])
        for i, m in enumerate(late.head(2).itertuples()):
            seen = f"dernier contrôle retrouvé le {fr(m.last)}" if pd.notna(m.last) else "aucun contrôle retrouvé"
            co2 = f"{m.co2:.1f}".replace(".", ",")
            more = f" {len(late)} machines concernées chez ce client." if i == 0 and len(late) > 2 else ""
            out.append(dict(text=f"Contrôle d'étanchéité à vérifier : {m.type} {m.marque}, {co2} t éq. CO2, "
                                 f"contrôle tous les {6 if m.limit == 183 else 12} mois, {seen} dans nos dossiers.{more}",
                            sourceId=m.Index, date=iso(m.last) or iso(TODAY)))
    return out


def parts(r):
    if r.type == "revisite":
        origin = VI.loc[r.intervention_origine]
        state = ("Le planning la note encore en attente de livraison." if r.statut == "en_attente_piece"
                 else "Le planning la note reçue : à confirmer au magasin." if "reçue" in r.notes_dispatch else "")
        return [part(r.piece_attendue, f"Pièce demandée par le technicien le {fr(origin.date)} ({r.intervention_origine}). {state}".strip(), r)]
    if r.type == "depannage":
        e = EQ.loc[r.equipement_id]
        seen = USUAL.get((e.type, e.marque))
        if seen is None:
            return []
        return [part(ref, f"Pièce citée dans {n} des {seen.sum()} réparations avec pièce sur ce type de machine "
                          f"({e.type}, {e.marque}). Panne non précisée : à confirmer.", r)
                for ref, n in seen.head(3).items()]
    return []


def history(r, g, evidence):
    g = g[g.date.notna()]
    must = g[g.id.isin(evidence)]
    same = g[(g["eq"] == r.equipement_id)].tail(5)
    rest = g.tail(MAX_HISTORY)[::-1]
    h = pd.concat([must, same, rest]).drop_duplicates("id").head(MAX_HISTORY).sort_values("date", ascending=False, kind="stable")
    out = []
    for x in h.itertuples():
        tag = ""
        if not x.is_eq:
            tag = f"[Machine à confirmer : {x.eq}] " if pd.notna(x.eq) else "[Machine non précisée] "
        elif x.eq != r.equipement_id:
            tag = f"[Autre machine : {EQ.type.get(x.eq, x.eq)} {x.eq}] "
        out.append(dict(sourceId=x.id, date=iso(x.date), result=val(x.result) if x.done else x.status.lower().replace(" ", "_"), note=tag + (val(x.note) or "")))
    return out


def contract(r):
    """The installed-base file is the authority on which machine a contract covers."""
    c = EQ.contrat_id[r.equipement_id]
    if pd.isna(c) or c not in CT.index or CT.client_ref[c] != r.client_ref or CT.statut[c] != "actif":
        return None
    return dict(id=c, plan=CT.formule[c])


def visit(r):
    g = BY_CLIENT.get(r.client_ref, V.iloc[0:0])
    e = EQ.loc[r.equipement_id]
    need = necessity(r, g)
    open_points = concerns(r, g)
    origin = val(r.intervention_origine)
    problem = val(VI.symptom[origin]) if origin else None  # the schedule holds no symptom of its own
    return dict(
        id=r.planif_id, date=r.date_prevue, slot=r.creneau_prevu, branch=BRANCH[r.agence], status=STATUS[r.statut],
        type=r.type, priority=r.priorite, customer=dict(id=r.client_ref, name=r.client_nom.strip(), address=ADDRESS.get(r.client_ref)),
        equipment=dict(id=r.equipement_id, type=e.type, brand=val(e.marque), model=val(e.modele), location=val(e.localisation)),
        technician=dict(id=r.technicien, name=name(r.technicien)), contract=contract(r), problem=problem,
        expectedPart=val(r.piece_attendue), originId=origin, dispatchNote=val(r.notes_dispatch),
        history=history(r, g, need["evidence"] + [c["sourceId"] for c in open_points]),
        preflight=dict(necessity=need, parts=parts(r), concerns=open_points))


if __name__ == "__main__":
    visits = [visit(r) for r in PLAN.itertuples(index=False)]
    OUT.mkdir(parents=True, exist_ok=True)
    dump = lambda name, x: (OUT / name).write_text(json.dumps(x, ensure_ascii=False, indent=1, allow_nan=False) + "\n", encoding="utf-8")
    dump("visits.json", visits)
    by_id = {v["id"]: v for v in visits}
    dump("samples.json", [by_id[i] for i in SAMPLES if i in by_id])
    print(len(visits), "visits written")

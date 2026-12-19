"""Loading and normalisation of the Paris (Sellsy/Sage) and Lyon (EBP) exports.

Every path is resolved from the repository root, so scripts run from anywhere.
"""
import re
import unicodedata
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[2]
DATA = ROOT / "data"
OUT = ROOT / "web" / "data"
TODAY = pd.Timestamp("2026-12-01")  # reference date of the export
YEAR_AGO = TODAY - pd.DateOffset(years=1)
REF = r"([A-Z]{3,6}-[A-Z]{3}-\d{3})"
LYON_TYPES = {
    "DEP": "depannage", "RETOUR": "revisite", "PREV": "preventive",
    "CTRL FLUIDE": "controle_etancheite", "INSTAL": "installation", "VISITE": "visite_devis",
}


def paris(path, **kw):
    return pd.read_csv(DATA / path, dtype=str, **kw)


def lyon(path):
    return pd.read_csv(DATA / path, sep=";", encoding="utf-8-sig", dtype=str)


def dates(s):
    """ISO and French dates (two- or four-digit years) can share one column."""
    s = s.astype("string")
    iso = s.str.match(r"^\d{4}-").fillna(False)
    a = pd.to_datetime(s.where(iso), format="mixed", errors="coerce")
    b = pd.to_datetime(s.where(~iso), dayfirst=True, format="mixed", errors="coerce")
    return a.fillna(b)


def numbers(s):
    """'1 140,00' and '1140.00' both become 1140.0."""
    t = s.astype("string").str.replace(r"[\s\u00a0\u202f]", "", regex=True).str.replace(",", ".")
    return pd.to_numeric(t, errors="coerce")


def plain(s):
    if pd.isna(s):
        return ""
    return unicodedata.normalize("NFKD", str(s)).encode("ascii", "ignore").decode().lower()


def load_visits():
    """One table for both branches. `eq` is a machine ID or Lyon free text."""
    p = paris("interventions/interventions_idf.csv").drop_duplicates()
    l = lyon("interventions/interventions_lyon.csv").drop_duplicates()
    a = pd.DataFrame(dict(
        id=p.intervention_id, branch="Gennevilliers", client=p.client_ref, eq=p.equipement_id,
        type=p.type, date=dates(p.debut_intervention), done=p.statut.eq("terminee"),
        status=p.statut, result=p.resultat, note=p.compte_rendu, symptom=p.symptome_client,
        tech=p.technicien))
    b = pd.DataFrame(dict(
        id=l["N° bon"], branch="Vénissieux", client=l["Code client"], eq=l["Matériel"],
        type=l["Type"].map(LYON_TYPES), date=dates(l["Date interv"]), done=l["Etat"].eq("TERMINEE"),
        status=l["Etat"], result=l["Résultat"].str.replace(" ", "_"), note=l["Observations"],
        symptom=l["Panne signalée"], tech=l["Tech"]))
    v = pd.concat([a, b], ignore_index=True)
    v["plain"] = v.note.map(plain)
    used = paris("interventions/pieces_utilisees.csv").drop_duplicates("intervention_id")
    used = used.set_index("intervention_id").ref_piece
    v["ref"] = v.note.fillna("").str.extract(REF)[0].fillna(v.id.map(used))
    v["is_eq"] = v["eq"].str.match(r"^EQ-\d+$").fillna(False).astype(bool)
    return v

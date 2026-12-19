"""Build web/data/durations.json: how long a visit usually takes, per branch and type.

The AI calls when 75% of similar visits are finished, so it rarely interrupts the work.
Checked on the last three months, with an estimate made only from earlier visits.

Run: python3 scripts/data/build_durations.py
"""
import json
import math
import re

import pandas as pd

from common import OUT, TODAY, load_visits, lyon, paris

SHARE = 0.75
SPLIT = TODAY - pd.DateOffset(months=3)


def minutes(x):
    m = re.fullmatch(r"(\d+)h(\d*)", str(x).strip())
    n = int(m[1]) * 60 + int(m[2] or 0) if m else pd.to_numeric(x, errors="coerce")
    return n if n > 0 else None  # negative durations exist in the Paris export


i, b = paris("interventions/interventions_idf.csv"), lyon("interventions/interventions_lyon.csv")
raw = {**dict(zip(i.intervention_id, i.duree_sur_site_min)), **dict(zip(b["N° bon"], b["Durée"]))}
v = load_visits()
v["min"] = pd.to_numeric(v.id.map(raw).map(minutes))
v = v[v.done & v["min"].notna() & v.type.notna()]
v["branch"] = v.branch.map({"Gennevilliers": "Paris", "Vénissieux": "Lyon"})


def usual(d):
    return d.groupby(["branch", "type"])["min"].quantile(SHARE).map(lambda m: math.ceil(m / 5) * 5)


old, new = v[v.date < SPLIT], v[v.date >= SPLIT].copy()
new = new.join(usual(old).rename("guess"), on=["branch", "type"])
check = {k: dict(visits=len(g), finished=round(float((g["min"] <= g.guess).mean()) * 100, 1)) for k, g in new.groupby("branch")}
table = {k: {t: int(m) for (_, t), m in g.items()} for k, g in usual(v).groupby(level=0)}
(OUT / "durations.json").write_text(json.dumps(dict(usual=table, check=check), ensure_ascii=False, indent=1) + "\n")
print(table, check, len(v))

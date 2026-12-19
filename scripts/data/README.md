# Intelligence data: evidence and method

Reference date: 1 December 2026 (day of the export). Rules decide; no language model is used here.

```
python3 scripts/data/build_visits.py      # web/data/visits.json, samples.json
python3 scripts/data/build_parts.py       # web/data/parts-model.json, stock.json
python3 scripts/data/build_lundi.py       # web/data/lundi.json
python3 scripts/data/validate_visits.py   # rereads the raw files and compares every record
cd web && npx tsx ../scripts/data/check_intelligence.ts   # TypeScript against Python
```

Needs pandas and scikit-learn.

Against a running or deployed app (read-only): `node scripts/data/smoke_test.mjs <public URL>`

## Is the visit still needed?

| Status | Rule | Count |
|---|---|---|
| `to_check` | Return visit: a later, completed return visit for the same customer is marked resolved and says the same part was replaced | 49 of 95 |
| `to_check` | Preventive visit: one was completed for this customer in the last 60 days | 12 of 45 |
| `to_check` | The planned machine is registered to another customer | 1 of 50 |
| `needed` | None of the above | 128 |

`to_check` means "call before leaving". Nothing is cancelled. About half of the return visits being
already done is unusually high and may come from how the synthetic data was generated.

## Parts and stock

- Return visits: the part the technician asked for, with its source visit.
- Breakdown visits have no symptom in the schedule, so the preflight lists the parts most often used on that machine
  type and brand, and says so. `POST /api/parts/predict` ranks parts once someone gives the customer's words.
- The ranking (word frequencies and logistic regression) was trained on repairs before 1 June 2026 and tested on later
  visits where the part was missing. Right part in the top three: Paris 68.0% of 1,592, Lyon 70.4% of 297. Simply
  listing the usual parts for that machine scores 51.6% and 50.8%. The shipped model is refitted on all the history.
- It ranks parts; it does not predict breakdowns.
- Stock is the 1 December snapshot of two warehouses and the vans of current staff. A person must confirm it.

## Open points

- Repairs marked unresolved or waiting for a part in the last 180 days, with no later visit that could have closed them.
- Five notes from preventive visits in the last 12 months (noisy condenser fan, dirty evaporator, old unit, cold-room
  seal, occasional icing), unless a later preventive visit, matching part or quote followed.
- Leak checks: charge (kg) x GWP / 1,000 above 5 t (12 months) or 50 t (6 months), with no recent check in our records.
  Any check at the customer counts for all its machines, so this under-reports. Lyon charges are often missing.

A preventive note covers several machines, so the machine is always "to confirm on site". These notes did **not**
predict later breakdowns when we tested them.

## Lundi

- Uninvoiced repairs: completed more than two weeks and less than six weeks ago, with no linked invoice and a price
  above zero. Lyon invoices without a job number are matched by customer and date; Lyon visits with an unclear machine
  and a contract customer are left out. Amounts come from `web/lib/pricing`.
- Overdue invoices: Paris only, because the reminder field is empty on all 238 overdue Lyon invoices.
  This is cash to collect, not extra profit.

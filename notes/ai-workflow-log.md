# AI workflow log: Brévane 2.0

Investigation on 19 December 2026, from about 10:30. One lead session (Claude Opus 5.5 in Claude Code) and three parallel, read-only subagents. No application code was written in this phase.

"Verified" means counted from the supplied files. "Estimate" means it depends on a stated assumption.

The stages below are kept in the order they happened, including figures we later corrected. **Superseded** marks a figure
that must not be quoted; the final figures are in [Final results](#final-results). The method, commands and evidence
are in [`scripts/data/README.md`](../scripts/data/README.md).

## Lead session

**Task:** read the rules and policies, run the loader, size the candidate products, test feasibility, decide.

**Data inspected:** schema, loader output (all 20 files load), contract terms, rate card, warranty memo, accounts, visits, invoices, parts, quotes, contracts, equipment, stock.

| Finding | Status |
|---|---|
| Paris: 3,049 of 12,316 completed first repairs in the last 12 months ended with a part to order (24.8%) | Verified |
| A model using only symptom, machine type and brand put the missing part in its top 3 in 66.5% of 1,592 held-out Paris visits (trained before June 2026, tested from June; top 1: 36.4%). | Verified backtest, first version. **Superseded** by the shipped model |
| In 40.8% of those visits the part was in the top 3 and shows in Gennevilliers stock | Estimate: uses current stock, not stock on the day |
| 164 of 184 visits noting an ageing unit to replace (Sept 2025 to Aug 2026) had no quote for that customer within 90 days | **Superseded**: 168 of 189 |
| 434 completed repairs (1 Dec 2025 to 19 Oct 2026) look billable but have no invoice: Paris 218 (€49.2k), Lyon 216 (€42.7k) | **Superseded**: 436 (Lyon 218). The euro value is an estimate from the rate card |
| 1,718 customers with no contract on file had at least 3 completed repairs in 12 months | Verified |

**Check that changed a number:** the first Lyon unbilled figure was €200k. 23.7% of Lyon non-contract invoices have no job-sheet reference, so unlinked invoices were matched by customer and date, and visits with ambiguous contract cover were removed. The figure fell to €42.7k.

## Agent 1: interviews, memos and policies

**Data inspected:** all 13 memos and 15 interviews (English versions).

**Findings**
- Contract status confusion is raised by five people, quote delays by four, late Lyon paper by four, and missing parts by three.
- Exact rules extracted for plans, rates, return visits, warranties and the six-week invoicing cut-off.
- Investments above €10k need the administrator's approval.
- The CEO believes everything is billed. Lyon staff and the CFO say otherwise.

**Contribution:** supplied the deterministic billing rules, the price ceiling for setup, and the "no tool that nobody opens" design constraint.

## Agent 2: Paris and Lyon data

**Data inspected:** all structured tables except calls.

**Findings**
- 326 exact duplicate rows in Paris visits; 428 Paris visits with negative on-site minutes.
- 44.9% of Lyon machine entries are free text.
- First repairs ending in "part to order": 24.5% in Paris, 25.0% in Lyon (24 months).
- Of 43 jobs waiting for a part on 1 to 5 December, 31 have that part somewhere in company stock. **Superseded in the third pass:** 19 of the 43 look already completed.
- Median visit-to-invoice delay: 2 days with the Paris app, 16 on Paris paper, 15 in Lyon.

**Contribution:** showed the missing-part problem is the same size at both sites, and found the live December jobs that the third pass then rechecked.

## Agent 3: calls, emails and Teams

**Data inspected:** 93,113 calls, 37,462 emails, 10,830 Teams messages.

**Findings**
- 26.5% of answered calls ask for a status update, a minimum because many calls are untagged.
- 2,555 part requests in the warehouse channel, with a median reply time of 274 minutes.
- 502 of 1,115 emailed quote requests have no later quote email to that domain. Phone replies would not show.
- 421 Lyon billing disputes claim contract cover.

**Contribution:** showed that technicians wait hours for a parts answer, and supplied real French messages for testing.

## Second pass: testing the initial diagnosis

**Task:** check the team's starting hypothesis (money is lost or delayed between repair and invoice) against the CEO and CFO interviews, the CFO cash note, the 19 November minutes and the invoice files.

| Claim | Result |
|---|---|
| €14.2M revenue and a €410k loss in 2025 | Mixes two years. 2025: €13.08M revenue, €410k loss. 2026 forecast: €14.15M revenue, €660k loss |
| Lyon invoices go out 2 to 3 weeks late | Supported: median 15 days, 90th percentile 29 |
| Customers take about 50 days to pay | Supported: mean 49.7 days on paid invoices dated December 2025 to June 2026 |
| Payment follow-up falls behind | Supported: 1,001 overdue invoices (€832k incl. VAT) show no reminder, out of 2,380 overdue (€1.98M). Read missing Lyon reminder fields with caution |
| Warranty claims are missed | Supported: 155 of 224 eligible parts had no claim over 24 months (€36.6k); 98 in the last 12 months (€22.5k) |
| Consolidation takes one day a month | Understated: CEO 1 day, CFO 2 days, Lyon director 1 day (all self-reported) |
| The plan must deliver €1M by 30 June 2027 | Imprecise: the plan must be submitted before that date and show about €1M a year |

**Error corrected:** the first warranty count read all installation dates as ISO format and skipped 7,475 machines with French dates. The figures above use both formats.

**Contribution:** kept the product choice, and added a Monday action list for the CEO as a second step. Overdue invoices are cash to collect, not extra profit, so they are reported separately.

## Third pass: rechecking our own claims

**Task:** rerun the main figures and look for reasons they could be wrong before building on them.

| Earlier claim | Corrected result |
|---|---|
| 31 of 43 waiting jobs could be unblocked from stock | 19 of the 43 look already completed. 24 are still open, and 16 of those have the part recorded somewhere in stock |
| Planned return visits are all still needed | 49 of 95 show the same part already fitted in a later resolved visit for that customer. This may be an artefact of the synthetic data, so a dispatcher must confirm each one |
| 164 of 184 replacement notes had no quote | 168 of 189, after including unaccented and shortened wording |
| 434 unbilled repairs | 436, after correcting the Lyon count |
| Preventive notes could warn of breakdowns | Not supported. For example, machines with a fan note broke down less often than clean ones (2.3% against 3.1%) |

**Contribution:** removed the "31 of 43" headline and any failure-prediction claim, and added the question "is this visit still needed?" to the product.

## Decision

**Selected: Premier Passage**, an agent that checks each visit before departure (still needed, part ready, other open concerns) and turns the technician's spoken report into drafts for approval.

| Option | Why it was or was not chosen |
|---|---|
| Premier Passage | Tested on held-out data, affects both sites, has live jobs to act on |
| Voice report to invoice | Real value, but an obvious idea; kept as the second half of the workflow |
| Customer status agent | Closest to the CEO's request, but there is no live technician location data to support arrival times |

## Build: intelligence layer

**Task:** turn the analysis into data files and APIs, working in parallel on separate branches. One developer and Claude Code
built the preflight, parts ranking and Lundi actions. The other developer owns the app, database, pricing and deployment.
Conversation and briefing were assigned to a second AI coding agent, GPT Astra.

**Checks that changed the result**

| What we found | What we did |
|---|---|
| A simpler parts model scored 50.8% in Paris, below the 51.6% lookup | Rejected it and shipped the stronger model, pruned to run in TypeScript |
| 43 uninvoiced visits reached the six-week limit by 7 December, but only 3 had a price above zero | Dropped that headline. Lundi lists billable visits more than two weeks old instead |
| The reminder field is empty on all 238 overdue Lyon invoices | Lundi counts Paris only. **The €832k figure from the second pass is superseded** for this use |
| Machine names with a hyphen or apostrophe were rejected by the parts API | Fixed, and added a check on all 190 planned machines |

**Verification:** a separate script rereads the raw files and compares all 190 visits. The TypeScript ranking matched Python
on 300 of 300 test cases, and stock on 245 of 245 parts. The endpoints were tested locally with Paris, Lyon and invalid
IDs. The public results are below.

## Public deployment test

**Site:** premier-passage.vercel.app, tested 19 December 2026 from 12:47. The intelligence checks only read data. No report,
document or visit status was saved.

| Check on the public site | Result |
|---|---|
| Smoke test (`scripts/data/smoke_test.mjs`): Paris, Lyon and invalid requests | 16 of 16 passed |
| Visit facts and history against our export | 190 of 190 identical |
| Preflight against our export, requested one visit at a time | 190 of 190 identical |
| Our export against the raw company files | 190 of 190 match |
| Parts suggestions for every visit with a recorded problem | 95 of 95 identical to the local result. The other 95 visits have no symptom and correctly return an error |
| Stock lines shown in those suggestions, against the raw stock files | 560 of 560 correct |
| Part references and source record IDs in those suggestions | All exist in the raw files |
| Lundi | Five actions, with the same counts and amounts as the final results below |
| Briefing | One Paris and one Lyon visit returned; unknown ID refused |
| Pages | All five load. The dispatcher, Lundi and technician pages call the intelligence APIs |
| Conversation, Lyon, part code given | Report completed only after an explicit yes |
| Conversation, Lyon, part code unknown | No code invented; the part is noted for the office to check |

**Not covered:** microphone and ringing on a real phone, and saving and approving a report on the public site. Those would
have changed the shared demo data.

**Change of provider:** the conversation uses the OpenAI API (default model GPT-4.1). Claude Code built the intelligence layer,
but no Claude model runs inside the deployed product.

## Final results

**Parts ranking backtest.** Trained on repairs before 1 June 2026 at both sites, tested on later visits where the part was missing.

| Site | Test visits | Right part in top 3 | Usual parts for that machine (baseline) |
|---|---|---|---|
| Paris | 1,592 | 68.0% | 51.6% |
| Lyon | 297 | 70.4% | 50.8% |

The shipped model is then refitted on all the history, so it has already seen the repairs behind the planned return visits.
Those visits are not evidence of accuracy.

**Planned visits, 1 to 5 December**

| Result | Count |
|---|---|
| Return visits where the same part already looks fitted | 49 of 95 |
| Jobs still waiting for a part, after removing those | 24, of which 16 have the part recorded in stock |
| Other open visits at a customer with an unresolved point | 63 |

**Finance (Lundi)**

| Result | Value |
|---|---|
| Billable repairs 15 to 42 days old with no invoice found | 38, about €8,100 excl. VAT (estimate from the rate card) |
| Overdue Paris invoices with no reminder | 763, €670k incl. VAT. Cash to collect, not profit |

**Method in short**
- Rules decide whether to flag a visit, what stock is recorded and what is billable. No language model calculates these.
- Every flag carries its source record IDs, and a person decides. Nothing is cancelled, sent or approved automatically.

## Data limitations

- The company and its data are synthetic. Half of the return visits being already done is unusually high and may come from how the data was generated.
- Stock is a snapshot from 1 December, not a physical count.
- Planned breakdown visits carry no symptom, so someone must enter the customer's words before parts are ranked.
- 44.9% of Lyon machine entries are free text. Uncertain machines are marked "to confirm".
- Refrigerant charge is often missing in Lyon, so late leak checks are under-reported there.
- 23.7% of Lyon non-contract invoices have no job number. We match them by customer and date, which can be wrong.
- Preventive notes did not predict later breakdowns, so we make no failure-prediction claim.
- The earlier estimate of about €201k a year is a projection, with a cautious case near €120k. It is not a measured saving.

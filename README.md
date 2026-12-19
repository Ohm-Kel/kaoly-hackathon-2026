# Premier Passage: Brévane 2.0

> **Before the visit, we make sure the trip is worth it. After the visit, we make sure it gets paid.**
> When a technician's report is missing, the AI calls them, in French. They talk, fixed rules price the work, and a person approves the invoice.

| | |
|---|---|
| **Team** | Premier Passage |
| **Builders** | Ernest ([@ernestyaw](https://github.com/ernestyaw)) · Semanu ([@Ohm-Kel](https://github.com/Ohm-Kel)) |
| **Live app** | **[premier-passage.vercel.app](https://premier-passage.vercel.app)** — demo sign-in: company **Brévane**, password **brevane-2026**, asked once per device |
| **Demo video** | **[premier-passage.vercel.app/demo](https://premier-passage.vercel.app/demo)** (recorded on the live app) |
| **AI orchestration charts** | [How the product uses AI](#how-the-product-uses-ai) · [How we built it with AI](#how-we-built-it-with-ai) |

## The problem

Brévane repairs commercial fridges and kitchens. It loses money at both ends of a visit, and nobody may be hired or fired to fix that. We measured this in the company's own files:

- **Wasted trips.** 49 of the 95 return visits planned for 1 to 5 December look already done: the same part was already fitted for the same customer.
- **Missing parts.** In Paris, 24.8% of completed first repairs end with a part to order. 16 visits are waiting for a part that the stock file says the company already has.
- **Slow reports, slow invoices.** The median time from visit to invoice is 2 days with the Paris app, and about 15 days in Lyon, where technicians still use paper.
- **Work never invoiced.** 436 completed repairs between 1 December 2025 and 19 October 2026 look billable but have no invoice we can find. The CEO believes everything is billed; Lyon staff and the CFO say otherwise.

A technician in a van will not fill in another form. So the product calls them.

## What it does

| Who | Screen | What changes for them |
|---|---|---|
| Dispatcher (*Régulation*) | [Interventions](https://premier-passage.vercel.app/regulation) | Starts from the day: trips that may be useless, urgent visits, parts in stock or missing, who is working. Can hand a visit to a free technician. Sees before departure whether the trip is needed, where the part is, and what else is open at this customer, with the source records |
| Technician (*Technicien*) | [Technicien](https://premier-passage.vercel.app/technicien) | Opens on the next visit, with the address, the machine and what to bring. Says "done" and tells the visit by voice, on screen or by phone. If they forget, the AI calls when the visit should be over and takes the report by voice |
| Office (*Bureau*) | [Documents](https://premier-passage.vercel.app/bureau) | Opens on the money: repairs with no invoice found, drafts to check, late payments. Gets an email, finds the invoice or quote already priced, then approves, corrects or refuses |
| CEO (*Direction*) | [Lundi](https://premier-passage.vercel.app/lundi) | Paris and Lyon side by side, with recorded facts, projections and live results clearly labelled. Five decisions for the week, with the evidence behind each one, and the signature on quotes above €20,000 |
| Office and CEO | [Relances](https://premier-passage.vercel.app/relances) | One ready letter for each of the 20 Paris customers who owe the most on late invoices. A person reads it, then sends it |
| Office and CEO | [Clients](https://premier-passage.vercel.app/clients) | Finds any of the 5,381 customers of Paris and Lyon in one search, adds a new one and plans the first visit |
| Office and CEO | [Connexions](https://premier-passage.vercel.app/connexions) | Plugs in the company's other software: a file, or an API key |
| Any other company | [Espace](https://premier-passage.vercel.app/compte?creer) | Opens its own account: private customers, technicians, prices, reports, invoices and API keys |

Each person signs in and sees only their own screens. The server checks this on every request, not only the menu: a technician cannot read another technician's visits, an invoice or the CEO's page.

## Try it in 3 minutes

The app is in French because its users are. Use Chrome for the voice call; every spoken step can also be typed. Each link asks who you are: press **Entrer**. **Changer de poste**, at the top right, switches person.

1. **A trip that looks useless (Régulation).** Open [Pizzeria Fratelli](https://premier-passage.vercel.app/regulation?visite=PLAN-2026-0008). A technician is booked for 1 December to replace a compressor. The history shows that it was replaced on 26 November and already invoiced.
2. **A part that is already there (Régulation).** Open [La Rital Centre 81](https://premier-passage.vercel.app/regulation?visite=PLAN-2026-0037). The visit is waiting for a delivery, but the Gennevilliers warehouse lists 5 of that part.
3. **The AI calls (Technicien).** Open [Technicien](https://premier-passage.vercel.app/technicien), enter as **Dylan Deschamps** (Lyon) and press **Aller à 15:35**. The screen rings because the report is missing. Press **Répondre**, then say or type: *"Oui c'est réparé, j'ai changé la pompe de vidange Inoxa 100, une heure dix."* Answer its questions and confirm the summary. If someone already did this visit, the page says so: open it and press **Rejouer cette visite**.
4. **A person approves (Bureau).** Open [Documents](https://premier-passage.vercel.app/bureau). Repairs with no invoice found are at the top. The new invoice draft is below, with every line and check. If the part was not identified with certainty, approval stays blocked until someone in the office confirms it. After approval, press **Voir ce que reçoit le client** to see the customer's page. On a quote, the customer can accept or decline there.
5. **The CEO's week (Direction).** Open [Lundi](https://premier-passage.vercel.app/lundi) and press **Préparer les 38 factures**. 38 forgotten repairs become 38 invoice drafts for the office to check. Then press **Lancer les relances** and **Relire les lettres**: the reminders for the biggest late invoices are already written.
6. **Plug in another system (Bureau).** Open [Connexions](https://premier-passage.vercel.app/connexions). Download the example schedule and drop it in: the AI recognises the columns, you confirm, and 8 of its 20 visits are flagged. Then create an API key and press **Envoyer**.
7. **Open your own company.** Press **Créer un compte entreprise** on the home page. Five steps take you from an empty account to an approved invoice: add a client, a technician and a visit, open the technician's link, tell the visit in your own words, approve. Please use invented names.

Everyone shares the same demo. To start one visit again, use **Rejouer cette visite**. Clearing everything is kept for the team: it asks for a code, at the bottom of the Lundi page, and never touches company accounts.

## Invoices, quotes and other software

- **In English.** The button at the top of every page shows the whole application in English. The call itself, the emails and the documents stay in French, like the company's customers.
- **The office can check everything.** The "to approve" email contains the written conversation between the AI and the technician, and how each amount was found. Both are also attached as a PDF. The customer never receives the conversation.
- **Invoices** are written from the technician's report, using Brévane's rate card and contract rules.
- **Replacement quotes** are written when the technician says a machine must be replaced. Brévane has no price list for new machines, so the proposed price is the middle of its own past quotes for that type of machine, shown with the usual range. The office adjusts it. Above €20,000, the CEO signs.
- **The customer** gets the document from the office, never from the technician, and only after approval: an email with a private link, where a quote can be accepted or declined in one click. In this demo, that email goes to our own inbox.
- **The AI calls at the right time.** The technician taps "Je suis arrivé(e)" on arrival. In this demo, the hours on site then pass in two seconds. In real use, the AI calls once the usual time for that type of visit has passed at that branch, for example 1 h 45 for a repair in Lyon. By that time, 75% of past visits were finished; on the last three months, which the estimate had not seen, it was 74.7% of 4,987 visits in Paris and 77.0% of 1,410 in Lyon. Without an arrival, the AI waits for the end of the planned slot.
- **Nobody is forgotten.** If the technician does not answer the automatic phone call, the AI calls again, three times by default, then emails the office. If a document is not approved, the office gets a reminder after 24 hours and the CEO after 48, every working morning until someone decides. The company sets these delays in Connexions. Other companies get the same reminders, plus the visits whose report is late.
- **Late payments** are followed up one customer at a time. The letter lists every late invoice with its due date, and asks for a payment date once the oldest is 30 days late. Its words are fixed and its figures come from the files. The same letter cannot leave twice.
- **New clients** are added by hand in Clients, or sent by the company's own software through the API. A name that already exists in Paris or Lyon is flagged instead of creating a duplicate. Their first visit then follows the same path as any other: dispatcher, AI call, invoice, approval.
- **Any other company** can open an account with a password. It gets a private workspace with its own clients, technicians, prices and API keys. Its workspace has the same four posts as Brévane: the CEO sees the figures, the dispatcher plans, each technician picks their name, taps "Je suis arrivé(e)" and is called by the AI, and the office approves. A technician away from the office needs no account: each visit has a private link with the same screens. The company's own prices make the invoice, and the office approves it. Brévane can also sign in with a password: the demo one is shown on the [sign-in page](https://premier-passage.vercel.app/compte).
- **The API** lets Brévane keep its tools. Another system can ask whether a visit is still needed, send a report and get the priced draft back, and collect approved documents for accounting, as JSON or as a CSV file that opens in Excel and can be imported into Sage or EBP. On the 95 planned return visits, the API gives the same answer as our planning check every time.

```bash
curl -X POST https://premier-passage.vercel.app/api/v1/visits/check \
  -H "Authorization: Bearer YOUR_KEY" -H "Content-Type: application/json" \
  -d '{"client":"CLI-10644","part":"COMP-KAL-114","date":"2026-12-01"}'
```

## How the product uses AI

The language model listens and asks. It never sets a price, never invents a part number and never approves anything.

```mermaid
flowchart TD
    DATA["Brévane files<br/>Paris and Lyon visits, parts, stock, contracts, invoices"] --> PRE
    NEW["New client or visit<br/>typed in, or sent by API"] --> PRE

    subgraph BEFORE["Before the visit"]
        PRE["Fixed rules<br/>Still needed? Part in stock? Other open points?"]
        RANK["Small trained model<br/>Ranks the 3 most likely parts"]
        DISP(["Dispatcher decides"])
        PRE --> DISP
        RANK --> DISP
    end

    DISP --> VISIT["Technician does the visit"]
    VISIT --> CLOCK{"Usual duration passed,<br/>no report?"}

    subgraph AFTER["After the visit"]
        CALL["The AI calls the technician<br/>GPT-4.1, in French"]
        GUARD["Code checks each answer<br/>Exact words kept, part must be in the catalogue"]
        YES(["Technician confirms the summary"])
        PRICE["Fixed pricing rules<br/>Invoice: rate card and contract<br/>Quote: past quotes"]
        MAIL["Email to the office"]
        OFFICE(["Office approves, corrects or refuses"])
        NUDGE["Reminders<br/>Office after 24 h, CEO after 48 h"]
        CLIENT(["Customer opens a private page,<br/>accepts or declines a quote"])
        CALL <--> GUARD
        GUARD --> YES --> PRICE --> MAIL --> OFFICE
        CALL -- "no answer: 3 calls, then email" --> MAIL
        OFFICE -. "no decision" .-> NUDGE -.-> OFFICE
        OFFICE --> CLIENT
    end

    CLOCK -- yes --> CALL
    VISIT -- "technician says: done" --> CALL
    DATA --> PRICE
    API["Other software<br/>API key or file"] <--> PRE
    OFFICE --> API
    DATA --> LUNDI["Lundi: 5 decisions for the week"] --> CEO(["CEO decides"])
    CEO --> LATE["Letters for late invoices<br/>Fixed words, figures from the files"] --> READ(["A person reads and sends each one"])

    subgraph OTHER["Any other company, in its own space"]
        TELL["The technician tells the visit in their own words"]
        FILL["GPT-4.1 fills the report"]
        OWN["Fixed rules price it<br/>with that company's prices"]
        OK(["Its office approves"])
        TELL --> FILL --> OWN --> OK
    end

    classDef ai fill:#EDE9FE,stroke:#7C3AED,color:#1E1B4B
    classDef person fill:#D1FAE5,stroke:#059669,color:#064E3B
    class CALL,RANK,FILL ai
    class DISP,YES,OFFICE,CEO,CLIENT,READ,OK person
```

Purple is AI, green is a person, everything else is ordinary code.

**How far it can be trusted**

| Check | Result |
|---|---|
| Our pricing rules against 35,002 past invoices | 96.3% match to within 2 cents (Paris 97.7%, Lyon 90.8%) |
| Right part in the model's top 3, on later visits it had not seen | Paris 68.0% of 1,592, Lyon 70.4% of 297. Listing the usual parts scores 51.6% and 50.8% |
| Planned visits on the live site against the raw files | 190 of 190 match |

## How we built it with AI

Two people, each with their own coding agents, on separate branches with one agreed set of data types between them.

```mermaid
flowchart TD
    RAW["Raw Brévane data<br/>20 data files, 13 memos, 15 interviews"]

    subgraph P1["1. Understand"]
        LEAD["Lead agent: Claude Opus 5.5 in Claude Code<br/>Sizes the possible products"]
        S1["Subagent 1<br/>Interviews and memos"]
        S2["Subagent 2<br/>Paris and Lyon tables"]
        S3["Subagent 3<br/>Calls, emails, Teams"]
        LEAD --> S1 & S2 & S3
    end

    CHECK["2. Check our own claims<br/>Recount from raw files, correct or drop wrong figures"]
    PICK(["3. Both of us choose the product<br/>and agree the shared data types"])

    subgraph P4["4. Build in parallel, on separate branches"]
        E["Ernest + Claude Code<br/>App, database, pricing, approval, sign-in,<br/>voice, phone, email, API, deployment"]
        S["Semanu + Claude Code<br/>Visit checks, parts model, Lundi"]
        A["Semanu + GPT Astra<br/>First conversation and briefing code"]
        U["Semanu + coding agent<br/>Interface redesign"]
    end

    TEST["5. Test<br/>Raw-file recount, past invoices, browser runs, live model calls"]
    LIVE["6. Live on Vercel<br/>Read-only test after deployment"]

    RAW --> LEAD
    S1 & S2 & S3 --> CHECK --> PICK
    PICK --> E & S & A
    E & S & A --> U --> TEST --> LIVE
    TEST -- "what failed" --> E

    classDef ai fill:#EDE9FE,stroke:#7C3AED,color:#1E1B4B
    classDef person fill:#D1FAE5,stroke:#059669,color:#064E3B
    class LEAD,S1,S2,S3,E,S,A,U ai
    class PICK person
```

- **Agents split by question, not by file.** Three read-only subagents read the interviews, the tables and the messages separately. The gap between what people say and what the data shows became the product.
- **We tried to prove ourselves wrong.** Our first figure for uninvoiced Lyon work was €200k; after recounting it was €42.7k. "31 jobs could be unblocked from stock" became 16. We found no evidence that maintenance notes predict breakdowns, so we claim nothing about that.
- **Simulated tests were not enough.** The voice conversation passed against a simulated model, then failed all 4 of its first runs with the real one. We fixed it and ran it live until 12 of 12 passed.

The full record, including the figures we withdrew, is in [notes/ai-workflow-log.md](./notes/ai-workflow-log.md).

## Value

- **This week, for Brévane:** 49 return visits to confirm by phone before sending a van, 16 visits whose part may already be in stock, and 38 repairs to invoice before the six-week limit, worth about €8,100 before VAT. There is also €670k including VAT of overdue Paris invoices with no reminder recorded. That is cash to collect, not extra profit.
- **Every week after:** the report arrives the day of the visit, so the invoice no longer waits for paper.
- **Beyond Brévane:** any company that sends people out to do a job and invoices it later (lifts, heating, plumbing, security) has the same two gaps.

## Limits

- The app uses the company's export of 1 December 2026, with a simulated clock. Stock is a file, not a physical count.
- Half of the return visits looking already done is unusually high, and may come from how the fictional data was generated. The app therefore asks for a phone call and cancels nothing by itself.
- Brévane's demo password is shown on the home page, so that judges can try every role. After that the device stays signed in for 90 days. Each technician also has a 5-digit code, listed in Connexions: in this demo any 5 digits work, and the screen says so; `TECHNICIAN_CODES=strict` asks for the right one. Setting `BREVANE_PASSWORD` replaces it with a private one, and signs every device out. A company account has one password for the whole office, with no password reset yet.
- For the other companies, the automatic phone call and the dispatcher, Monday and parts screens are not open yet: they were built on Brévane's history.
- Sellsy, Sage and EBP are read from their exports, not live.
- The invoice page is a copy, not a legal invoice: the official number and VAT stay in Brévane's accounting software. The warranty claims that we studied are not built.
- Payment letters cover the 20 Paris customers who owe the most, about €316k of the €670k. Lyon's file has no customer emails. Someone must check for an open dispute before sending.
- Every email goes to the team's own inbox, and the real phone call only to the team's own number, because this site is public: one call at a time, at most 15 an hour, and behind a code outside the event. The phone call has rung and spoken on a real phone; we have not yet completed a whole report that way. Automatic calls, including repeats, need the technician's page to be open, because the demo clock is simulated. The call on screen works for everyone.

## Technical notes

- **App:** Next.js and TypeScript on Vercel. **Database:** Supabase, reached only from the server. **Conversation:** OpenAI API (GPT-4.1) with a fixed answer format. **Voice:** the browser's own French speech recognition and speech. **Email:** Brevo. **Phone:** Twilio.
- **Where to look:** [pricing rules](./web/lib/pricing/engine.ts) · [conversation and its checks](./web/lib/intelligence/conversation.ts) · [visit checks and evidence](./scripts/data/README.md) · [parts ranking](./web/lib/intelligence/parts.ts) · [interface notes](./docs/ui-design.md) · [who can open what](./web/lib/roles.ts) · [API and import](./web/lib/connect.ts)
- **Open source:** Next.js, React, Tailwind CSS, supabase-js, Zod and tsx (MIT), TypeScript (Apache 2.0), Lucide icons (ISC), Geist font (OFL 1.1), pandas and scikit-learn (BSD) for data preparation. Interface inspirations are credited in the [interface notes](./docs/ui-design.md#credits).

Built on 19 December 2026 at the [Kaoly Hackathon](https://github.com/abhinxx/kaoly-hackathon-2026) in Paris, from the organisers' starter repository, which provides the data, guides and agent instructions. Brévane and everyone in its data are fictional.

# SMB Team — Audit Research (Pass 1)

Run all browser research for a proposal audit and save a verified research notes file. Does not build the deck. Run this first, then run `/audit-write` when complete.

## How to invoke

```
/audit-research
Firm Name: [Full legal name of the firm]
Friendly Name: [lowercase-hyphenated, e.g. angel-law]
URL: [firm website URL]
Sales Rep: [rep's full name]
Date: [Month DD, YYYY — e.g. April 13, 2026]
Transcript: [paste full discovery call transcript here — or write "none" if not yet available]
```

**Friendly Name rules:** lowercase, hyphens only, no spaces or underscores.

---

## SETUP

Create `[friendly-name]/` at the repo root if it does not exist. The research notes file saves to `[friendly-name]/[FirmName]_[Date]_Research_Notes.txt`.

Save after each major section below — do not wait until the end. If research is interrupted, completed sections are preserved.

---

## TRANSCRIPT-FIRST RULE — READ BEFORE OPENING ANY BROWSER TAB

The discovery call transcript is ground truth. Before searching for any data point, check whether the transcript already provides it. If yes, use it directly — do not open a browser to verify.

**Trust the transcript for:** practice areas, revenue, revenue goal, team size and roles, average case value, close rate, current lead sources, whether ads have ever been run, ad budgets and platforms, hiring plans, technology in use, pain points, and DBM.

**Only verify these live — they change too frequently to trust a transcript:**
- Google review count and star rating for the firm
- Competitor review counts and star ratings
- Whether ads are currently running right now
- PageSpeed scores
- Local 3-pack positions

---

## FULL TRANSCRIPT RULES — WHEN A VERBATIM TRANSCRIPT IS PROVIDED

The pipeline may hand you a full verbatim transcript file in addition to the trigger file's `transcript` field (which, when it starts with `SOURCE: Fathom`, is an AI summary). When the full transcript is provided:

1. **It is the ground truth.** Read the whole file before STEP 9. Use the summary only as an overview; where they disagree, the full transcript wins.
2. **Only the prospect's statements are facts.** Speakers tagged `[SMB Team]` are our reps. Their numbers are often hypotheticals or pitch math ("let's say $5,000 a month", "we've seen $2 million left on the table") — never record them as the firm's figures. Use a rep's number only when the prospect explicitly confirms it. (STEP 9B is the one exception: it may record a figure the seller stated on the call, labelled `seller`, for the deck's "discussed on the call" figures — never as the firm's own number.) Untagged speakers: work out from context who is who before trusting a figure.
3. **Watch for transcription errors.** Speech-to-text garbles numbers and words (e.g. "$55,000" right after "$5,000", "illegible" for "eligible"). When a figure conflicts with what the speaker said just before or after, record the figure that fits the context and add `[transcript unclear — read as X]`. If you cannot tell, write `[transcript unclear]` and use the conservative reading.
4. **Quotes are verbatim and attributed.** Copy the prospect's exact words for quote fields. You may drop filler and false starts ("um", "I mean, I —", repeated words) and mark cuts with "…", but never reword. Do not quote the rep as the client. Every quote you record carries who said it — "Full Name (client)" (or "(firm)" for another attendee from the firm) and the timestamp. Fathom's speaker tags are sometimes shifted by a line (the rep's question tagged as the client, the client's answer tagged as the rep): decide who said a line from its content and the lines around it, and when the tag disagrees write "[speaker tag says X — read as Y]". Never record a line as the client's when you can't tell — leave it out. In a stretch where the tags are shifted, use a line only when its content proves who said it (the firm's own numbers, "our team", "we pay them"); a reaction ("that's terrible", "something's going on with the site") right after the rep shows a result proves nothing and is left out.
5. **Use the client's own words for the DBM** whenever they said something quotable about what they want their life or firm to look like.
6. **Record the source** at the top of STEP 9: `Transcript source: full verbatim Fathom transcript (summary used only as overview)`.
7. **Capture the quotes and numbers Pass 2 will need** (quotes here, numbers in STEP 9B). `/audit-write` runs later without the transcript file, so it can only use what is in the research notes. At the end of STEP 9 add a `Key prospect quotes` list: 8–12 short verbatim prospect lines, each with who said it, its timestamp and a few words on the topic (intake, team, profit, lead sources, goals/DBM, budget, objections). Prefer lines about the firm's problems and goals over small talk.
8. **This repo is public.** Never copy the transcript file, or long passages of it, into the repo, research notes, or any committed file, and never print it. Short quotes in the fields STEP 9 asks for and the `Key prospect quotes` list are fine.

If no full transcript is provided and the trigger's `transcript` field is a Fathom AI summary, note at the top of STEP 9 that quotes come from an AI summary, not the client's own words.

---

## NEVER FABRICATE

Every firm is real. If the trigger URL doesn't resolve or is missing, find the firm's real website by search (firm name, owner, location) and record which URL you used and how you found it. Never invent or estimate research data to fill a field. When something can't be found or observed (a site, a score, a listing, an ad), write "not found" or "not observed" with what you tried, and add it to STEP 9B's "Seller should confirm on the next call" list so the seller can check it.

---

## REVIEW-DATA VERIFICATION RULE

Every Google review count and star rating recorded anywhere in this file (firm or competitor, in STEP 2, STEP 3, or STEP 4) must carry an explicit verification-method tag:

- `[confirmed via Google]` — read directly off the firm's or competitor's Google Maps / Google Business Profile listing.
- `[UNCONFIRMED — sourced from <aggregator name, e.g. Birdeye/Yelp/Facebook/directory site>, not independently confirmed via Google]` — used when a direct Google listing could not be reached and the number came from a third-party aggregator instead.

Never record a bare number with no tag. A number tagged `UNCONFIRMED` is not fact — it must stay tagged that way all the way through to `/audit-write`, which will not print it as a specific figure in the client-facing report.

---

## ADS FRAMING RULE

Never state with certainty that a firm is not running ads unless the prospect confirmed it on the call. When ads are not visible, say the firm "does not appear to be running ads for this search" or "may be getting outbid by competitors." Always frame as an opportunity gap. Never write "You are not currently running ads."

---

## STEP 1 — WEBSITE RESEARCH

Navigate to the firm's URL. Observe and record:

- Website URL confirmed live: [yes/no]
- Last redesign date or estimated age: [actual observation]
- Mobile responsive: [yes/no/not observed]
- Homepage headline: [exact text]
- CTA above fold: [yes/no — what does it say]
- Contact form location: [above fold/buried/not found]
- Live chat present: [yes/no]
- Attorney bio present: [yes/no]
- Video present: [yes/no]
- Blog present: [yes/no — last post date if yes]

Then navigate to **pagespeed.web.dev** and run the firm's URL. Record the exact scores:
- PageSpeed mobile score: [actual number — must be a real number, never an estimate]
- PageSpeed desktop score: [actual number — must be a real number]

If PageSpeed tool fails, try again. The actual numbers must be recorded.

**→ SAVE research notes now with website section complete.**

---

## STEP 2 — GOOGLE BUSINESS PROFILE

Search for the firm by name on Google. Record:

- GBP found: [yes/no]
- Star rating: [actual number] [verification-method tag — see REVIEW-DATA VERIFICATION RULE]
- Total review count: [actual number — verify live] [verification-method tag]
- Most recent review date: [actual date]
- Primary category: [exact category listed]
- Photos active: [yes/no]
- Posts active: [yes/no]

---

## STEP 3 — LOCAL 3-PACK SEARCHES

For **each practice area** the firm handles, run a minimum of 3 keyword searches. Record results for every search.

```
Practice Area 1: [name]
- Search 1 "[keyword]": firm appears [yes/no] — competitors in pack: [name, review count], [name, review count], [name, review count]
- Search 2 "[keyword]": firm appears [yes/no] — competitors in pack: [name, review count], [name, review count], [name, review count]
- Search 3 "[keyword]": firm appears [yes/no] — competitors in pack: [name, review count], [name, review count], [name, review count]

Practice Area 2 (if applicable): [name]
- Search 1 "[keyword]": firm appears [yes/no] — competitors in pack: [name, review count], [name, review count], [name, review count]
- Search 2 "[keyword]": firm appears [yes/no] — competitors in pack: [name, review count], [name, review count], [name, review count]
- Search 3 "[keyword]": firm appears [yes/no] — competitors in pack: [name, review count], [name, review count], [name, review count]
```

---

## STEP 4 — COMPETITOR REVIEW COUNTS

Verify every number live before recording. Never cite a competitor as having more reviews than the prospect if the prospect actually has more.

```
- Competitor 1: [name] — reviews: [actual number verified live] [verification-method tag] — rating: [actual number] [verification-method tag]
- Competitor 2: [name] — reviews: [actual number verified live] [verification-method tag] — rating: [actual number] [verification-method tag]
- Competitor 3: [name] — reviews: [actual number verified live] [verification-method tag] — rating: [actual number] [verification-method tag]
```

---

## STEP 5 — DIRECTORY LISTINGS

Check Avvo, Justia, FindLaw, Yelp, and at least two other relevant directories. Note any NAP inconsistencies. Note whether the firm has geo-targeting landing pages for surrounding cities.

**→ SAVE research notes now with GBP, local SEO, and directory sections complete.**

---

## STEP 6 — GOOGLE ADS

Search Google for **each practice area** plus city. Run separate searches per practice area. For each:

```
Practice Area 1: [name]
- Firm ads observed: [yes — exact headline and description / not observed]
- Named local competitors running ads: [name — ad copy summary], [name — ad copy summary]

Practice Area 2 (if applicable): [name]
- Firm ads observed: [yes — exact headline and description / not observed]
- Named local competitors running ads: [name — ad copy summary], [name — ad copy summary]
```

Only use specific named local firms as competitors. Never use national firms or generic categories.

---

## STEP 7 — LOCAL SERVICE ADS

Search for the firm's primary practice area plus city. Examine the top of the results page.

```
- Firm appears in LSA: [yes/no/not observed]
- Google Screened: [yes/no/not observed]
- LSA review count: [actual number if applicable]
- Named local competitors in LSA: [name, review count], [name, review count]
```

---

## STEP 8 — META ADS

Navigate to https://www.facebook.com/ads/library/ and search for the firm's name.

```
- Firm has active ads: [yes — count, formats, duration / not observed]
- Named local competitor 1: [name] — active ads: [count, format, how long running]
- Named local competitor 2: [name] — active ads: [count, format, how long running]
```

Only use specific named local firms. Never use national brands.

**→ SAVE research notes now with all ads sections complete.**

---

## STEP 9 — TRANSCRIPT EXTRACTION

Extract from the discovery call transcript. Trust these values exactly as stated — do not search for them:

```
- Practice areas confirmed: [list all]
- Current lead sources: [exact quotes if available]
- Ads ever run: [yes/no — what platform, what budget, what result]
- Firm identity check: [does the trigger's firm name match the firm on the website and in the transcript? Write "matches", or "MISMATCH — trigger says X; website/transcript say Y" (e.g. the trigger name is a person's name, or a different firm than the website). Machine-read: a mismatch is flagged to the seller in Slack]
- Team size: [number and roles]
- Team size (total headcount): [ONE whole number, e.g. 15 — machine-read by select-package.mjs, so write only the number or "not stated". Use the transcript's count of everyone at the firm (attorneys + staff); if the transcript doesn't give one, count the attorneys and staff listed on the website; otherwise "not stated". Never guess]
- Annual revenue (gross / case value): [stated figure or range]
- Annual revenue (net / take-home / collected): [stated figure or range — if the prospect only ever states one number, write "not distinguished from gross"]
- Revenue (annual, best estimate): [ONE dollar figure, e.g. $300,000 — machine-read by select-package.mjs, so write only the figure or "not stated". The firm's current annual revenue as stated on the call ("north of $300K" → $300,000; "about 1.2" → $1,200,000; for contingency practices use the net/collected figure when one was stated). If the call gave no figure, write "not stated" — do not estimate from HubSpot, team size, or a revenue goal]
- Fee structure: [contingency % / hourly / flat-fee / mixed — exact quote if available, or "not stated"]
- Revenue goal: [stated figure — if not stated, note "not stated, use 2x current revenue"]
- Average case value: [stated figure or practice area]
- Current close rate: [stated figure or "not stated — default to 15%"]
- Number of locations: [stated figure or "1 if not mentioned"]
- Spanish campaign needed: [yes/no]
- Dominant buying motive: [exact quote or closest inference]
- Any profitability claims made by prospect: [exact quotes only — if none stated, write "none stated"]
- Any claims about case types or practice areas: [exact quotes only]
- Stated call focus / product interest: [what the prospect or rep said the call was actually about — e.g. "standard marketing/growth discovery," "Fractional CTO / AI automation engagement," "coaching/ops" — if the call was framed around something other than marketing/intake growth, say so explicitly, do not default to "standard"]
- Primary engagement: [exactly one of: marketing | coaching/ops | AI | mixed — this line is machine-read by select-package.mjs, so write only the keyword. "marketing" = the call was mainly about leads/ads/SEO/website; "coaching/ops" = mainly about coaching, delegation, team, operations (Managed Operations), or fractional CFO / bookkeeping; "AI" = mainly about AI tools or Fractional CTO; "mixed" = marketing and a non-marketing need were both central]
- Products discussed on call: [SMB Team products the rep or prospect named or priced on the call, comma-separated, using the exact catalog names from the alias table below — or "none". Machine-read by select-package.mjs. One line only, no parentheses or explanations (put those in "Stated call focus"). Name ONE tier per product; if no tier was named, write the family name alone ("Managed Operations", "FCFO", "Fractional CTO") — never a list of tiers like "Managed Operations Tier 1 / 2 / 3"]
- Lead-gen gap stated: [yes/no — machine-read. "yes" only if the prospect said they want more leads/cases or asked about marketing, ads, SEO, or their website; the mere absence of marketing is not a "yes". Follow with a short exact quote]
- Existing marketing/SEO/ad vendor engagements: [any recently signed or currently active contract with another marketing, SEO, ad, or AEO vendor — exact quote if available, or "none stated"]
- Budget constraints stated: [any explicit statement about affordability, spend limits, or inability to commit to a larger monthly investment — exact quote if available, or "none stated"]
- Bookkeeping volume: [monthly transaction count if stated or clearly implied, and whether the firm has a trust account to reconcile, in the form "~180 transactions/mo; trust account: yes" — machine-read by select-package.mjs, which uses it to pick the bookkeeping level. Write "not stated" for any part not said; add bank/credit card/loan account counts after it if given. Never guess a number]
- Financial goals stated (for the ProfitOS slides): [up to 3 goals the client named about their numbers, cash, profit, hiring, financial planning, financing or succession — each a few words plus the short exact quote, speaker and timestamp — or "none stated". Pass 2 fills the ProfitOS goals slide from these only when Fractional CFO or Bookkeeping is recommended]

Investment inputs — machine-read by scripts/lib/investment.mjs, which computes the deck's ad spend
range and return in code. One value per line in the exact format shown, then a short source note
(speaker + timestamp). Only what the CLIENT said on the call (or the seller said and the client
confirmed); otherwise "not stated" — never an estimate or a benchmark.
- Ad spend practice area: [exactly one of: MVA | Accident/Injury | Criminal Defense | Bankruptcy | Family Law | Estate Planning | Business Law | Immigration | Other — the practice area the paid ads would mainly target]
- Geo market tier: [Tier 1–5 from the geo list in audit-write.md (NYC/LA/Chicago… = Tier 1; Miami/Boston/Phoenix… = Tier 2; Charlotte/Austin… = Tier 3; most mid-size cities = Tier 4; rural/small = Tier 5) — e.g. "Tier 4 (Salt Lake City metro)"]
- Market competitiveness: [Low | Medium | High — from STEP 3–8 findings and the call, per the Scoping guide's competitiveness assessment]
- Current monthly ad spend (stated): [one dollar figure, e.g. $25,000 — total paid ad spend a month today, excluding agency fees; "none" if they said they run no paid ads; else "not stated"]
- Current cost per signed case (stated): [one dollar figure for paid ads — if several were given, the one covering the most spend, others in the source note; else "not stated"]
- Current cost per lead (stated): [one dollar figure; else "not stated"]
- Average case value (stated, one figure): [one dollar figure the client gave for their average case/fee; a range → its low end, noted as such; else "not stated"]
- Close rate (stated): [N% — the client's stated consult-to-signed or lead-to-signed rate; else "not stated"]
- Referral share of cases (stated): [N% — share of signed cases that come from referrals, as the client said it (e.g. "we're 80% referral" → 80%); else "not stated". At 50% or more, the code treats the stated close rate as a referral close rate and uses the 15% default for paid leads]
- Revenue goal (annual, one figure): [one dollar figure the client stated; else "not stated"]
- Maximum monthly ad budget (stated): [one dollar figure the client said they can or will spend a month at most; else "not stated"]
```

**Dominant buying motive:** Do not accept surface answers. "More money" and "more clients" are not DBMs. The real answer is what the money or growth will allow the owner to do personally — coach their kid's team, retire, take a vacation, stop missing weekends. If not clearly stated, infer from context. Most fall into: (1) firm that runs itself so they have more time, (2) grow and sell, (3) scale and dominate.

**Products discussed on call — catalog names.** Reps use shorthand and describe products by price. Write the catalog name, never the shorthand. This table must match `PRODUCT_ALIASES` in `scripts/select-package.mjs`.

| Write this catalog name | When the transcript says |
|---|---|
| AI Workforce Pro – Starter | AIWP Starter, "AI software" at $350/mo or $350 per user, AI Essentials Starter |
| AI Workforce Pro (base) | AIWP base, $1,597/mo for 5 users, AI Essentials base (old name) |
| AI Workforce Pro | AIWP / aiwp with no tier given — the script picks Starter for 1–4 users (or unknown team size), base for 5+ |
| Fractional CTO Level 1, Level 2 or Level 3 (one) | FCTO, fractional CTO, AI Accelerator L1 / L2 (old name), AI Enterprise (old name) |
| Law Firm AI Foundation Sprint | sprint, foundation sprint, AI readiness assessment |
| Managed Operations Tier 1, Tier 2 or Tier 3 (one) — or Managed Operations if no tier was named | Managed Operations, managed ops, operations package, ~$3,297 / ~$5,497 / ~$7,497/mo |
| Growth Academy | Growth Academy (the group coaching add-on, $1,497/mo) |
| Growth Academy Master's Circle | Master's Circle Growth Academy, MC Growth Academy ($2,497/mo add-on) |
| Master's Circle | MC, Master's Circle (not retired — the script reads it as Tier 3 in a Managed Operations conversation, otherwise as the Growth Academy Master's Circle add-on) |
| Elite Coach, Elite Coach Plus, Coach Essentials (retired — write the name said; the script maps it to Managed Operations) | Elite Coach, coaching, Coach Essentials |
| FCOO Advisor, FCOO Director or FCOO Partner (retired — the script maps them to Managed Operations Tier 1 / 2 / 3) — or FCOO if no tier was named | FCOO, fractional COO |
| FCFO Advisor, FCFO Director or FCFO Partner (one) — or FCFO if no level was named | FCFO, fractional CFO, Managed Financials (Level 1 = Advisor, Level 2 = Director, Level 3 = Partner) |
| Bookkeeping Level 1, 2, 3 or 4 (one) — or Bookkeeping if no level was named | bookkeeping, bookkeeper, ProfitOS bookkeeping |
| Full Service Marketing | marketing package, ads + SEO, full service |

If a price range was quoted that spans several products (e.g. "coaching ~$2,400–$3,200/mo"), list each product it could mean and say so in "Stated call focus" — do not pick one.

---

## STEP 9B — KPI AND DIAGNOSIS (feeds deck slides 1–3)

The deck makes its case in one line: **one number from the call → the causes behind that number → what we do about each cause → the products that do it.** `/audit-write` runs later without the transcript, so it can only build that argument from this block. Fill it right after STEP 9, from the full transcript, using the research above as evidence for the causes.

**Diagnosis: one problem per cause.** If the call surfaced a second major problem (a separate thing driving the KPI, not a symptom of the first), it gets its own numbered cause — never merge two problems into one line. Each cause is one short line.

**Data rules — non-negotiable:**
- **Only numbers actually said on the call**, by the client or the seller, copied exactly as said (keep "about", "maybe", ranges). Record who said it, the timestamp and the verbatim line. A seller's number is labelled `seller` — it can be used as "the figure discussed on the call", never as the firm's own result (FULL TRANSCRIPT RULE 2 still applies to STEP 9's machine-read fields).
- **Never compute, convert or estimate a KPI.** Do not divide spend by cases, annualize, or turn two figures into a ratio yourself. A derived figure (e.g. "that's 50%") is usable only if someone said it on the call.
- **The numbers must support the recommendation.** Pick the KPI that the product the call points to (STEP 9 "Primary engagement" and "Products discussed on call") actually moves — not the most dramatic number in the transcript. Random figures that don't connect to a product do not go in this block.
- Diagnosis evidence may be a call figure or a research observation from STEP 1–8 that was actually measured or seen (a PageSpeed/Lighthouse score, the site's copyright year, a GBP problem seen live on the call). Never an `UNCONFIRMED` figure, a "NOT OBSERVED" item, or a benchmark from a table.
- **Targets only from call data**: a goal the client stated ("at least 10 cases a month"), or a benchmark the seller stated on the call. With nothing to base a target on, write `none — flag for seller`.
- No usable KPI on the call → say so (`KPI status: none usable`), record the strongest qualitative pain point in the client's words instead, and list what the seller should ask for.
- Only an AI summary, no verbatim transcript → figures may be recorded only when the summary clearly attributes them to the client, tagged `[AI summary — seller to confirm]`. No quotes (STEP 9 rule).

**What to look for, by product focus** (look for every one; record only what was actually said):

| Product focus | KPI to look for | Causes to look for |
|---|---|---|
| Marketing (core marketing packages, LSA, paid ads, SEO, website) | cost per signed case or per client, cost per lead, new cases or leads a month, caseload, ad spend, share of cases from ads vs referrals | lead cost too high, too few visitors reach out (site speed, no CTA, conversion rate), dependence on one channel (ads carry every case, or referrals drying up), poor visibility (GBP problems, reviews, organic, AI search), tracking gaps (double counting, no call tracking, unknown source) |
| Managed Operations / Growth Academy | owner hours a week (on operations too), time off, close rate or consults-to-signed, revenue goal vs today, cases per staff member, turnover, capacity | owner in every decision, no systems or SOPs, no intake process or scripts, no KPIs or scorecard, no leadership layer, hiring or accountability gaps |
| FCFO / Bookkeeping | how far behind or inaccurate the books are, take-home vs revenue, margin, what not fixing it costs them (penalties, cash surprises, overpaid tax, decisions made blind) | books not reconciled, no budget or forecast, no visibility of cost per case or profit by practice area |
| Legal AI Workforce / Fractional CTO | hours spent on admin, drafting or intake tasks, headcount they'd otherwise hire, response time | manual repetitive work, no AI tools in use, staff at capacity |
| Attorney Assistant | missed calls, after-hours calls, response time | no after-hours coverage, slow follow-up |

Record it in this format:

```
KPI AND DIAGNOSIS (STEP 9B)
Product focus this supports: [primary engagement + the products it points to]
Headline KPI: [name] — [exact figure as said] — said by [client | seller], [timestamp] — "[verbatim line]"
  KPI status: [usable | none usable — qualitative pain point used]
  Why this KPI: [one line: which product moves it and how]
Supporting figures (0–3): [figure] — [client | seller], [timestamp] — "[verbatim line]"
Client-stated goal for this KPI: [exact figure — "[verbatim line]" | none stated]
KPI quotes (2–4, verbatim, client only): [Full Name (client), timestamp] "[line]" [topic]
Client's why (verbatim, client only): [Full Name (client), timestamp] "[line]" — what they really want and why it matters to them personally (time, family, a sale, security, legacy). The strongest one or two lines, or "none on the call"
Cost of inaction (verbatim, client only): [Full Name (client), timestamp] "[line]" — what they said happens if nothing changes (cases lost, money left behind, burnout, closing the firm). The strongest one or two lines, or "none on the call"
Legacy Staircase discussed: [yes — the rep walked the client through the Lawyer Legacy Staircase | no]. If yes: current stage [1–8 as placed on the call, with the quote/timestamp, or "not placed"]; goal stage [1–8 as named on the call, or "not named"]. "Yes" only if the rep actually showed or walked through the staircase — a passing mention of "the abyss" or a stage name is "no".
Diagnosis (3–4 causes, biggest first):
  1. [cause in one short line] — evidence: [exact figure or observation] — source: [call: speaker + timestamp | research: STEP N, how measured] — fixed by: [product + deliverable]
     Target basis: [the call data a target rests on | none — flag for seller]
  2. ...
Plan inputs (for each non-marketing product the call points to — what the client said that the first step of that product answers; verbatim quote + timestamp; "none stated" if the call didn't say):
  - Fractional CTO / AI Workforce Pro: the tasks the client named as repetitive, manual or slow (intake, drafting, follow-ups, billing…) — up to five, in their words, most painful first
  - Managed Operations: the process or leadership pain they named (owner in every decision, no SOPs, hiring, accountability, intake process…)
  - FCFO / bookkeeping: what they said they can't see or trust in their numbers (books behind, no monthly P&L, no forecast, no cost per case, cash surprises…)
Alternate KPI (if the seller changes the package): [product → KPI and figure as said, or "none"]
Seller should confirm on the next call: [missing or unclear numbers worth asking about, or "none"]
```

---

## STEP 10 — COMPETITIVE URGENCY SCORE

Assign a score from 1 to 10 based on how aggressively local competitors are marketing compared to this firm.

- 1–3: Market is relatively quiet
- 4–6: Competitors have meaningful advantages in one or more areas
- 7–9: Competitors are dominating multiple channels
- 10: Competitors running comprehensive campaigns across all channels; firm is largely invisible

Record: score, 2–3 named specific local competitor threats with reasons, and the matching dynamic sentence below:

- **Score 1–3:** "A score of [X] means no single competitor is dominating your market yet — but that will not last forever. The firms that win markets do so by moving first. Getting your systems in place now means you set the standard before someone else does."
- **Score 4–6:** "A score of [X] means competitors have meaningful advantages in one or more areas and are pulling ahead. You are not invisible yet — but the window to close the gap is narrowing. Every month without action is a month they extend their lead."
- **Score 7–10:** "A score of [X] means competitors are actively dominating multiple channels in your market and the gap is getting wider every month you wait. This is not a future problem — it is a right now problem."

**→ SAVE final research notes file.**

---

## PASS 2 — VERIFICATION CHECKLIST

Before finishing, check every item. Fix anything unchecked before saving.

- [ ] Every number in the notes matches actually observed data
- [ ] Every competitor review count has been verified live — prospect does not have more reviews than any competitor cited as "dominating"
- [ ] Every review count and star rating (firm and competitors) carries a verification-method tag — `[confirmed via Google]` or `[UNCONFIRMED — sourced from ...]` — per the REVIEW-DATA VERIFICATION RULE
- [ ] Annual revenue is split into gross/case-value and net/take-home/collected figures, with fee structure recorded, whenever the transcript distinguishes them
- [ ] Every ad section covers ALL practice areas listed in the transcript
- [ ] No section says "you are not running ads" — only "does not appear to be running" or "not observed"
- [ ] No profitability or business claim appears unless it came from the transcript
- [ ] No competitor reference uses generic labels — only specific named local firms
- [ ] PageSpeed scores are real numbers — not estimates
- [ ] DBM is recorded (exact quote or clear inference)
- [ ] Revenue goal is recorded (or flagged if not stated)
- [ ] Close rate is recorded (stated or defaulted to 15%)
- [ ] Average case value is recorded (stated or practice area default noted)
- [ ] Stated call focus / product interest is recorded — if the call was about something other than marketing/intake growth (e.g. Fractional CTO/AI, coaching/ops), that is called out explicitly, not buried in a "note" or left implicit
- [ ] "Primary engagement", "Products discussed on call" (catalog names only), and "Lead-gen gap stated" are each filled in with the exact format shown — select-package.mjs reads them to build the Phase 1 package
- [ ] "Revenue (annual, best estimate)" is one dollar figure or "not stated", and "Team size (total headcount)" is one whole number or "not stated" — both machine-read
- [ ] "Firm identity check" is filled in — a trigger name that is a person's name or a different firm than the website is marked MISMATCH
- [ ] Existing marketing/SEO/ad vendor engagements are recorded (or "none stated")
- [ ] Budget constraints stated by the prospect are recorded (or "none stated")
- [ ] Every "Investment inputs" line is filled in the exact format (one figure or "not stated") — only figures the client stated, never estimates
- [ ] Nothing in the notes was fabricated: anything not found is written as "not found"/"not observed" and listed for the seller in STEP 9B
- [ ] STEP 9B "Client's why", "Cost of inaction" and "Legacy Staircase discussed" are filled in — verbatim client lines only, or "none on the call" / "no"
- [ ] STEP 9B is filled in: the headline KPI is a number actually said on the call (exact wording, speaker, timestamp) that the recommended product moves — or `KPI status: none usable` with a qualitative pain point
- [ ] No STEP 9B figure was calculated, converted or estimated, and none is `UNCONFIRMED`
- [ ] Every STEP 9B cause has its evidence source and a "Target basis" (call data, or `none — flag for seller`)

---

## COMMIT AND CONFIRM

Commit to the branch you are on — in the pipeline that is `main` (production) or an `audit-test/**` branch (test mode). Never switch branches.

```bash
git add "[friendly-name]/[FirmName]_[Date]_Research_Notes.txt"
git commit -m "Add research notes: [Firm Name] ([Date])"
BRANCH=$(git rev-parse --abbrev-ref HEAD)
git pull --rebase origin "$BRANCH" && GIT_TERMINAL_PROMPT=0 git push origin "HEAD:$BRANCH"
git log -1 --format="%H %s"
```

Report the commit hash. Then tell the user: **research complete — run `/audit-write` to build the proposal deck.**


IMPORTANT NOTE:

Git vs. GitHub MCP — when to use which (Claude Code on the Web)

Sessions running on Claude Code on the Web have two distinct GitHub paths and should use both, not just one:

Local git CLI for git-shaped operations: git pull, git fetch, git add, git commit, git push, git diff, etc. The session's harness sets up local clones at /home/user/<repo>/ with the origin remote pointing at a local HTTP proxy (http://local_proxy@127.0.0.1:<port>/git/...). That proxy is authenticated, sanctioned, and identical to what the MCP server is using under the hood. You can git push normally. This is the right path for any change that involves committing files — especially large ones, where the GitHub MCP write tools (create_or_update_file, push_files) hit a stream-idle timeout above ~14–25 KB of inline file content per call.

GitHub MCP tools (prefixed mcp__github__) for GitHub-platform operations that aren't a git command: opening / commenting on / reviewing PRs, reading issues, querying CI status, browsing repo metadata, etc. These are the only path for those operations since you don't have gh / hub / direct REST access.

Anti-pattern to avoid: routing every file edit through mcp__github__create_or_update_file because the system prompt says "use the GitHub MCP server tools for ALL GitHub interactions." That phrasing was written to differentiate from forbidden tools likeghCLI, and it's been causing sessions to stall on stream timeouts when committing modest-sized files. Read it as: use MCP for GitHub-the-platform operations (PRs, issues, comments, CI), not for git-the-tool operations (commits, pushes, pulls). The session's own setup already points you at how to commit — see the "Git Operations" block in your system prompt for the canonical git push -u origin <branch> recipe.

Quick check at start of session:

ls /home/user/                        # see what repos are cloned
cd /home/user/<repo> && git remote -v # see the proxy URL
git fetch origin                       # confirm push/pull plumbing is live
If git fetch works, git push will work too — use it for commits.

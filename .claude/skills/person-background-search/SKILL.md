---
name: person-background-search
description: Run a systematic open-source background search on a named person — sweeping the full public-records query playbook (lawsuit, complaint, affidavit, subpoena, indictment, arrest, fraud, scam, SEC, ethics violation, campaign donations, spouse, business partner, filetype:pdf, and the court/corporate registries pacer.gov, trellis.law, opencorporates.com) — then report only identity-verified findings with links. Use this whenever the user wants to look someone up, vet or research a person, run due diligence, check out a prospective business partner, investor, client, vendor, landlord, contractor, board candidate, co-founder, or date, or audit their own online footprint. Trigger on phrases like "run a search on", "what can you find on", "look into", "background check", "dig up", "vet this person", or a bare name plus a request to search — even when the user never says "background check" and never names a search operator.
---

# Person background search

A structured sweep of public sources for one named person. The value is not in running
searches — anyone can type a name into Google. The value is in **coverage** (a fixed
checklist means nothing gets skipped because it didn't occur to you) and in
**identity discipline** (most raw hits on a name belong to a different human, and
reporting those as findings is worse than reporting nothing).

## Step 1 — Pin down who you're searching for

Before any searching, get whatever the user can give you beyond the name:

- **City / state / country**
- **Employer, company, or industry**
- **Approximate age, or a school**
- **Known aliases** — middle name or initial, maiden name, anglicized or romanized
  spellings, common nicknames (Bob/Robert, Enlai/En-Lai/En Lai)

Ask once, briefly, and start anyway if they don't have it — you can search a bare name
and use the results themselves to ask a sharper follow-up ("I'm seeing a dentist in
Ohio and a fintech founder in NYC — which one?"). Don't block on this. Do tell the user
which one you assumed.

Also ask what they're doing with it, in one line, because it changes what matters:
vetting a business partner puts weight on corporate filings and litigation; checking a
contractor puts weight on licensing and small-claims complaints; auditing your own
footprint puts weight on what a stranger would see first.

## Step 2 — Build the query set

Read `references/query-catalog.md` for the full catalog and the extended queries.

Or generate the concrete list, already quoted and URL-encoded, with:

```bash
python3 scripts/build_queries.py "Enlai Chu" --context "San Francisco" --extended
```

It prints each query alongside a clickable Google URL, so the user can re-run anything
by hand — useful for the portals that block automated fetches.

The core eighteen, grouped by what they surface:

| Group | Queries |
|---|---|
| Litigation | `lawsuit`, `complaint`, `affidavit`, `subpoena` |
| Criminal | `arrest`, `indictment` |
| Financial & regulatory | `SEC`, `fraud`, `scam` |
| Political & ethics | `campaign donations`, `ethics violation` |
| Associations | `spouse`, `business partner` |
| Document sweep | `filetype:pdf` |
| Registries | `site:gov`, `site:pacer.gov`, `site:trellis.law`, `site:opencorporates.com` |

Always wrap the name in quotes (`"Enlai Chu" lawsuit`) so you get the phrase and not
every page containing both words. Run each query once per meaningful alias — a maiden
name or a romanization variant is often where the interesting result hides.

## Step 3 — Run the sweep

Fire the queries in parallel batches of five or six WebSearch calls per message. The
whole set is ~20-40 searches; done serially it drags, and there are no dependencies
between them.

Two adaptations for how WebSearch actually behaves:

- **Prefer `allowed_domains` over the `site:` operator.** `WebSearch({query: "\"Enlai
  Chu\"", allowed_domains: ["opencorporates.com"]})` is more reliable than putting
  `site:opencorporates.com` in the query string. Same for `pacer.gov`, `trellis.law`,
  and `.gov` domains.
- **`filetype:pdf` is a hint, not a filter.** Keep it in the query, but also just scan
  every result set for URLs ending in `.pdf` — court exhibits, board minutes, donor
  lists, and conference programs surface that way.

When a registry blocks automated access (OpenCorporates, CourtListener, and the SEC
full-text UI often return 403 to a fetch), don't report it as "nothing found" — that's
a false negative and it's the most damaging kind of error here. Hand the user the
direct search URL to click. `references/query-catalog.md` lists the portals and their
search-URL patterns.

## Step 4 — Verify identity before you attribute anything

This is the step that separates a useful report from a defamatory one. Common names
collide constantly, and a confident-sounding paragraph about the wrong person's
indictment is a serious harm.

For every hit, ask what ties it to *this* person: matching city, employer, age, middle
initial, a photo, or a corroborating second source. Then sort into three buckets and
keep them visibly separate in the report:

- **Confirmed** — two or more independent signals tie it to the subject.
- **Possible** — plausible but unresolved. Say exactly what's unresolved
  ("same name and same city, but no age or employer given").
- **Different person** — worth one line if the collision is loud enough that the user
  will hit it themselves and wonder.

Language matters in the write-up. A complaint is an allegation, an indictment is a
charge, and neither is a finding of guilt — write "was sued in 2019 over X" and "the
case was dismissed / settled / is ongoing", not "defrauded investors". Where a case
outcome isn't visible, say the outcome isn't visible rather than leaving the
allegation as the last word.

## Step 5 — Report

```markdown
# Background search: [Name]
**Searched:** [date] · **Assumed identity:** [city / employer / other disambiguators]
**Aliases run:** [variants searched]

## Summary
[3-5 sentences. Lead with what a reasonable person would most want to know —
including "nothing adverse surfaced", if that's the answer.]

## Confirmed findings
### [Category — e.g. Litigation]
- **[What]** — [when, where, current status]. [Source](url)

## Possible matches (identity unconfirmed)
- **[What]** — [why it might be them; what's missing to confirm]. [Source](url)

## Nothing found
[Queries run that came back clean, listed compactly. Absence of a record is a
real result and the user is paying for it.]

## Gaps and next steps
[Sources that blocked automated access, with clickable search links; paywalled
records; what a human could check that you couldn't.]
```

Scale the report to the findings. A clean sweep is four sentences and a query list,
not a padded document with empty headings.

## Responsible use

This searches public records and public web content, which is legitimate for due
diligence, journalism, counterparty checks, and auditing your own footprint. Two limits
worth naming:

- **Formal screening has legal requirements.** In the US, using background information
  to decide on employment, tenancy, credit, or insurance is governed by the FCRA and
  generally requires a consumer reporting agency plus the subject's consent. If the
  user's purpose sounds like one of those, say so once and let them decide — this
  report isn't a substitute for a compliant screen.
- **Decline harassment.** If the goal is locating someone who doesn't want to be found,
  or building a dossier on a private individual to intimidate them, say no and stop.
  Ordinary vetting of a counterparty is not this, and shouldn't be treated as suspect.

Never fill a gap with plausible inference. "No public record found" is a good answer;
an invented one is not.

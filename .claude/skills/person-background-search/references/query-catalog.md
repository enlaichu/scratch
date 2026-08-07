# Query catalog

`NAME` below means the subject's name **in quotes** — `"Enlai Chu"`. Where a person has
aliases (maiden name, middle initial, romanization variants, nicknames), run the whole
core set once per alias that's plausibly in use.

Adding a disambiguator to a query narrows it hard and is usually worth it once you know
the city or employer: `"Enlai Chu" lawsuit "San Francisco"`.

## Contents

- [Core eighteen](#core-eighteen)
- [Extended queries](#extended-queries)
- [Direct source portals](#direct-source-portals)
- [Reading the results](#reading-the-results)

## Core eighteen

The set from the original playbook, grouped by what each one is actually reaching for.

### Litigation

| Query | What it surfaces |
|---|---|
| `NAME lawsuit` | News coverage and law-firm write-ups of civil suits |
| `NAME complaint` | The filed initiating document; also consumer/regulatory complaints |
| `NAME affidavit` | Sworn statements — often attached as PDF exhibits |
| `NAME subpoena` | Involvement as a witness or third party, not just as a party |

`complaint` is the highest-noise query in the set — it collides with customer-service
complaints and Better Business Bureau pages. Read the hits before believing them.

### Criminal

| Query | What it surfaces |
|---|---|
| `NAME arrest` | Arrest reports, police blotters, mugshot-aggregator spam |
| `NAME indictment` | DOJ and US Attorney press releases, criminal case coverage |

Mugshot-aggregator sites recycle stale and misattributed records for ad revenue. Treat
a hit as a pointer to look for the underlying court or agency record, never as the
record itself.

### Financial and regulatory

| Query | What it surfaces |
|---|---|
| `NAME SEC` | Enforcement actions, Form 4/D filings, registered-rep history |
| `NAME fraud` | Allegations, enforcement, and press coverage |
| `NAME scam` | Consumer-side reports, forums, scam-tracker entries |

`scam` skews to unmoderated forums. Useful as a lead, weak as evidence — chase whatever
it points at.

### Political and ethics

| Query | What it surfaces |
|---|---|
| `NAME campaign donations` | Political giving; ties to candidates and committees |
| `NAME ethics violation` | Professional boards, bar/medical discipline, ethics offices |

For donations, the FEC portal below beats a web search outright.

### Associations

| Query | What it surfaces |
|---|---|
| `NAME spouse` | Family ties; often the thread to shared entities and property |
| `NAME business partner` | Co-founders, co-directors, prior ventures |

These two exist to find *the next name to search*. Assets, entities, and liabilities
often sit with an associate rather than the subject.

### Document sweep

| Query | What it surfaces |
|---|---|
| `NAME filetype:pdf` | Court exhibits, board minutes, donor lists, filings, programs |

The single highest-yield query in the set, because PDFs are indexed but rarely linked
from anywhere a normal search would reach. Also scan every other result set for `.pdf`
URLs.

### Registries

| Query | Prefer instead | What it surfaces |
|---|---|---|
| `NAME site:gov` | `allowed_domains: ["gov"]` | Agency pages, licensing boards, dockets |
| `NAME site:pacer.gov` | `allowed_domains: ["pacer.gov"]` | US federal court dockets |
| `NAME site:trellis.law` | `allowed_domains: ["trellis.law"]` | US **state** trial court records |
| `NAME site:opencorporates.com` | `allowed_domains: ["opencorporates.com"]` | Company officers and directorships worldwide |

`allowed_domains` is a real filter applied by the search backend; the `site:` operator
is only a string in the query that may or may not be honored. Use the filter.

PACER and Trellis are largely paywalled and index poorly. A clean result from either is
weak evidence of absence — treat CourtListener (free, indexes federal RECAP dockets) as
the practical substitute and say in the report that paid court databases weren't
reachable.

## Extended queries

Reach for these when the core set turns up a thread worth pulling, or when the stakes
justify a deeper look. Don't run all of them by default — it's a lot of noise for
little marginal signal.

**Financial distress:** `NAME bankruptcy` · `NAME lien` · `NAME judgment` ·
`NAME foreclosure` · `NAME tax warrant`

**Professional standing:** `NAME disbarred` · `NAME license revoked` ·
`NAME suspended` · `NAME sanctions` · `NAME malpractice`

**Employment and exit:** `NAME resigned` · `NAME terminated` · `NAME "stepped down"` ·
`NAME settlement`

**Corporate footprint:** `NAME "chief executive"` · `NAME founder` · `NAME "board of
directors"` · `NAME LLC` · `NAME "registered agent"`

**Reputation and voice:** `NAME allegations` · `NAME investigation` ·
`NAME site:reddit.com` · `NAME site:linkedin.com` · `NAME interview`

**Adjacent domains:** `NAME site:justice.gov` (DOJ press) ·
`NAME site:courtlistener.com` · `NAME site:sec.gov` · `NAME site:fec.gov` ·
`NAME site:archive.org`

## Direct source portals

Query these directly when the corresponding search comes back thin. Several return 403
to automated fetches — that is a blocked fetch, not an empty result. When blocked, put
the URL in the report as a clickable link for the user rather than recording a null.

| Source | Search URL | Notes |
|---|---|---|
| OpenCorporates | `https://opencorporates.com/officers?q=NAME` | Officer/director search across jurisdictions. Blocks bots. |
| CourtListener | `https://www.courtlistener.com/?q=NAME` | Free federal dockets (RECAP) + opinions. Best free PACER proxy. |
| FEC | `https://www.fec.gov/data/receipts/individual-contributions/?contributor_name=NAME` | Itemized federal political contributions. Fetches cleanly. |
| SEC EDGAR full-text | `https://efts.sec.gov/LATEST/search-index?q=%22NAME%22` | UI at `https://www.sec.gov/edgar/search/#/q=%22NAME%22`. |
| PACER | `https://pacer.uscourts.gov` | Account + per-page fees required. Link it, don't scrape it. |
| Trellis | `https://trellis.law` | State trial courts; mostly paywalled. |
| Internet Archive | `https://web.archive.org/web/*/URL` | Recover deleted bios, staff pages, press releases. |

Encode the name for URLs (`Enlai%20Chu` or `Enlai+Chu`). `scripts/build_queries.py`
emits these already encoded.

## Reading the results

A few failure modes worth naming, because they recur:

- **Name collisions are the default, not the exception.** For a common name, most first-page
  hits are other people. Confirmation requires a second independent signal, not a
  vibe.
- **Absence of a record is a finding.** Report the clean queries. That's a substantial
  part of what the sweep is for, and omitting them makes a thorough search look thin.
- **Aggregators are not sources.** People-search and mugshot sites resell stale scraped
  data and manufacture urgency. Follow them upstream to the court, agency, or registry
  or drop them.
- **Recency is invisible in search results.** A 2011 lawsuit and a 2024 one look
  identical in a result list. Date every finding, and if the date isn't determinable,
  say so.
- **The subject may share a name with someone notable.** When that happens, most queries
  are swamped. Add the disambiguator to every query rather than fighting the noise
  hit by hit.

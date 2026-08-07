#!/usr/bin/env python3
"""Build the person-background-search query set for one name.

Emits every query already quoted and, alongside it, a clickable Google URL so a
human can re-run anything by hand -- which matters for the registries that block
automated fetches.

    python3 build_queries.py "Enlai Chu"
    python3 build_queries.py "Enlai Chu" --context "San Francisco" --extended
    python3 build_queries.py "Enlai Chu" --alias "En-Lai Chu" --format json
"""

import argparse
import json
import sys
from urllib.parse import quote_plus, quote

# (group, term). A term starting with "site:" or "filetype:" is an operator, and the
# runner should prefer WebSearch's allowed_domains filter over the site: operator.
CORE = [
    ("Litigation", "lawsuit"),
    ("Litigation", "complaint"),
    ("Litigation", "affidavit"),
    ("Litigation", "subpoena"),
    ("Criminal", "arrest"),
    ("Criminal", "indictment"),
    ("Financial & regulatory", "SEC"),
    ("Financial & regulatory", "fraud"),
    ("Financial & regulatory", "scam"),
    ("Political & ethics", "campaign donations"),
    ("Political & ethics", "ethics violation"),
    ("Associations", "spouse"),
    ("Associations", "business partner"),
    ("Documents", "filetype:pdf"),
    ("Registries", "site:gov"),
    ("Registries", "site:pacer.gov"),
    ("Registries", "site:trellis.law"),
    ("Registries", "site:opencorporates.com"),
]

EXTENDED = [
    ("Financial distress", "bankruptcy"),
    ("Financial distress", "lien"),
    ("Financial distress", "judgment"),
    ("Financial distress", "foreclosure"),
    ("Professional standing", "disbarred"),
    ("Professional standing", "license revoked"),
    ("Professional standing", "sanctions"),
    ("Professional standing", "malpractice"),
    ("Employment & exit", "resigned"),
    ("Employment & exit", "terminated"),
    ("Employment & exit", '"stepped down"'),
    ("Employment & exit", "settlement"),
    ("Corporate footprint", "founder"),
    ("Corporate footprint", '"board of directors"'),
    ("Corporate footprint", "LLC"),
    ("Corporate footprint", '"registered agent"'),
    ("Reputation", "allegations"),
    ("Reputation", "investigation"),
    ("Reputation", "site:reddit.com"),
    ("Reputation", "site:linkedin.com"),
    ("Adjacent registries", "site:justice.gov"),
    ("Adjacent registries", "site:courtlistener.com"),
    ("Adjacent registries", "site:sec.gov"),
    ("Adjacent registries", "site:fec.gov"),
    ("Adjacent registries", "site:archive.org"),
]

PORTALS = [
    ("OpenCorporates", "https://opencorporates.com/officers?q={plus}",
     "Officer/director search. Blocks bots -- hand the link to the user."),
    ("CourtListener", "https://www.courtlistener.com/?q=%22{pct}%22",
     "Free federal dockets (RECAP) and opinions. Best free PACER proxy."),
    ("FEC", "https://www.fec.gov/data/receipts/individual-contributions/"
            "?contributor_name={plus}",
     "Itemized federal political contributions. Usually fetches cleanly."),
    ("SEC EDGAR full-text", "https://www.sec.gov/edgar/search/#/q=%22{pct}%22",
     "Full-text search across filings."),
    ("PACER", "https://pacer.uscourts.gov",
     "Account and per-page fees required. Link it, do not scrape it."),
    ("Trellis", "https://trellis.law",
     "State trial courts. Mostly paywalled."),
]


def build(name, context=None, extended=False):
    terms = list(CORE) + (list(EXTENDED) if extended else [])
    suffix = f' "{context}"' if context else ""
    out = []
    for group, term in terms:
        query = f'"{name}" {term}{suffix}'
        entry = {
            "group": group,
            "term": term,
            "query": query,
            "google_url": "https://www.google.com/search?q=" + quote_plus(query),
        }
        if term.startswith("site:"):
            entry["allowed_domains"] = [term[len("site:"):]]
            entry["websearch_query"] = f'"{name}"{suffix}'
        out.append(entry)
    return out


def portals(name):
    plus, pct = quote_plus(name), quote(name)
    return [
        {"source": src, "url": tpl.format(plus=plus, pct=pct), "note": note}
        for src, tpl, note in PORTALS
    ]


def main():
    ap = argparse.ArgumentParser(description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("name", help="Subject's full name, e.g. 'Enlai Chu'")
    ap.add_argument("--context", help="Disambiguator appended to every query "
                                      "(city, employer, industry)")
    ap.add_argument("--alias", action="append", default=[],
                    help="Additional name variant to run the full set against; "
                         "repeatable")
    ap.add_argument("--extended", action="store_true",
                    help="Include the deeper query set beyond the core eighteen")
    ap.add_argument("--format", choices=("text", "json"), default="text")
    args = ap.parse_args()

    names = [args.name] + args.alias
    payload = {
        "subject": args.name,
        "aliases": args.alias,
        "context": args.context,
        "queries": {n: build(n, args.context, args.extended) for n in names},
        "portals": portals(args.name),
    }

    if args.format == "json":
        json.dump(payload, sys.stdout, indent=2)
        print()
        return

    for n in names:
        entries = payload["queries"][n]
        header = f"QUERIES FOR: {n}"
        print(f"\n{header}\n{'=' * len(header)}")
        if args.context:
            print(f"(narrowed with: {args.context})")
        current = None
        for e in entries:
            if e["group"] != current:
                current = e["group"]
                print(f"\n-- {current} --")
            print(f"  {e['query']}")
            if "allowed_domains" in e:
                print(f"    WebSearch: query={e['websearch_query']!r} "
                      f"allowed_domains={e['allowed_domains']}")
            print(f"    {e['google_url']}")
        print(f"\n  ({len(entries)} queries)")

    print("\nDIRECT SOURCE PORTALS\n=====================")
    for p in payload["portals"]:
        print(f"\n  {p['source']}\n    {p['url']}\n    {p['note']}")
    print()


if __name__ == "__main__":
    main()

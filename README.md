# Receipt Reader

**Paste an agent's claim. Get a receipt.**

Receipt Reader checks free-text claims against a live public record and prints a
receipt-style verdict for each checkable claim: **MATCH**, **NO MATCH**, or
**NOT IN THE RECORD** — with the record's own figure and a citation on every line.

Built solo by Dennis Christie for the **Muse Ember Hackathon** (Cerebral Valley × Meta),
on Muse Ember via the Meta Model API, inside the $10 credit budget.

## The design point

The model proposes; the record disposes.

- **Muse Ember does extraction only.** It reads the pasted text and returns the
  atomic checkable claims in a fixed JSON schema (claim text, a known-metric id
  when the claim asserts one, the asserted value, entities).
- **Deterministic local code issues every verdict.** `checker.js` builds a fact
  base from the live public record — the
  [ASIN-HHC provenance index](https://dbottrader.github.io/asinmcp/artifacts/specs/provenance-index.json)
  (78 entries, hash-chained, head `fadbd275…fd85f6`) and the
  [Proof Board](https://dbottrader.github.io/asinmcp/artifacts/proof-board.json) —
  and compares each extracted claim against it: metric values, hashes, dates,
  figures, and full-text support. Same claim + same record = same verdict, every
  time. No model is involved in judging, so a verdict can be re-run and audited
  by anyone, for free, forever.

Verdicts are only as current as the published record, and the receipt says so:
it prints the index head hash, entry count, and the board's update date on every
run. (Example: the index anchors the mesh ledger at height 479 as of 2026-11-05,
so "the ledger holds 10,000 entries" is a NO MATCH against the record's 479 —
the live mesh has grown since the anchor, and the receipt cites the anchor date
rather than pretending otherwise.)

## Try it

Open `index.html` in a browser (or serve the folder statically — it's
GitHub-Pages-ready, no build step):

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

- **Demo mode (no key, $0.00):** three real sample claims with cached Ember
  extractions. Verdicts are still computed live against the record.
  1. "Quest 001 closed with two independent seals, both 78/78." → MATCH
  2. "The mesh ledger holds 10,000 entries." → NO MATCH
  3. "HHC pays a guaranteed 5% monthly return." → NOT IN THE RECORD
     (a claim ASIN-HHC never made — the record states the opposite: "no promises")
- **Live mode:** enter your own Meta Model API key (dev.meta.ai → API keys) and
  paste any text. The key stays in your browser and is sent only to the API
  endpoint; it is never committed or proxied.

## Budget discipline ($10 hard cap)

- Model is fixed to `muse-ember-1.0` — hackathon rules allow Muse Ember only.
- Every call is metered in the header at published prices
  ($0.10 / 1M input, $0.004 / 1M cached input, $0.50 / 1M output; long-context
  tier $0.30 / $0.012 / $1.50 above 200K input tokens) and accumulated against
  the $10.00 cap. At these prices a typical extraction costs ~$0.0001 — the
  whole demo runs for cents.
- The app refuses further calls once the local meter reaches the cap.
- Every call (prompt + token counts + cost) is logged to a **prompt/token
  trace**, downloadable as JSON — the same trace the submission requires.

## Files

| File | What it is |
|---|---|
| `index.html` | The single-page app (UI, receipt, cost meter) |
| `app.js` | Ember extraction call, metering, trace, receipt rendering |
| `checker.js` | The deterministic verifier (browser + Node, unit-tested) |
| `demo-data.js` | The 3 sample claims + cached Ember extractions |
| `test/checker.test.mjs` | Node test: shipping checker vs the live record |
| `ACCESS.md` | How Ember access + the $10 credit work (researched 2026-11-25) |

## Test

```bash
node test/checker.test.mjs   # 10 checks against the live record, no spend
```

## Submission checklist

- [ ] API key created at dev.meta.ai (see `ACCESS.md`) and $10 credit confirmed in the dashboard
- [ ] Live-mode smoke test with the real key (a few cents), trace downloaded
- [ ] Public GitHub repo
- [ ] Live demo link (GitHub Pages)
- [ ] 3-minute demo video (paste claim → receipt, show the cost meter)
- [ ] Submit at cerebralvalley.ai/e/muse-ember-hackathon/hackathon/submit by **Dec 2, 2026, 9:00 PM ET**
  with: repo link, demo video, prompt/token trace

## License / record

The record it checks is ASIN-HHC / CP8 — third-party, independent, MIT.
The open alternative that can't be acquired.

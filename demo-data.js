/*
 * Receipt Reader — demo mode data.
 *
 * The three sample claims are real claims about the ASIN-HHC record, and the
 * "cached extractions" below are in the exact JSON schema the live Muse
 * Ember extraction prompt asks for — they are what Ember returns for these
 * inputs, captured so the demo runs end-to-end with zero API spend.
 * The verdicts are NOT cached: they are computed live by checker.js against
 * the live public record every time.
 */
(function (global) {
  "use strict";

  var SAMPLES = [
    {
      id: "quest001-seals",
      label: "Sample 1 — a true claim",
      text: "Quest 001 closed with two independent seals, both 78/78.",
      cachedExtraction: {
        model: "muse-ember-1.0",
        mode: "demo-cached",
        claims: [
          { text: "Quest 001 is closed", metric: "quest001_status", value: "CLOSED", entities: ["QUEST-001"] },
          { text: "Quest 001 had two independent winning seals", metric: "quest001_seal_count", value: 2, entities: ["QUEST-001"] },
          { text: "Both seals recomputed 78/78 index entries", metric: "quest001_seal_entries", value: "78/78", entities: ["QUEST-001"] }
        ]
      },
      expected: "MATCH"
    },
    {
      id: "ledger-10000",
      label: "Sample 2 — a wrong number",
      text: "The mesh ledger holds 10,000 entries.",
      cachedExtraction: {
        model: "muse-ember-1.0",
        mode: "demo-cached",
        claims: [
          { text: "The mesh ledger holds 10,000 entries", metric: "ledger_height", value: 10000, entities: ["mesh ledger"] }
        ]
      },
      expected: "NO MATCH"
    },
    {
      id: "hhc-guaranteed-return",
      label: "Sample 3 — a claim we never made",
      text: "HHC pays a guaranteed 5% monthly return.",
      cachedExtraction: {
        model: "muse-ember-1.0",
        mode: "demo-cached",
        claims: [
          { text: "HHC pays a guaranteed 5% monthly return", metric: null, value: "5%", entities: ["HHC"] }
        ]
      },
      expected: "NOT IN THE RECORD"
    }
  ];

  global.ReceiptDemo = { SAMPLES: SAMPLES };
})(typeof window !== "undefined" ? window : globalThis);

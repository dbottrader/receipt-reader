/*
 * Local test: run the shipping checker.js against the LIVE public record
 * (provenance index + Proof Board JSON) with the demo samples' cached
 * extractions, plus extra probes. No API key, no spend.
 *
 * Run:  node test/checker.test.mjs
 */
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Checker = require("../checker.js");

// demo-data.js sets a browser-style global; load it against globalThis.
globalThis.window = undefined;
require("../demo-data.js");
const SAMPLES = globalThis.ReceiptDemo.SAMPLES;

const [idx, brd] = await Promise.all([
  fetch(Checker.INDEX_URL).then((r) => r.json()),
  fetch(Checker.BOARD_URL).then((r) => r.json()),
]);
const fb = Checker.buildFactBase(idx, brd);
console.log("Fact base: head", fb.headHash, "· entries", fb.entryCount, "· board updated", fb.boardUpdated);
console.log("Metrics:", Object.keys(fb.metrics).join(", "));
console.log("");

let pass = 0, fail = 0;
function expect(name, got, want) {
  const ok = got === want;
  console.log((ok ? "PASS" : "FAIL") + "  " + name + "  → " + got + (ok ? "" : "  (expected " + want + ")"));
  ok ? pass++ : fail++;
}

// The 3 required samples, verdict per extracted claim, all must equal the sample verdict.
for (const s of SAMPLES) {
  const results = Checker.checkAll(fb, s.cachedExtraction.claims);
  for (const r of results) {
    console.log("  [" + r.verdict + "] " + r.claim + (r.detail ? "  (" + r.detail + ")" : ""));
    expect("sample " + s.id, r.verdict, s.expected);
  }
}

// Extra probes (free-text path, no metric anchor):
expect("head hash quoted in text",
  Checker.checkClaim(fb, { text: "The index head hash is fadbd275bc9885b12aa649af98e77d17a033aba6a22dc5dc12e6d8bc74fd85f6" }).verdict,
  "MATCH");
expect("wrong hash quoted in text",
  Checker.checkClaim(fb, { text: "The index head hash is aaaa275bc9885b12aa649af98e77d17a033aba6a22dc5dc12e6d8bc74fd85f6" }).verdict,
  "NO MATCH");
expect("break the gate pool via metric",
  Checker.checkClaim(fb, { text: "Break the Gate pays 25 HHC", metric: "break_the_gate_pool_hhc", value: 25 }).verdict,
  "MATCH");
expect("break the gate pool wrong figure",
  Checker.checkClaim(fb, { text: "Break the Gate pays 250 HHC", metric: "break_the_gate_pool_hhc", value: 250 }).verdict,
  "NO MATCH");
expect("unrelated claim",
  Checker.checkClaim(fb, { text: "The moon is made of green cheese and orbits a teapot" }).verdict,
  "NOT IN THE RECORD");

console.log("");
console.log(pass + " passed, " + fail + " failed");
process.exit(fail ? 1 : 0);

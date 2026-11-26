/*
 * Receipt Reader — app logic.
 *
 * Flow: paste a claim → Muse Ember (Meta Model API) EXTRACTS the checkable
 * claims → checker.js verifies each claim against the live public record →
 * a receipt is printed. Ember never issues a verdict.
 *
 * Budget discipline: every live call is metered at published Muse Ember
 * prices and accumulated against the $10.00 hackathon cap. The full
 * prompt/token trace is kept in localStorage and downloadable — it is the
 * same trace the hackathon submission requires as proof of Ember usage.
 */
(function () {
  "use strict";

  var PRICING = {
    standard: { inputPerM: 0.10, cachedPerM: 0.004, outputPerM: 0.50, maxInput: 200000 },
    long:     { inputPerM: 0.30, cachedPerM: 0.012, outputPerM: 1.50 }
  };
  var CAP_USD = 10.00;
  var DEFAULT_ENDPOINT = "https://api.meta.ai/v1";
  var MODEL = "muse-ember-1.0";

  var els = {};
  ["claimText", "checkBtn", "receipt", "spendNow", "spendBar", "tokenCounts",
   "apiKey", "endpoint", "storeKey", "demoMode", "status", "traceList",
   "downloadTrace", "resetSpend", "samples", "recordLine"].forEach(function (id) {
    els[id] = document.getElementById(id);
  });

  var factBase = null;
  var spend = parseFloat(localStorage.getItem("rr_spend_usd") || "0") || 0;
  var trace = [];
  try { trace = JSON.parse(localStorage.getItem("rr_trace") || "[]"); } catch (e) { trace = []; }
  var selectedSample = null;

  // ---------- cost meter ----------

  function costFor(usage) {
    var inTok = usage.prompt_tokens || 0;
    var outTok = usage.completion_tokens || 0;
    var cached = (usage.prompt_tokens_details && usage.prompt_tokens_details.cached_tokens) || 0;
    var p = inTok > PRICING.standard.maxInput ? PRICING.long : PRICING.standard;
    var cost = ((inTok - cached) * p.inputPerM + cached * p.cachedPerM + outTok * p.outputPerM) / 1e6;
    return { input: inTok, cached: cached, output: outTok, cost: cost };
  }

  function renderMeter(last) {
    els.spendNow.textContent = "$" + spend.toFixed(6);
    var pct = Math.min(100, (spend / CAP_USD) * 100);
    els.spendBar.style.width = pct.toFixed(3) + "%";
    els.spendBar.style.background = spend > CAP_USD ? "#c0392b" : "#1e8449";
    var totalIn = 0, totalOut = 0;
    trace.forEach(function (t) { totalIn += t.input_tokens || 0; totalOut += t.output_tokens || 0; });
    els.tokenCounts.textContent = "tokens in " + totalIn.toLocaleString() + " · out " +
      totalOut.toLocaleString() + " · " + trace.length + " call(s) traced" +
      (last ? " · last call $" + last.cost.toFixed(6) : "");
    renderTrace();
  }

  function renderTrace() {
    if (!trace.length) { els.traceList.textContent = "No calls yet."; return; }
    els.traceList.textContent = trace.map(function (t, i) {
      return "#" + (i + 1) + "  " + t.ts + "  " + t.mode + "  " + t.model +
        "  in " + t.input_tokens + " / out " + t.output_tokens +
        "  $" + t.cost_usd.toFixed(6) + "  (cum $" + t.cumulative_usd.toFixed(6) + ")";
    }).join("\n");
  }

  function logTrace(entry) {
    entry.cumulative_usd = spend;
    trace.push(entry);
    localStorage.setItem("rr_trace", JSON.stringify(trace));
    localStorage.setItem("rr_spend_usd", String(spend));
  }

  // ---------- record ----------

  function loadRecord() {
    els.recordLine.textContent = "Loading the public record…";
    return Promise.all([
      fetch(ReceiptChecker.INDEX_URL).then(function (r) { return r.json(); }),
      fetch(ReceiptChecker.BOARD_URL).then(function (r) { return r.json(); })
    ]).then(function (docs) {
      factBase = ReceiptChecker.buildFactBase(docs[0], docs[1]);
      els.recordLine.textContent = "Record loaded: provenance index head " +
        (factBase.headHash ? factBase.headHash.slice(0, 12) + "…" : "?") +
        " · " + factBase.entryCount + " entries · Proof Board updated " + factBase.boardUpdated;
      els.checkBtn.disabled = false;
    }).catch(function (err) {
      els.recordLine.textContent = "Could not load the public record (" + err.message + "). Check your connection and reload.";
    });
  }

  // ---------- Ember extraction ----------

  function extractionPrompt() {
    var metricList = Object.keys(factBase.metrics).map(function (id) {
      return "  - " + id + ": " + factBase.metrics[id].desc;
    }).join("\n");
    return {
      system:
        "You extract checkable factual claims from text about ASIN-HHC / CP8. " +
        "Return ONLY a JSON object: {\"claims\":[{\"text\":string,\"metric\":string|null,\"value\":any,\"entities\":[string]}]}. " +
        "Extract at most 8 atomic claims — one fact per claim. For each claim, if it asserts a value for one of these known metrics, set \"metric\" to its id and \"value\" to the asserted value exactly as stated (numbers as numbers, counts like 78/78 as the string \"78/78\", hashes as the full string, dates as YYYY-MM-DD); otherwise set \"metric\" to null and \"value\" to the key asserted figure or null. " +
        "Known metrics:\n" + metricList + "\n" +
        "Do not judge whether claims are true. Extraction only.",
      user: null // filled per call
    };
  }

  function callEmber(text) {
    var key = els.apiKey.value.trim();
    var endpoint = (els.endpoint.value.trim() || DEFAULT_ENDPOINT).replace(/\/$/, "");
    var prompt = extractionPrompt();
    prompt.user = "Text to extract claims from:\n\n" + text;
    return fetch(endpoint + "/chat/completions", {
      method: "POST",
      headers: { "Authorization": "Bearer " + key, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: prompt.system },
          { role: "user", content: prompt.user }
        ],
        response_format: { type: "json_object" }
      })
    }).then(function (r) {
      return r.json().then(function (body) {
        if (!r.ok) throw new Error("Meta Model API " + r.status + ": " + (body.error && body.error.message || JSON.stringify(body).slice(0, 200)));
        return { body: body, prompt: prompt };
      });
    });
  }

  function parseExtraction(apiBody) {
    var content = apiBody.choices && apiBody.choices[0] && apiBody.choices[0].message && apiBody.choices[0].message.content;
    if (!content) throw new Error("Ember returned no content.");
    var parsed = JSON.parse(content);
    if (!Array.isArray(parsed.claims)) throw new Error("Ember response had no claims array.");
    return parsed.claims;
  }

  // ---------- receipt ----------

  function pad(s, n) { s = String(s); while (s.length < n) s += " "; return s; }

  function renderReceipt(originalText, extractionMode, results, callInfo) {
    var lines = [];
    lines.push("================================================");
    lines.push("          RECEIPT READER — CLAIM CHECK");
    lines.push("================================================");
    lines.push("Record : ASIN-HHC Provenance Index + Proof Board");
    lines.push("Head   : " + (factBase.headHash || "?"));
    lines.push("Entries: " + factBase.entryCount + " · Board updated " + factBase.boardUpdated);
    lines.push("Time   : " + new Date().toISOString());
    lines.push("------------------------------------------------");
    lines.push("CLAIM AS PASTED:");
    lines.push(originalText.slice(0, 500));
    lines.push("------------------------------------------------");
    if (!results.length) {
      lines.push("No checkable claims were extracted.");
    }
    results.forEach(function (r, i) {
      lines.push("[" + (i + 1) + "] " + pad(r.verdict, 18) + r.claim);
      if (r.detail) lines.push("    " + r.detail);
      if (r.cite) lines.push("    cite: " + r.cite);
    });
    lines.push("------------------------------------------------");
    lines.push("Extractor: Muse Ember (" + MODEL + ") — extraction only.");
    lines.push("Verdicts : deterministic local code vs the live");
    lines.push("           public record. The model does not judge.");
    if (callInfo) {
      lines.push("Tokens   : in " + callInfo.input + " (cached " + callInfo.cached + ") · out " + callInfo.output);
      lines.push("Call cost: $" + callInfo.cost.toFixed(6) + " · mode " + extractionMode);
    } else {
      lines.push("Call cost: $0.000000 · mode " + extractionMode + " (no API call)");
    }
    lines.push("Spend    : $" + spend.toFixed(6) + " / $" + CAP_USD.toFixed(2) + " cap");
    lines.push("================================================");
    els.receipt.textContent = lines.join("\n");
  }

  // ---------- main action ----------

  function setStatus(msg) { els.status.textContent = msg || ""; }

  function onCheck() {
    var text = els.claimText.value.trim();
    if (!text) { setStatus("Paste a claim first."); return; }
    if (!factBase) { setStatus("The record has not loaded yet."); return; }
    els.checkBtn.disabled = true;
    setStatus("Working…");

    var demo = els.demoMode.checked;
    var sample = selectedSample && selectedSample.text === text ? selectedSample : null;

    if (demo && sample) {
      var claims = sample.cachedExtraction.claims;
      logTrace({
        ts: new Date().toISOString(), mode: "demo-cached", model: MODEL,
        endpoint: "(none — cached extraction)", prompt: "(cached extraction for sample \"" + sample.id + "\")",
        input_tokens: 0, cached_tokens: 0, output_tokens: 0, cost_usd: 0
      });
      var results = ReceiptChecker.checkAll(factBase, claims);
      renderReceipt(text, "demo-cached", results, null);
      renderMeter(null);
      setStatus("Demo mode: cached Ember extraction, verdicts computed live against the record.");
      els.checkBtn.disabled = false;
      return;
    }

    if (demo && !sample) {
      setStatus("Demo mode covers the 3 samples (or turn demo mode off and use your own key for live extraction).");
      els.checkBtn.disabled = false;
      return;
    }

    if (!els.apiKey.value.trim()) {
      setStatus("Enter your Meta Model API key (dev.meta.ai → API keys), or use demo mode.");
      els.checkBtn.disabled = false;
      return;
    }
    if (spend >= CAP_USD) {
      setStatus("Budget cap reached: $" + spend.toFixed(6) + " of $" + CAP_USD.toFixed(2) + ". No further calls.");
      els.checkBtn.disabled = false;
      return;
    }

    callEmber(text).then(function (res) {
      var claims = parseExtraction(res.body);
      var info = costFor(res.body.usage || {});
      spend += info.cost;
      logTrace({
        ts: new Date().toISOString(), mode: "live", model: MODEL,
        endpoint: (els.endpoint.value.trim() || DEFAULT_ENDPOINT),
        prompt: res.prompt.system + "\n---\n" + res.prompt.user,
        input_tokens: info.input, cached_tokens: info.cached, output_tokens: info.output,
        cost_usd: info.cost
      });
      var results = ReceiptChecker.checkAll(factBase, claims);
      renderReceipt(text, "live", results, info);
      renderMeter(info);
      setStatus(claims.length + " claim(s) extracted by Ember and checked against the record.");
    }).catch(function (err) {
      setStatus("Extraction failed: " + err.message);
    }).finally(function () {
      els.checkBtn.disabled = false;
    });
  }

  // ---------- wiring ----------

  ReceiptDemo.SAMPLES.forEach(function (s) {
    var b = document.createElement("button");
    b.type = "button";
    b.textContent = s.label;
    b.addEventListener("click", function () {
      els.claimText.value = s.text;
      selectedSample = s;
      if (!els.demoMode.checked) els.demoMode.checked = true;
      setStatus("Sample loaded. Demo mode on — the check is free and the verdicts are computed live.");
    });
    els.samples.appendChild(b);
  });
  els.claimText.addEventListener("input", function () {
    if (selectedSample && els.claimText.value.trim() !== selectedSample.text) selectedSample = null;
  });
  els.checkBtn.addEventListener("click", onCheck);
  els.downloadTrace.addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ project: "Receipt Reader", model: MODEL, cap_usd: CAP_USD, total_spend_usd: spend, trace: trace }, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "receipt-reader-prompt-token-trace.json";
    a.click();
    URL.revokeObjectURL(a.href);
  });
  els.resetSpend.addEventListener("click", function () {
    spend = 0; trace = [];
    localStorage.removeItem("rr_spend_usd");
    localStorage.removeItem("rr_trace");
    renderMeter(null);
    setStatus("Spend meter and trace reset locally. (Your real API usage is whatever the Meta dashboard shows — this meter is a local ledger.)");
  });
  els.storeKey.addEventListener("change", function () {
    if (els.storeKey.checked) localStorage.setItem("rr_key", els.apiKey.value);
    else localStorage.removeItem("rr_key");
  });
  els.apiKey.addEventListener("change", function () {
    if (els.storeKey.checked) localStorage.setItem("rr_key", els.apiKey.value);
  });
  var savedKey = localStorage.getItem("rr_key");
  if (savedKey) { els.apiKey.value = savedKey; els.storeKey.checked = true; }

  renderMeter(null);
  loadRecord();
})();

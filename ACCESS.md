# Muse Ember access — researched 2026-11-25/26

Everything Receipt Reader needs from the Meta Model API, verified from Meta's
own docs (dev.meta.ai) and the Cerebral Valley event pages.

## API facts

| Item | Value |
|---|---|
| Base URL | `https://api.meta.ai/v1` |
| Model ID | `muse-ember-1.0` (Standard mode only; no Contributor variant) |
| Endpoints | Responses `POST /v1/responses` · Chat Completions `POST /v1/chat/completions` · Messages |
| Auth | `Authorization: Bearer <MODEL_API_KEY>` |
| Key format | starts with `LLM_`, then a numeric id and the secret |
| Context / max output | 1,048,576 tokens / 524,288 tokens |
| Structured output | Supported (schema-guaranteed JSON) — the app asks for `response_format: json_object` and parses defensively |

## Pricing (per 1M tokens) — what the cost meter uses

| Tier | Input | Cached input | Output |
|---|---|---|---|
| Requests ≤ 200K input tokens | $0.10 | $0.004 | $0.50 |
| Requests > 200K input tokens (whole request) | $0.30 | $0.012 | $1.50 |

Receipt Reader's prompts are a few hundred tokens, so it always meters at the
standard tier; the long-context tier is implemented anyway for correctness.

## The $10 hackathon credit

- Every selected participant receives **$10 in Meta Model API credits**.
- Credits were issued at the start of the build window (Nov 23, 9:00 AM ET);
  participants approved after Nov 23 receive credits **within 24 hours of
  approval** (Dennis was approved Nov 25 → credit should land by Nov 26).
- The credit lives on the participant's Meta Model API account — check it in
  the dashboard at dev.meta.ai (Usage / Billing tabs).
- Waiver rules: total Meta Model API spend for the hackathon may not exceed
  the $10 credit; no adding funds, no second accounts; the project's AI
  functionality must run on Muse Ember only. Overage or other models =
  prize-ineligible.

## The one step that needs Dennis's hand (≈2 minutes, signed-in console)

API keys are created in the Model API dashboard, and a key is shown **once** —
so this step can't be delegated:

1. Go to **https://dev.meta.ai** and log in (the Meta account used for the hackathon).
2. Open the **API keys** tab.
3. Click **Create API key**, name it (e.g. `receipt-reader`), click **Create**.
4. Copy the key immediately (starts with `LLM_`) — it is shown only once.
5. In the dashboard's **Billing / Usage** tabs, confirm the $10 hackathon credit is present.
6. Paste the key into Receipt Reader's Settings panel when running live mode
   (or `export MODEL_API_KEY=…` for CLI experiments). Never commit it.

Sources: dev.meta.ai/docs (Muse Ember page, Authentication, Quickstart),
cerebralvalley.ai/e/muse-ember-hackathon and its waiver.

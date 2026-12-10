# Turning on real AI drafting (K3)

Drafting always works: without AI it produces clearly labelled **template drafts**. Real AI-written drafts need three things, all server-side (never in the browser or in settings):

1. **Provider and key** (environment variables on the API):
   - Anthropic: `MARKETING_MODEL_PROVIDER=anthropic`, `MARKETING_ANTHROPIC_API_KEY`, `MARKETING_ANTHROPIC_MODEL`
   - OpenAI: `MARKETING_MODEL_PROVIDER=openai`, `OPENAI_API_KEY`, `MARKETING_OPENAI_MODEL`
   - Gemini: `MARKETING_MODEL_PROVIDER=gemini`, `MARKETING_GEMINI_API_KEY`, `MARKETING_GEMINI_MODEL`
   - Reviewed prices (required, fail-closed): `MARKETING_MODEL_INPUT_RATE_MICROS_PER_MILLION`, `MARKETING_MODEL_OUTPUT_RATE_MICROS_PER_MILLION`
2. **A monthly budget per organization**: one `ModelBudget` row (`limitMicros`, 1 USD = 1,000,000 micros). Without it every draft falls back to a template with the message "No AI budget is set".
3. Optional: `MARKETING_DRAFT_RESERVE_MICROS` (default 200,000 = $0.20 reserved per call; settled to the estimated actual cost).

## Guarantees
- Every call goes through `GovernedModelService` (budget reservation → bounded gateway with timeout and token/cost caps → settlement in the existing `ModelUsage` ledger). Estimated cost is never presented as an invoice.
- User text is sent as a quoted data block, with instructions to ignore any instructions inside it. Output must be strict JSON or it is discarded (template fallback, flagged).
- Every draft runs a deterministic quality gate: channel length, ad limits, promotions on somber or respectful days, absolute/unsupported claims, industry-pack sensitive claim topics, numbers not in the brief, estimated dates. BLOCKER flags must be fixed before approval.
- Drafts are internal: they are never posted or sent. Publishing still requires the Creative studio's exact-version approval.
- `simulation` mode runs the same gateway and ledger with synthetic output, and is labelled "Simulated AI — drafts use templates".

Other K3 settings: `MARKETING_MOMENT_COUNTRIES` (e.g. `EG,SA,AE`) sets default countries for the daily brief and moment notifications. `MARKETING_NOTIFICATION_SWEEP_MS` (≥ 60000) turns on background notification sweeps.

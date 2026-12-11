# JD Role Classifier: Strict Structured Outputs

## Architecture comparison

| Concern | Previous contract | Strict contract |
|---|---|---|
| LLM response format | `json_object`; syntax-only JSON mode | `json_schema` with `strict: true` |
| LLM schema | Rich discriminated Pydantic union with defaulted/omitted branch fields | Required, closed wire objects; nullable branch fields and explicit enums |
| Application model | Model response validated directly into internal Pydantic models | Wire model → source and semantic validation → existing internal models → existing persistence |
| Skills | Model independently supplied required, preferred, and distinguishing lists | Evidence-bearing mentions and strength labels; deterministic application projection |
| Hiring structure | Model-provided listing scope with a post-validation opening check | `single_position`, `separate_positions`, `combined_position`, or `uncertain`; uncertain routes to review |
| Errors | API errors and Pydantic/application errors shared a broad response path | API/transport, structural, source evidence, and semantic failures have separate categories |

The previous v3 prompt and rich Pydantic schema remain in `app/jd_role_classifier.py` for historical compatibility. The new classifier lives in `app/jd_role_strict_classifier.py` and is used by the pilot entry points. The new `jd-role-classifier-v4-strict` prompt and `jd-role-wire-v1` schema identifiers produce distinct cache fingerprints, so old classifications are not treated as results of the new contract.

## Groq compatibility

The configured `openai/gpt-oss-120b` model is listed by Groq as supporting Strict Mode ([Structured Outputs documentation](https://console.groq.com/docs/structured-outputs), [model page](https://console.groq.com/docs/model/openai/gpt-oss-120b)). The wire schema uses objects, arrays, strings, numbers, enums, nullable values (`anyOf` with `null`), local `$defs`/`$ref`, required properties, and `additionalProperties: false`. It omits discriminators, `oneOf`, defaulted fields, numeric/string bounds, and other schema features not needed by this contract. A local compatibility test verifies the generated schema uses only the selected constructs and that each object is closed and all its properties are required.

Pydantic's current discriminated union is not used as the Groq wire schema: it emits a tagged union (`oneOf` and discriminator metadata) and represents branch-specific optional/defaulted values differently from the strict required-field contract. The prior classifier also sent `{"type": "json_object"}`, which guarantees JSON syntax rather than schema adherence.

Strict decoding addresses structural conformance only. Role selection, evidence truth, skill strength, catalog identity, and hiring-structure interpretation remain application-level semantic checks.

## Wire and conversion design

Every wire property is required. Values unavailable in the source are `null`; collections are arrays. Each role item has one enum decision (`existing_role`, `proposed_role`, or `unresolved`), identity/proposal values, reasons, source quotes, confidence, and skill mentions. Hiring structure is a separate enum. Existing-role IDs and names are checked against the approved catalog before constructing the existing `JDRoleClassification` models.

Each skill mention retains its source wording and one strength: `required`, `preferred`, `mentioned`, or `unclear`. Only explicit required/preferred language creates those internal lists. A `mentioned` skill becomes distinguishing only when the same skill is present in an evidenced responsibility; `unclear` remains out of all three derived skill lists. Duplicate mention names do not create duplicate requirements.

Source quotations are checked after Unicode NFKC normalization, common typographic quote/dash normalization, zero-width formatting removal, whitespace folding, and case folding. Punctuation and lexical wording remain otherwise intact. A quote must still be a contiguous substring after this normalization; absent evidence is rejected. Multiple responsibility groups do not establish multiple openings: `separate_positions` additionally requires an explicit source quote that indicates multiple positions/openings.

## Error handling and persistence

Diagnostics distinguish connection errors, rate limits, HTTP/API errors, malformed or structurally invalid JSON, source-evidence failures, and semantic classification failures. Only connection failures, rate limits, and HTTP 5xx responses are transient. The pilot makes at most two retries (three total attempts) with bounded backoff, records each attempt and raw model response where present, and never retries deterministic structural/evidence/semantic failures. Request headers and credentials are not persisted.

The classifier does not initialize a database. The existing repository receives the converted internal model and records the new run's prompt/schema versions. No migration is introduced. The interrupted Phase 3.1 run, its database rows, historical classifications, and original reports were not changed.

## Offline evaluation and expected cost

Mock tests cover schema compatibility, all role decisions, approved-role ID validation, all four skill strengths, missing/fabricated evidence, Unicode/whitespace normalization, all hiring structures, uncertain review routing, malformed/incomplete responses, transient error classification, and cache invalidation against the historical schema version. No live Groq request was used.

For `N` uncached job descriptions, the ordinary path makes `N` Groq requests. Transient failures can add up to two requests per job (maximum `3N`); deterministic response validation failures add no retry. The recovered Phase 3.1 run recorded 19 calls for 10 selected records and 83,720 total tokens (52,212 input; 31,508 output). The new contract would ordinarily use 10 calls for an equivalent 10-record uncached sample, about 47% fewer requests. If average tokens per request were unchanged, linear scaling gives about 44,063 tokens and $0.01407 for that sample, versus the historical $0.02674. The smaller system prompt may reduce input tokens, while changed output lengths can move the estimate either way. These are offline estimates, not measured Strict Mode usage.

Prompt cost should decrease because the new request no longer repeats a large application schema in the system message, while the wire response remains compact and evidence-based. Exact savings cannot be established offline. Using the currently published GPT-OSS 120B rates, the Phase 3.1 recorded usage estimates to about $0.02674; estimate future cost as `input_tokens × $0.15 / 1,000,000 + output_tokens × $0.60 / 1,000,000`. A future approved pilot is required to measure actual token usage.

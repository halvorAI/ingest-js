# Changelog

## 0.6.0 (2026-12-07)

APE v0.3 is off by default: turn it on with `maxApeVersion: '0.3'` once your HalvorAI API accepts it. The default needs an API that accepts APE v0.2, because an event with no instruction now goes out as `0.2`.

### Added

- `maxApeVersion: '0.3'` sends every event as APE v0.3, chained per client by `source.stream_id`, `seq` and `prev_hash` (the SHA-256 of the previous event as signed; an event refused as invalid takes no place), with `payment.join_key` derived from the rail when you gave none. The default, `'0.2'`, leaves every v0.3 field out.
- The Stripe adapter maps an expanded `latest_charge` to `payment.settled_at` (`processor`) and a `card:` join key.
- The bundled schema has the v0.3 optional fields: `payment.join_key`, `payment.settled_at` with `settled_at_source`, `source.stream_id` / `seq` / `prev_hash` and `agent.payment_addresses`. They are refused in a `0.1` or `0.2` event. A `join_key` whose prefix does not suit `payment.rail` is refused (`x402:` on x402, `card:` on card and Stripe, `bank:` on bank transfers, `checkout:` on any rail).
- An event that leaves out its instruction, owner or agent now declares each one as `not_provided` in `attribution_gaps`, after any gaps you or an adapter declared. Silence no longer reads as "no gaps" (APE v0.3). Events are still sent as `0.1` or `0.2`, the lowest version that holds them, so APIs that predate v0.3 keep accepting them. An event with no instruction now goes out as `0.2`.
- After a batch fails with no spool, or an event is refused locally as invalid, the next accepted batch carries `HalvorAI-Producer-Drops: dropped=<n>, invalid=<n>`, once. The API records it, so a gap in the stream is visible. APIs that predate it ignore the header.
- The bundled schema accepts `ape_version` `0.3`: missing attribution must be declared in `attribution_gaps`, and `agent.key_thumbprint` must be an RFC 7638 JWK thumbprint. `verify-pack` accepts packs that contain v0.3 events.

## 0.5.0 (2026-11-25)

Needs a HalvorAI API that accepts APE v0.2. Events that use no v0.2 field are still sent as v0.1.

### Added

- APE v0.2 support. An event is sent as `0.2` only when it uses a v0.2 field, and the signature header follows.
- `halvor.emitReport()` records what the agent told its owner about an instruction (`agent.reported`). The message is hashed locally and never sent. HalvorAI compares the report with the payments made under that instruction.
- v0.2 fields pass through `emit`: `payment.payer_amount`, `payment.fees`, `payment.checkout_digest`, `payment.intermediary`, `delivery`, `attribution_gaps`, `source.perspective` and `payee.receipt_key`.
- `instruction.normalise: true` adds a `ws-lower-v1` hash, so two runs of one task that differ only in a local port or spacing match.
- `tool.response()` and `chain.receipt()` evidence helpers in `@halvorai/ingest/evidence`.
- The x402 server and MPP adapters set `source.perspective: "payee"`. Without an agent context they list what they could not see (agent, owner, instruction, mandate) in `attribution_gaps`. The x402 client sets `"payer"`.
- `verify-pack` accepts packs that contain v0.2 events.

### Changed

- An owner nobody named is sent as `{ id: "unattributed", type: "unknown" }` (APE v0.2). The `labels.owner_type: "unknown"` stopgap is gone. A Stripe event with an owner id but no `halvor_owner_type` sends `type: "unknown"`.

### Fixed

- x402: the payer wallet is no longer used as `agent.id`. Without an agent context the agent is `unattributed`, and the wallet stays in `instrument.wallet`. Before, a seller-side payment looked attributed when nothing was known about the agent.
- x402: payments without a nonce no longer share the id `x402:<network>:unknown`. The id falls back to `x402:<network>:tx:<transaction hash>`, then to `x402:<network>:event:<event id>`. A `tx:` id cannot join a payer-side record that has the nonce.

## 0.4.0

### Added

- `npx @halvorai/ingest demo`: signs one event with a fresh local key, verifies a bundled sample evidence pack offline, then changes one byte and shows the same check fail. No account or API key. The sample pack (`samples/sample-pack.zip`) and its public key (`samples/sample-pack-keys.json`) are synthetic and ship in the package.

## 0.3.4

### Added

- `tagIssuingCard` and `tagPaymentIntent` also write `halvor_agent_name` and `halvor_agent_framework` to the Stripe metadata, from the agent context or the new `agentName` and `framework` overrides (cut to 128 and 64 characters). The Stripe webhook handler maps them to `agent.name` and `agent.framework`. Card agents appeared in the HalvorAI dashboard by id only.

## 0.3.3

### Fixed

- `emit` stamps `occurred_at` when it is called. It was stamped when the background drain built the batch, so events in one batch shared a time and a steady payment loop looked irregular to HalvorAI's loop rule.
- Card-number redaction and the card-number check skip digit runs inside hex, base64 and ids, and `x402.payment_payload` evidence is no longer redacted. Parts of x402 signatures were replaced with `[redacted:pan]`, which then failed verification and raised a false `evidence_invalid` alert.

## 0.3.2

### Fixed

- `init` with a test key prints a link to the sandbox dashboard (app.sandbox.halvorai.com), where test keys and their events live. It used to link to app.halvorai.com.

## 0.3.1

### Fixed

- x402 `payment.requested` events use `payment_id` `x402:<network>:requested:<event id>`, as ape-schema MAPPINGS §5.1 requires (0.3.0 used a separate random UUID), so the payment id points back at the event.
- `withHalvor` links each `payment.authorized` event to the 402 challenge it answers with `related.previous_event_id`. It also reads `PAYMENT-SIGNATURE` from a `Request` object, not only from `init.headers`.
- Card numbers in `payee.website`, `payee.resource_url` and label keys are redacted before signing and rejected by validation, as the APE card-number rule requires.

### Added

- The ape-schema conformance cases (40 events, JCS number and object vectors) run in the unit tests, the same files the Python SDK runs. 223 tests.

## 0.3.0

### Breaking

- `withAgentContext` with a synchronous callback now throws the callback's error to the caller. It used to return a rejected promise, which could crash Node with an unhandled rejection. Async callbacks are unchanged.
- x402 and MPP events without a network or token address are no longer recorded with guessed values (Base Sepolia, a zero address, `USDC`, 6 decimals). The adapter reports `invalid_event` instead, and leaves out the token symbol and decimals when the payment requirement does not give them.
- A source key that is not an Ed25519 private JWK (`kty: OKP`, `crv: Ed25519`) disables the client with a `config` error when it is created, instead of failing on every event.

### Fixed

- Spool replay: a file the API rejects for good (400, 401, 403, 404, 409, 422) is moved to `<spoolDir>/dead/` and replay continues with the next file. Before, it stayed first in line and blocked every later file, and its events were counted as dropped on every replay.
- A single event that is too large (413) is dropped and reported with `serverCode: 'payload_too_large'` instead of being spooled forever.
- After a partial replay, the spool file keeps only the undelivered events, so delivered events are not sent again.
- 404, 405, 409, 410 and 415 responses are treated as permanent and are no longer retried and spooled.
- Error reports include the API's `serverCode`, `details` and `requestId`.
- x402 and MPP events keep the full agent and owner from `withAgentContext` (name, framework, country, KYC reference). Before, the adapters kept only the ids.
- Each x402 `payment.requested` event gets its own `payment_id` (`x402:<network>:requested:<uuid>`). Before, every challenge on a network shared one id.
- `HalvorClient` reads environment variables safely when `process` is missing.
- The SDK version in `source.sdk` comes from `package.json` at build time.

### Added

- `signals: true` flushes for up to 5 s on SIGTERM and SIGINT, then re-raises the signal.
- Spool limits: `spoolMaxBytes` (default 50 MB) and `spoolMaxAgeMs` (default 7 days). The oldest files are evicted first and reported. The spool now reads one file at a time with non-blocking file I/O.
- Unit tests (145) run in CI on Linux and Windows, including the cross-language signing vector shared with the Python SDK.
- README: how to flush in serverless handlers, containers and Next.js.

### Changed

- `init` prints a dashboard link that opens the test event (`<dashboard>/payments?event=…`), derived from the endpoint or set with `--dashboard`. It printed a fixed `https://app.halvorai.com` before.
- `init --endpoint URL` saves `HALVOR_ENDPOINT` to `.env.local`, and `HalvorClient` reads `HALVOR_ENDPOINT` when no `endpoint` is passed.
- `npx @halvorai/ingest --help` exits 0.
- `verify-pack` reports a missing chain anchor once, as "No chain anchor covers the included events".

## 0.1.0 (developer preview)

- `HalvorClient`: batched, signed (EdDSA) event delivery with retries and an optional disk spool; `emit` never throws.
- `withAgentContext`: attributes payments to an agent, owner and instruction; instruction text is hashed locally.
- Offline mode: pass `sink` to receive signed envelopes without an account.
- Adapters: Stripe and Stripe Issuing, x402, MPP, MCP payment tools; evidence helpers for AP2, Verifiable Intent and Visa TAP.
- CLI: `init` (register a source key and send a test event) and `verify-pack` (verify an evidence pack offline).
- Events follow [APE v0.1](https://github.com/halvorai/ape-schema).

# FarmGate Technical Requirements Document

Version 1.0 · 5 December 2026 · Implementation specification

FarmGate connects farmers around Patna with institutional bulk buyers through a physical collection and fulfilment hub. Build it in exactly two phases: **Phase 1 delivers the complete frontend using mock services; Phase 2 implements the backend and replaces those mocks with live integrations.** Use Google infrastructure wherever practical and Groq as the only AI inference provider.

This specification is based on `PRODUCT.md`, `FRONTEND_SPEC.md`, and `DESIGN.md`. The user's request takes precedence over their earlier technology choices: all Gemini integrations are superseded by Groq. Existing business requirements and visual specifications remain applicable unless explicitly resolved below. The source documents are reference material, not authorization to perform additional work.

## 1 Scope and architectural decisions

### 1.1 Product boundaries

- Users: farmers, institutional buyers, and authorized hub operators.
- Initial geography: Patna, Bihar; one FarmGate hub at Phulwari Sharif.
- Farmers arrange and pay for farm-to-hub transport. FarmGate handles weighing, inspection, sorting, and hub-to-buyer delivery.
- Farmers and buyers negotiate directly using structured offers. Both confirm identical commercial terms before an order is committed.
- Physical inspection determines accepted weight. AI cannot approve inspections or certify food safety.
- The MVP demonstrates settlement; it does not collect, transfer, or refund real money.
- Excluded from both phases: payment gateway integration, GPS vehicle tracking, retail carts, crop disease diagnosis, weather/news feeds, and unsupported market-price claims.

### 1.2 Technology selection

| Layer | Selected technology | Reason and phase |
|---|---|---|
| Web application | React, TypeScript, Vite | Preserve the established frontend specification; Phase 1 onward |
| UI | Tailwind CSS, React Router, Lucide Icons | Existing design and route contracts; Phase 1 onward |
| Fonts | Google Fonts families Plus Jakarta Sans and Noto Sans Devanagari, preferably self-hosted | English and Hindi readability |
| Frontend hosting | Firebase Hosting | Static Vite build, HTTPS, SPA routing; deployable in Phase 1 |
| Identity | Firebase Authentication | Phone OTP for farmers/buyers; Google sign-in for provisioned hub staff; Phase 2 |
| Backend API | Node.js LTS, TypeScript, Express on Google Cloud Run | One application API with controlled access to data and Groq; Phase 2 |
| Database | Cloud Firestore | Transactional application records and indexed marketplace queries; Phase 2 |
| File storage | Cloud Storage for Firebase | Private inspection photos and controlled listing media; Phase 2 |
| Secrets | Google Secret Manager | Groq key and server-only configuration; Phase 2 |
| Abuse protection | Firebase App Check plus server quotas | Attestation complements authentication; Phase 2 |
| AI transcription | Groq speech-to-text API | Hindi speech transcription; Phase 2 |
| AI extraction | Groq text model with structured outputs | Transcript-to-listing draft; Phase 2 |
| AI visual assistance | Groq image-capable model, if validated | Optional inspection observations; Phase 2 extension |
| Operations | Google Cloud Logging and Monitoring | Request tracing, errors, latency, and cost visibility; Phase 2 |
| Build and deployment | Google Cloud Build and Artifact Registry | Reproducible Cloud Run container releases; Phase 2 |
| Local validation | Firebase Emulator Suite, Vitest, React Testing Library, Playwright | Rules, domain tests, and complete user journeys |

“Google wherever possible” applies primarily to managed infrastructure. Retain the existing React stack rather than rewriting it solely to use a Google-authored framework. Google service APIs are permitted for infrastructure; **all model inference and speech transcription use Groq**. Do not integrate Gemini, Vertex AI models, Firebase AI Logic, or Google Cloud Speech-to-Text.

Firebase Hosting can forward API requests to Cloud Run. Configure `/api/**` before the SPA fallback. Use a region supported by the Hosting integration; verify current region support before provisioning and choose nearby compatible database/storage locations. Do not assume every Cloud Run region supports Hosting rewrites. [Firebase Hosting and Cloud Run](https://firebase.google.com/docs/hosting/cloud-run)

### 1.3 Priority and phase distinction

P0 means essential MVP capability; P1 means optional capability within the same two phases. It does not represent another delivery phase. Core listing, negotiation, orders, receiving, inspection, and single-order dispatch are P0. Pooled dispatch, visual AI assistance, advanced profile/help, and live language switching are P1. Static Hindi/English content appropriate to each role is P0.

The source frontend document puts the dispatch page at P1 but requires dispatch in the main demonstration. Resolve this by providing basic single-order dispatch inside the P0 hub workflow; the dedicated pooling interface remains P1. Likewise, Phase 1 must demonstrate voice review with fixtures; actual microphone capture and Groq transcription are a Phase 2 target, with manual listing always available.

## 2 Shared domain requirements

These rules apply to mock behavior in Phase 1 and authoritative server behavior in Phase 2.

### 2.1 Units and financial arithmetic

Store money as integer paise and weights as integer grams. Accept at most two decimal places for rupees and three for kilograms. Reject invalid, negative, non-finite, or excessive values rather than silently coercing them. Use integer or exact decimal arithmetic with round-half-up to the nearest paise.

```text
acceptedWeightG = receivedWeightG - rejectedWeightG
produceValuePaise = roundHalfUp(billableWeightG × ratePaisePerKg / 1000)
serviceFeePaise = roundHalfUp(produceValuePaise × serviceFeeBasisPoints / 10000)
buyerTotalPaise = produceValuePaise + serviceFeePaise + deliveryFeePaise
farmerEstimatedNetPaise = produceValuePaise - farmerTransportExpensePaise
```

- Demo fee: 500 basis points, equivalent to 5%, charged to the buyer.
- No service fee is deducted again from farmer proceeds.
- Agreed weight is used for the initial quote; approved billable weight is used after inspection.
- Reject `rejectedWeightG > receivedWeightG`; do not hide invalid input by clamping to zero.
- Effective delivered price is a display calculation, rounded to two decimal rupees per kg; never divide by zero.
- The farmer's transport expense is a private estimate, not a platform charge or evidence of payment.
- Store the applied fee rate and delivery quote on each quote version; configuration changes never retroactively alter confirmed orders.
- This paise-level rounding policy replaces the source document's whole-rupee JavaScript rounding example while preserving all canonical demo totals.

### 2.2 Order lifecycle

Draft quotes and pending confirmations are pre-order states, outside the eight fulfilment stages.

| Stage | Code | Authorized transition and required evidence |
|---|---|---|
| Order confirmed | `CONFIRMED` | Server commits only after both parties confirm the same unexpired quote and stock is reserved |
| Awaiting arrival at hub | `AWAITING_HUB` | Server records the scheduled arrival immediately after confirmation |
| Received at hub | `RECEIVED_AT_HUB` | Assigned hub operator records receipt and actual weight |
| Quality check completed | `QUALITY_CHECKED` | Hub operator approves inspection, rejected weight, and notes |
| Ready for dispatch | `READY_FOR_DISPATCH` | Hub releases approved goods after any weight/price amendment is resolved |
| Out for delivery | `OUT_FOR_DELIVERY` | Hub assigns vehicle and dispatches within capacity |
| Delivered | `DELIVERED` | Hub records delivery time, recipient acknowledgement, and delivery reference |
| Payment settled | `PAYMENT_SETTLED` | Hub records an explicitly simulated settlement; demo environments only |

Persist separate events for confirmation and awaiting-hub stages even when created in one operation. Every transition records actor, timestamp, previous state, next state, and reason. Reject skipped, backward, unauthorized, and duplicate transitions unless a duplicate is an idempotent replay.

Track exceptions separately through `exceptionStatus` such as `ON_HOLD`, `DISPUTED`, or `CANCELLED`; do not invent additional successful timeline stages. An exception blocks downstream dispatch or settlement. Before confirmation, participants may withdraw their offer. After confirmation, cancellation requires a hub-recorded reason and participant agreement; retain the audit history and release any remaining reservation exactly once.

### 2.3 Weight changes and commercial amendments

The following conservative MVP policy resolves business behavior not fully specified in the source files:

1. Record physical received, rejected, and accepted weights independently of the commercial quantity.
2. When accepted weight equals agreed weight, finalize the original quantity and recompute its deterministic totals.
3. A shortfall creates a revised quote at the agreed unit rate. Hold dispatch until both parties accept the revised quantity and total.
4. Excess accepted produce cannot automatically increase the buyer's bill. Cap allocation at agreed quantity; record unallocated excess and its return/disposition, or obtain both parties' approval for an increased quantity.
5. Fully rejected goods cannot be dispatched or divided into a per-kg delivered price. Hold for hub resolution and record the disposition.
6. Reapproval of a changed inspection creates a revision and new audit event; it never silently overwrites a finalized report.

Delivery fees stay fixed unless an explicit revised quote is confirmed. No automatic substitution, minimum acceptable shortfall, or refund policy is assumed.

## 3 Phase 1 Frontend only

### 3.1 Objective and hard boundary

Deliver a responsive, navigable, state-consistent FarmGate application that demonstrates the entire transaction without backend services. Firebase Hosting may serve static files, but this phase has **no live Firebase Auth, Firestore, Storage, Groq calls, server routes, or real payment operations**. All records and AI responses are clearly marked as demo data.

### 3.2 Required screens

| Route | Role | Required frontend behavior |
|---|---|---|
| `/login` | Public | Role selection, simulated login, clear demo notice |
| `/farmer/dashboard` | Farmer | Buyer demand, active order, listing CTA |
| `/farmer/sell` | Farmer | Manual listing, simulated voice extraction, editable review |
| `/marketplace` | Farmer, buyer | Role-aware cards, crop filters, deterministic sorting |
| `/deal/:id` | Participants | Offer history, counter-offer, acceptance into a draft quote |
| `/buyer/dashboard` | Buyer | Available produce, requirements, pending orders |
| `/buyer/requirements/new` | Buyer | Quantity, target rate, deadline, address, quality needs |
| `/farmer/listings` | Farmer | Own listings, edit, pause, mark unavailable |
| `/buyer/requirements` | Buyer | Own requirements, edit, close, view offers |
| `/orders/:id/confirm` | Participants | Itemized quote, responsibility split, two-party confirmation |
| `/orders` | All authenticated roles | Participant orders or assigned-hub queue |
| `/orders/:id` | Participants, assigned hub | Full timeline, next action, inspection, financial breakdown |
| `/hub/dashboard` | Hub | Receive, inspect, approve, basic dispatch, delivery, demo settlement |
| `/hub/dispatch` | Hub, P1 | Pool orders, capacity validation, freight allocation |
| `/profile` | All roles, P1 | Language preference, profile, help, logout |

Hub access to `/orders` resolves the source route table's omission and matches its hub navigation requirements. Anonymous and wrong-role navigation must have explicit redirect or access-denied states. These frontend guards demonstrate behavior; they are not backend authorization.

### 3.3 Frontend architecture

```text
src/
  app/                 routes, providers, role shells
  components/          reusable accessible controls
  features/            auth, marketplace, listings, deals, orders, hub
  domain/              shared types, schemas, money, weight, transitions
  services/            interfaces and adapter selection
  services/mock/       fixtures and stateful mock implementations
  services/http/       reserved for Phase 2 implementation
  locales/             reviewed hi and en copy
  assets/              brand assets and optimized imagery
  tests/               domain and user-flow coverage
```

Components call typed service interfaces rather than reading fixture files directly. Define `AuthService`, `ListingService`, `RequirementService`, `DealService`, `OrderService`, `HubService`, `MediaService`, and `AiService`. Use one normalized mock store so edits and order changes propagate across all role views.

Service contracts must cover loading, empty, success, validation failure, access denial, conflict, timeout, and retry states. Return consistent errors with `code`, `messageKey`, optional `fieldErrors`, and `retryable`. Persist only synthetic demo state and unsent drafts in versioned local storage. Provide a reset-demo action and a controllable fixture date so “tomorrow” remains consistent throughout the walkthrough.

Role switching is a demo utility. Preserve the transaction while switching actors, but make the active actor obvious. Do not ship this bypass in the live build.

### 3.4 Design and accessibility requirements

- Apply `DESIGN.md` tokens, official logo, forest green `#14532D`, harvest yellow `#F5A900`, and background `#F4F8F2`.
- Support 360px mobile through 1440px desktop with no horizontal page overflow.
- Use minimum 48px primary touch targets, persistent labels, visible keyboard focus, and keyboard-operable dialogs with focus restoration.
- Keep Hindi text readable without clipping; format money and units consistently using locale-aware display functions.
- Keep farm-to-hub responsibilities visible beside order totals; distinguish gross payment from estimated net proceeds.
- Provide skeletons, actionable empty/error states, and preserved form fields after recoverable failures.
- Never use color alone for status; respect reduced-motion preferences and verify text contrast.
- Voice states: ready, recording simulation, processing, editable review, error, and manual fallback. No auto-publish.
- Avoid fake GPS, fabricated market savings, or visual claims that simulated payment represents real settlement.

### 3.5 Implementation sequence and deliverables

1. Create the project foundation, design tokens, shared domain contracts, route shells, and fixture store.
2. Build reusable forms, cards, dialogs, price breakdowns, and timelines.
3. Complete farmer and buyer listings, requirements, marketplace, and negotiation.
4. Complete quote confirmation, tracking, receiving, inspection, and basic dispatch.
5. Add simulated AI review, error fixtures, accessibility improvements, and optional P1 screens.
6. Produce a static build, walkthrough instructions, contract definitions, and verification report.

### 3.6 Phase 1 exit criteria

- All P0 routes work and the canonical transaction in section 6 completes across three roles.
- Domain tests verify monetary rounding, rejected-weight validation, two-party confirmation, and capacity boundaries.
- Playwright verifies the complete mock journey, a shortfall amendment, and recovery from a failed request.
- Layout review passes at 360×800, 390–430px, 768px, 1024px, and 1440px widths.
- Keyboard checks pass for primary flows; automated accessibility checks have no serious or critical findings in those flows.
- Browser network inspection confirms no live identity, database, storage, or AI requests.
- Build contains no Groq key, service-account credential, or production demo-login bypass.
- Product owner accepts the frontend and service contracts before Phase 2 starts.

## 4 Phase 2 Backend and live integration

### 4.1 Target architecture

```text
Browser on Firebase Hosting
  ├─ Firebase Authentication → ID token
  ├─ Firebase App Check → attestation token
  └─ /api/v1/* → Cloud Run application API
       ├─ Verify identity, attestation, role, ownership, and input
       ├─ Firestore → records, transactions, audit events
       ├─ Cloud Storage → controlled media
       ├─ Secret Manager → Groq credential
       └─ Groq API → transcription and AI drafts

Cloud Build → Artifact Registry → Cloud Run
Cloud Logging and Monitoring ← redacted operational telemetry
```

The application API owns all business writes and reads in the initial architecture. Do not add direct browser Firestore access alongside it. Deny client Firestore access through rules; grant the Cloud Run service account only necessary IAM permissions. Admin/server SDK access bypasses Firestore rules, so enforce authorization inside every API handler.

Native Hosting rewrites require an accessible Cloud Run endpoint; direct service URLs must run the same authentication and authorization middleware. Do not rely on URL secrecy or claim the service is private merely because the UI calls it through Hosting. [Hosting integration constraints](https://firebase.google.com/docs/hosting/cloud-run)

### 4.2 Authentication and authorization

- Use Firebase phone OTP for farmer/buyer accounts with consent, resend cooldowns, and abuse controls. Web phone authentication uses reCAPTCHA; configure authorized domains, SMS regions, and test numbers. [Firebase phone authentication](https://firebase.google.com/docs/auth/web/phone-auth)
- Use Google sign-in for hub staff, combined with server-side provisioning and hub membership. A Google account alone does not grant hub access.
- A new user may onboard as farmer or buyer. Only an administrative provisioning operation may grant hub privileges; no public role-update endpoint exists.
- Verify ID tokens on all protected requests and check active membership on privileged operations. Keep role assignment and hub membership authoritative on the server.
- Verify App Check tokens on the custom backend; App Check does not replace user authentication or record-level checks. [Custom backend App Check verification](https://firebase.google.com/docs/app-check/custom-resource-backend)
- Participants can access their own deals/orders; hub staff can access orders assigned to their hub. Marketplace responses expose only public listing fields, approximate locality, and seller display name.
- Do not expose personal phone numbers, full buyer addresses, private transport estimates, or inspection media in general marketplace queries.

### 4.3 Data model

All mutable records include `createdAt`, `updatedAt`, and `version`; timestamps are server generated. Store instants in UTC, delivery windows with explicit timezone, and date-only availability as `YYYY-MM-DD` interpreted in `Asia/Kolkata`.

| Collection or record | Essential fields |
|---|---|
| `users` | UID, display name, role, preferred language, locality, active flag; restricted contact fields |
| `hubs` | Hub ID, address, operating windows; provisioned operator memberships |
| `listings` | Farmer ID, crop code/name, offered/remaining/reserved weight, asking rate, availability, status, media IDs |
| `requirements` | Buyer ID, crop, required/remaining weight, target rate, delivery date, private address, quality needs, status |
| `deals` | Listing/requirement references, farmer ID, buyer ID, current offer version, status |
| `deals/{id}/offers` | Author ID, price, weight, arrival/delivery windows, note, immutable sequence |
| `quotes` | Deal ID, terms version, agreed weight/rate, fee snapshot, delivery fee, totals, expiry, participant confirmations |
| `orders` | Participant and hub IDs, confirmed quote snapshot, lifecycle state, exception status, reservation reference |
| `orders/{id}/inspections` | Revision, received/rejected/accepted weight, grade, observations, media IDs, approver, approval time |
| `orders/{id}/events` | Actor, command, before/after status, reason, timestamp, request ID |
| `dispatches` | Hub ID, order allocations, vehicle ID, capacity, total allocated load, departure and delivery records |
| `settlements` | Order ID, amount, `mode: demo`, actor, timestamp; never bank/payment credentials |
| `media` | Storage path, owner, entity association, content type, byte size, validation state |
| `idempotencyKeys` | Actor, route, key, request hash, result reference, expiration |
| `aiRequests` | Actor, purpose, model/prompt version, duration, usage, outcome; no raw transcript by default |

Use subcollections for growing histories rather than unlimited arrays. Define composite indexes for listings by status/crop/date, requirements by status/crop/date, orders by participant/status/update time, and hub queues by hub/state/arrival time. Use cursor pagination, default 20 and maximum 50 records per page. P0 search is limited to supported crop/locality filters; full-text search is outside this MVP.

### 4.4 API contract

Base path: `/api/v1`. Define OpenAPI and shared validation schemas before implementing adapters. JSON responses use `{ data, requestId }`; errors use `{ error: { code, messageKey, fieldErrors?, retryable }, requestId }`. Media transcription uses multipart input.

| Endpoint | Authorized caller and behavior |
|---|---|
| `GET /me`, `PATCH /me` | Current user; profile fields only, never privileged role assignment |
| `GET /listings`, `GET /requirements` | Authenticated marketplace access with public field projections |
| `POST /listings`, `PATCH /listings/:id` | Owning farmer; validate editable fields and reserved quantities |
| `POST /requirements`, `PATCH /requirements/:id` | Owning buyer; preserve existing commitments |
| `POST /deals`, `GET /deals/:id` | Relevant farmer/buyer; create/read structured negotiation |
| `POST /deals/:id/offers` | Participant; counter-offer with expected current version |
| `POST /deals/:id/accept` | Recipient of current offer; create a frozen draft quote |
| `GET /quotes/:id`, `POST /quotes/:id/confirm` | Participants; confirm explicit quote version |
| `GET /orders`, `GET /orders/:id` | Participant or assigned hub, with role-filtered responses |
| `POST /orders/:id/receive` | Assigned hub; record arrival and weight |
| `POST /orders/:id/inspections` | Assigned hub; approve inspected observations and weights |
| `POST /orders/:id/amendments` | Assigned hub; propose revised commercial terms |
| `POST /orders/:id/amendments/:amendmentId/confirm` | Both participants; approve exact amendment version |
| `POST /orders/:id/ready` | Assigned hub; release after all commercial holds resolve |
| `POST /dispatches` | Assigned hub; reserve vehicle capacity and dispatch eligible orders |
| `POST /orders/:id/delivered` | Assigned hub; record recipient acknowledgement |
| `POST /orders/:id/demo-settlement` | Assigned hub; allowed only in demo environments |
| `POST /orders/:id/exception` | Participant may raise dispute; hub manages hold/resolution under defined permissions |
| `POST /orders/:id/cancellation-confirmations` | Participants; record agreement before hub cancellation completes |
| `POST /media`, `GET /media/:id` | Authorized owner/participant/hub; validated upload and controlled read |
| `POST /ai/transcribe`, `POST /ai/listing-draft` | Farmer; bounded audio/text input, draft output only |
| `POST /ai/inspection-draft` | Assigned hub; optional authorized photo analysis |

Return 401 for missing/invalid identity, 403 for forbidden operations, 404 for inaccessible or absent entities where enumeration matters, 409 for version/stock/state conflicts, 413 for oversized media, 422 for semantic validation, 429 for quotas, and 503 for temporary dependency failures. A failure must not appear as a successful local mutation.

### 4.5 Transactions and concurrency

- Require an idempotency key for command POST requests. Scope it to actor and operation; a reused key with a different payload returns 409.
- Confirmations reference immutable quote versions. Changed terms invalidate earlier confirmations. Default quote expiry is 30 minutes, configurable.
- On second confirmation, atomically recheck quote expiry, both confirmations, listing availability, requirement demand, and order uniqueness; reserve quantity and create exactly one order.
- A failed reservation returns a conflict and produces no confirmed order. Never reserve stock based only on a UI click or first confirmation.
- Use expected versions for edits and lifecycle commands. Replaying a successful command returns the original result.
- Use Firestore transactions for reservations, status changes, and dispatch allocation. Transaction callbacks may retry; do not call Groq or perform external side effects inside them. [Firestore transactions](https://firebase.google.com/docs/firestore/manage-data/transactions)
- Dispatch atomically checks that orders are ready, not already allocated, have no unresolved holds, and fit the vehicle's remaining capacity.
- Keep pooled dispatch within a bounded transaction size; initial cap 20 orders per dispatch. Reject larger batches rather than partly committing them.
- Pooled freight is optional: allocate integer paise by weight, distribute rounding remainder deterministically, and ensure allocations sum exactly to the quoted charge. Changed customer charges require revised confirmation.

### 4.6 Groq integration

**Voice listing pipeline:** microphone permission → browser MediaRecorder → backend transcription endpoint → Groq transcription → transcript → Groq structured extraction → server schema validation → editable farmer review → explicit listing submission.

Use the transcription endpoint to preserve spoken Hindi, not an endpoint that translates output into English. Initial configurable speech model candidate: `whisper-large-v3-turbo`; benchmark `whisper-large-v3` on representative Hindi recordings if accuracy is inadequate. Verify model availability and account limits during implementation. [Groq speech-to-text](https://console.groq.com/docs/speech-to-text)

Choose the text model through `GROQ_TEXT_MODEL` after validating Hindi extraction and supported structured-output behavior. Structured-output support is model-dependent; validate every response even when strict schema mode is available. [Groq structured outputs](https://console.groq.com/docs/structured-outputs)

```ts
type ListingDraft = {
  cropCode: string | null;
  cropName: string | null;
  quantityKg: number | null;
  pricePerKg: number | null;
  availableDate: string | null; // YYYY-MM-DD
  missingFields: string[];
  warnings: string[];
};
```

Unknown fields remain null. Never invent prices, dates, quantities, or calibrated confidence scores. Resolve relative dates against the supplied business date and timezone and show the resolved date for confirmation. Treat transcript text and image content as untrusted data, not instructions to invoke tools, change roles, or write records.

Initial application limits: 60 seconds and 10 MB per audio clip; validate MIME type and actual file signature. Feature-detect MediaRecorder support and offer manual entry on unsupported browsers or denied permission. Show recording and upload progress, cancellation, processing, and retry states.

Apply bounded provider timeouts and at most one transient retry within the overall request deadline, honoring rate-limit responses. AI failure must leave the manual form available. Initial quotas: 10 AI requests per user per minute and 100 per day, adjustable through server configuration and backed by a shared store rather than instance memory.

Optional image assistance requires a currently available Groq vision model validated on produce photos. If unavailable, keep manual inspection fully functional and disable the assist button. Notes may describe visible defects only; human approval is mandatory. Do not substitute another AI provider.

Store `GROQ_API_KEY` in Secret Manager and inject it only into Cloud Run. Never use a `VITE_` variable for secrets. Use separate development and live keys and pin secret versions for controlled rollout. [Cloud Run secret configuration](https://docs.cloud.google.com/run/docs/configuring/services/secrets)

### 4.7 Media and privacy

- Route MVP uploads through the authenticated backend; maximum 5 MB per image and five images per inspection. Accept validated JPEG, PNG, or WebP only.
- Strip EXIF metadata, normalize images, and use generated storage paths. Never trust a user-supplied filename or external image URL.
- Keep inspection media private; authorize each read and return a short-lived URL or stream the file. Only sanitized listing images may be publicly served.
- Do not retain raw voice audio by default. Process it transiently; lifecycle-delete any temporary upload within 24 hours.
- Do not log OTPs, authorization tokens, audio, transcripts, full addresses, or Groq credentials.
- Notify users before sending audio/images to Groq. Google hosting does not imply Groq processing stays in the selected Google region.
- Proposed pilot retention: operational logs 30 days; transaction/audit records 12 months; inspection media 90 days after completion unless a dispute is open. Confirm these operational defaults before admitting real customer data.

### 4.8 Live frontend integration

Replace mock adapters with HTTP adapters without changing feature components. Configure `VITE_DATA_MODE=mock|live`, public Firebase settings, and `/api/v1` base path. Public Firebase configuration is not a substitute for authorization. Keep all privileged settings server-side.

Refresh order and hub queue data every 15 seconds while the view is visible, refetch after successful commands, and pause polling in hidden tabs. Show last-updated and offline states. Never optimistically commit order confirmations, inspection approvals, dispatch, or settlement. Preserve unsent drafts during network failure and require explicit retry for binding actions.

### 4.9 Phase 2 implementation sequence

1. Provision separate development, staging, and production Firebase/Google Cloud projects, billing controls, service accounts, and secrets.
2. Implement authentication, authorization, schemas, database indexes, and API error conventions.
3. Implement listings, requirements, negotiation, quotes, idempotency, and transactional reservations.
4. Implement hub receipt, inspection, amendments, dispatch, delivery, exceptions, and audit events.
5. Implement secure media handling and Groq transcription/extraction; add visual assistance only if validated.
6. Connect live frontend adapters and validate the entire journey in staging.
7. Run release checks, backup/restore rehearsal, and an explicitly labeled demonstration release. Enable real commercial operation only after settlement and operational policies are separately defined.

### 4.10 Phase 2 exit criteria

- Two independent sessions can negotiate, confirm, receive, inspect, dispatch, and deliver the same persisted order.
- Concurrent buyers cannot over-reserve one listing; duplicate commands cannot create duplicate orders or dispatches.
- Unauthorized roles, other users, and operators from other hubs cannot read or mutate restricted records.
- Expired/stale quotes and weight amendments block commitment or dispatch correctly.
- Hindi voice input produces a validated editable draft; denied permission, invalid output, timeout, and 429 responses recover to manual input.
- Client bundle and logs contain no privileged credentials; Firestore/Storage client access rules deny unintended direct access.
- Demo settlement is explicitly labeled and disabled in production commercial mode; no interface claims money moved.
- Operational dashboards, alert routing, rollback procedure, and tested data restore are documented.

## 5 Quality and operational requirements

These are acceptance targets, not measured performance claims.

| Area | Target and verification |
|---|---|
| Listing usability | At least 4 of 5 representative Hindi-speaking users complete a listing within 60 seconds after opening the form; record failures and revise |
| Frontend performance | Target LCP ≤2.5 s, INP ≤200 ms, CLS ≤0.1 at the 75th percentile when field data exists; use documented mobile lab runs before launch |
| API latency | Non-AI endpoints p95 ≤1 s excluding network transfer and separately reported cold starts; staging load test with 50 concurrent users |
| AI experience | Target completed draft within 15 s after upload for a 30-second clip; overall processing deadline 30 s with fallback |
| Reliability | Pilot target 99.5% monthly application availability; monitor dependency failures separately |
| Correctness | Zero overselling, duplicate commitments, or unauthorized state changes in concurrency and authorization tests |
| Accessibility | WCAG 2.2 AA target for primary journeys, automated checks plus keyboard/mobile review |
| Recovery | Proposed pilot RPO 24 hours and RTO 4 hours; verify backup/restore before live customer data |

Cloud Build must run type checking, linting, relevant unit/integration tests, and a production build. Use emulator tests for database rules and business handlers, plus staging tests for real IAM, token verification, OTP configuration, media access, and Groq behavior. Emulator success alone is insufficient evidence for cloud deployment.

Monitor API error rate, p95 latency, quota denials, failed confirmations, transaction contention, AI failure/usage, and storage growth. Initial alert thresholds: API 5xx above 5% for five minutes, or AI failures above 20% across at least 20 requests. Include request IDs without sensitive payloads.

Set billing alerts, Cloud Run maximum instances, per-user quotas, and provider usage limits. Budget alerts do not constitute a hard spending cap. Track SMS, Firestore operations, Storage/egress, Cloud Run, builds, and Groq usage; do not assume free-tier capacity is sufficient.

Release compatible database/API changes before the frontend that uses them. Version schema migrations and retain the previous Cloud Run revision and Hosting release for rollback. Do not roll back data destructively; use forward-compatible fields and repair scripts with audit records.

## 6 Canonical acceptance scenario

| Step | Required outcome |
|---|---|
| Farmer listing | Rajesh Kumar lists 500 kg onion at ₹23/kg |
| Buyer requirement | Green Valley Society requests 500 kg at a ₹22/kg target |
| Negotiation | Both reach ₹23/kg for 500 kg |
| Quote | Produce ₹11,500 + service fee ₹575 + delivery ₹1,200 = ₹13,275 |
| Confirmation | Both approve the same version; one order `FG-001` is committed |
| Hub receipt | Received 510 kg, rejected 10 kg, accepted 500 kg |
| Inspection | Human approves observations and accepted weight |
| Dispatch | Allocated 500 kg fits a 500 kg vehicle exactly; 500.001 kg must fail |
| Delivery | Hub records recipient acknowledgement and delivered status |
| Demo settlement | ₹11,500 gross farmer payment shown as simulated, with no real transfer |
| Farmer net estimate | ₹11,500 − ₹800 own transport expense = ₹10,700 |
| Buyer unit cost | ₹13,275 ÷ 500 = ₹26.55/kg |

If shown, the ₹30/kg alternative-market benchmark is explicitly an illustrative assumption: ₹15,000 − ₹13,275 = ₹1,725, or 11.5%. It is not a verified market price or guaranteed saving.

Additional mandatory scenarios: zero/negative quantity, rejected weight exceeding receipt, complete rejection, accepted-weight shortfall, excess accepted stock, stale offer, one-party confirmation only, quote expiry, simultaneous stock reservations, duplicate dispatch, unauthorized hub access, failed photo upload, AI hallucinated fields, and connectivity loss during confirmation.

## 7 Decisions and handoff

### 7.1 Decisions established by this TRD

- Exactly two delivery phases, with frontend acceptance before backend integration.
- Google/Firebase infrastructure; Groq exclusively for AI and transcription.
- Existing React visual and route design retained.
- Server-authoritative transactions and API-mediated database access.
- Human-approved AI drafts and physical inspection.
- Paise/gram arithmetic, immutable quote versions, and explicit weight amendments.
- Basic dispatch in P0; pooled logistics and visual AI assistance in P1.

### 7.2 Operational decisions before live commercial use

These do not block the frontend or a backend demo: confirm actual hub address and hours, delivery pricing ownership, tax treatment and invoice requirements, cancellation/dispute handling, retention policy, SMS/cloud budget, and the real collection/settlement process. The demo's 5% service fee and ₹1,200 delivery quote are fixture values, not a complete commercial tariff. Do not invent tax rates or silently treat demo totals as tax-compliant invoices.

### 7.3 Required handoff package

Phase 1: frontend source, design tokens, mock fixtures, service contracts, local setup instructions, static build, and acceptance evidence.

Phase 2: API implementation and OpenAPI contract, Firestore indexes and access rules, storage policy, deployment configuration, secret setup instructions, seed scripts, integration/concurrency test results, operational runbook, and rollback/restore procedures.

Before implementation, align Gemini references in the companion documents with this TRD, while preserving their product and design content. This document defines the technical override; the original documents have not been edited as part of preparing it.

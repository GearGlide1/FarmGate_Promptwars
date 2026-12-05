# FarmGate — Frontend Architecture & Screen Specifications

> **Scope:** Frontend design specification only (no application code).  
> **Companion Documents:** [PRODUCT.md](file:///C:/Promptwars/PRODUCT.md) · [DESIGN.md](file:///C:/Promptwars/DESIGN.md) · [design.json](file:///C:/Promptwars/.impeccable/design.json)  
> **Visual References:** [FarmGate Logo](file:///C:/Promptwars/asset/FarmGate%20Logo) · [HomePage.png](file:///C:/Promptwars/asset/Design/HomePage.png) · [Farmer's_Dashboard.png](file:///C:/Promptwars/asset/Design/Farmer's_Dashboard.png)

---

## 1. Frontend Architecture, Routes & Navigation Matrix

### 1.1 Route Map & Access Roles

| Screen # | Screen Name | Route | Allowed Role(s) | Default Language | Impeccable Mode | Priority |
|---|---|---|---|---|---|---|
| 01 | Welcome, Login & Role Selection | `/login` | Public / Guest | Hindi (`hi`) | `Persuade` | P0 |
| 02 | Farmer Home | `/farmer/dashboard` | `farmer` | Hindi (`hi`) | `Operate` | P0 |
| 03 | Sell Produce & AI Voice Listing | `/farmer/sell` | `farmer` | Hindi (`hi`) | `Operate` | P0 |
| 04 | Marketplace | `/marketplace` | `farmer`, `buyer` | Role default (`hi` / `en`) | `Operate` | P0 |
| 05 | Requirement / Produce Details & Negotiation | `/deal/:id` | `farmer`, `buyer` | Role default | `Operate` | P0 |
| 06 | Buyer Home | `/buyer/dashboard` | `buyer` | English (`en`) | `Operate` | P0 |
| 07 | Post Buyer Requirement | `/buyer/requirements/new` | `buyer` | English (`en`) | `Operate` | P0 |
| 08a | My Produce Listings | `/farmer/listings` | `farmer` | Hindi (`hi`) | `Operate` | P0 |
| 08b | My Requirements | `/buyer/requirements` | `buyer` | English (`en`) | `Operate` | P0 |
| 09 | Order Confirmation & Transparent Pricing | `/orders/:id/confirm` | `farmer`, `buyer` | Role default | `Operate` | P0 |
| 10a | My Orders List | `/orders` | `farmer`, `buyer` | Role default | `Operate` | P0 |
| 10b | Order Detail & Tracking | `/orders/:id` | `farmer`, `buyer`, `hub` | Role default | `Operate` | P0 |
| 11 | Hub Management & Quality Inspection | `/hub/dashboard` | `hub` | English (`en`) / `hi` | `Operate` | P0 |
| 12 | Dispatch & Shared Logistics | `/hub/dispatch` | `hub` | English (`en`) / `hi` | `Operate` | P1 |
| 13 | Profile & Help | `/profile` | `farmer`, `buyer`, `hub` | Role default | `Operate` | P1 |

### 1.2 Navigation Shell Rules

- **Farmer & Buyer Shell (`<AppShell>`):**
  - **Desktop (`>= 1024px`):** Single-row `72px` white top header (`#FFFFFF`, `1px solid #DFE7DD` bottom border, max-width `1280px` inner container). Left: compact `FarmGate` logo lockup + location badge (`पटना, बिहार`). Center: 4 inline navigation links with `2px solid #14532D` bottom active indicator (`होम`, `बाज़ार`, `मेरी फसलें`, `मेरे ऑर्डर` for Farmer; `Home`, `Marketplace`, `My Requirements`, `Orders` for Buyer). Right: language switcher pill (`हिंदी / English`), Help trigger (`सहायता` / `Help`), and profile pill (`RK` / buyer initials).
  - **Mobile (`360px–767px`):** Compact `64px` top header (logo lockup, language toggle, profile/help icon) + fixed `64px` bottom tab bar housing the 4 primary destinations with icon + short label (`min-height: 48px` tap targets, `env(safe-area-inset-bottom)` padding).
  - **Prohibitions:** No stacked second nav row, no persistent global search bar in the header, no collapsible hamburger hiding primary destinations on mobile.
- **Hub Operator Shell (`<HubShell>`):**
  - Compact `64px` top bar with `FarmGate Hub · Phulwari Sharif, Patna`, role badge (`Hub Operator`), language toggle, and logout.
  - Desktop uses a compact left rail (`220px` width) or horizontal sub-tabs for `Incoming & Inspection` (`/hub/dashboard`), `Dispatch & Logistics` (`/hub/dispatch`), and `All Order Records` (`/orders`); tablet/mobile collapses the rail into top segmented tabs.

---

## 2. Reusable Component Library Specification

All components share centralized CSS variables/Tailwind tokens from [DESIGN.md](file:///C:/Promptwars/DESIGN.md) and enforce `min-height: 48px` on primary interactive targets, `:focus-visible` `2px solid #14532D` rings, and `150–200ms` transitions (disabled under `prefers-reduced-motion: reduce`).

| # | Component | Purpose & Variants | Required States |
|---|---|---|---|
| 1 | `BrandHeader` | Shared 72px/64px top bar (`public` for `/login`, `farmer`, `buyer`, `hub` variants) | Active route underline, focus-visible, mobile compact lockup |
| 2 | `ResponsiveNav` | Inline desktop links + fixed 64px mobile bottom tab bar | Active, hover, focus-visible, keyboard tab order |
| 3 | `PrimaryButton` | `#14532D` (`default`) and `#F5A900` (`harvest` hero variant with `#18221B` ink) | Default, hover, active (`scale 0.99`), loading spinner + label, disabled |
| 4 | `SecondaryButton` | `#FFFFFF` fill, `1px solid #DFE7DD`, `#18221B` text | Default, hover (`#F8FAF7`), focus, disabled |
| 5 | `TextLink` | `#14532D` underlined or icon-paired action (`सभी देखें →`) | Hover underline, focus ring |
| 6 | `CropSelector` | Visual grid of crop tiles (`प्याज`, `आलू`, `टमाटर`, `गोभी`, `अन्य`) with 4:3 produce photos + custom text input when `अन्य` selected | Selected (`#EAF5E9` + `#14532D` 2px border + check icon), unselected, error |
| 7 | `ProduceCard` | Buyer-facing listing card (photo, crop, available kg, `₹XX / किलो`, farmer location, availability date, `खरीदने का प्रस्ताव दें` / `Make Offer`) | Default, hover elevation, paused/unavailable muted state |
| 8 | `BuyerRequirementCard` | Farmer-facing demand card (photo, crop, `XXX किलो चाहिए`, buyer name, location, deadline, `₹XX / किलो`, `ऑफर दें`) | Default, hover elevation, matched highlight line |
| 9 | `CompactOrderSummary` | Right-rail active order card (`चालू ऑर्डर`) showing ID, counterparty, qty, rate, next action callout, 4-step mini progress, `ऑर्डर देखें →` | Active, empty (`"अभी कोई चालू ऑर्डर नहीं है"`), loading skeleton |
| 10 | `PriceBreakdown` | Itemized financial block strictly separating `₹/kg` from totals, showing gross vs net for farmers and itemized fees for buyers | Farmer view (editable farm-to-hub expense), Buyer view (with demo-labeled benchmark comparison) |
| 11 | `QuantityInput` | Numeric input (`48px` height) with quick-step chips (`+50`, `+100` kg) or explicit `किलो / kg` unit suffix | Valid, focus, validation error (`> 0` required) |
| 12 | `DateInput` | Native accessible date picker + quick-select pills (`आज`, `कल`, `परसों`) for low-typing farmer convenience | Selected, min-date constrained, error |
| 13 | `LanguageSelector` | Pill toggle (`हिंदी / English`) updating UI copy, labels, and localized unit formatting (`किलो` / `kg`) immediately | `hi` active, `en` active, keyboard accessible |
| 14 | `VoiceRecorder` | Interactive Hindi microphone modal/inline panel (`Ready`, `Recording`, `Processing`, `Review`, `Error`, `Manual Fallback`) | 6-state machine with live transcript preview & cancel/retry |
| 15 | `NegotiationForm` | Structured price/kg + quantity + date counter-offer builder showing instant recalculated gross value | Counter mode, accept confirmation, disabled when locked |
| 16 | `OrderProgressTimeline` | 8-stage vertical/horizontal stepper with checkmarks, timestamps, actor labels, and prominent next-action banner | Completed, current active, upcoming, rejected-weight notice |
| 17 | `QualityInspectionForm` | Hub operator form: received kg, rejected kg, auto-computed `accepted = received - rejected`, freshness, damage, grade, photo upload + Gemini draft button, inspector notes & name | Auto-calc validation (`rejected <= received`), AI drafting loading, operator confirm gate |
| 18 | `ConfirmationDialog` | Accessible `<dialog>` (`16px` radius) for irreversible commitments (final order lock, inspection approval, dispatch confirmation) | Open, Escape-to-close, focus trap, busy submit |
| 19 | `LoadingSkeleton` | Card, list row, and detail skeletons matching exact resting layout dimensions (no centered spinner pages) | Animated pulse respecting `prefers-reduced-motion` |
| 20 | `EmptyState` | Friendly plain-language guidance + 1 primary recovery CTA (never bare "No data") | Role & language localized |
| 21 | `ErrorState` | Inline or banner `#B91C1C` alert with icon, plain Hindi/English explanation, retry action, and preserved form state | Recoverable network error, voice extraction fail, validation |
| 22 | `SuccessNotification` | Top-right/bottom-center accessible `aria-live="polite"` toast (`#15803D` accent) + inline next-step banner | Auto-dismiss + manual close |
| 23 | `AccessibleModal` | Portal `<dialog>` (`16px` radius) escaping `overflow: hidden` parents | Keyboard Esc, backdrop click optional |
| 24 | `HubOperationsTable` | Responsive operational table (`>= 1024px`) collapsing cleanly into stacked action rows on `< 768px` | Sort/filter tabs, row selection checkbox (for dispatch), capacity warning |

---

## 3. Screen-by-Screen Frontend Specifications (Screens 01–13)

### Screen 01 — Welcome, Login & Role Selection (`/login`)
- **Mode & Reference:** `Persuade` — grounded in [HomePage.png](file:///C:/Promptwars/asset/Design/HomePage.png).
- **Layout & First Viewport:**
  - Minimal white `72px` header: full/compact `FarmGate` logo (`asset/FarmGate Logo`), Language Selector (`हिंदी v`), `सहायता`, and subtle `Hub Operator` link (`#14532D` text + store icon).
  - Desktop (`>= 1024px`): 2-column split (`55%` left agricultural story / `45%` right onboarding card) inside max `1280px` container. Mobile (`< 1024px`): onboarding card stacks cleanly first or directly below a compact `अपनी फसल, अपना सही दाम।` banner so the role selection + phone CTA stays within the first viewport.
- **Left Column Content:**
  - Authentic outdoor photograph of Indian farmer holding crate of fresh tomatoes, potatoes, onions, and leafy greens.
  - Display headline: `अपनी फसल। अपना सही दाम।` (with subtle Harvest Yellow underline accent on `सही दाम।`).
  - Subtitle: `सीधे खरीदारों से जुड़ें और अपनी फसल आसानी से बेचें।`
  - **Refinement over `HomePage.png`:** Render the bottom 3-step explainer (`किसान → FarmGate Hub → खरीदार`) and tagline pill (`फसल आपकी, डिलीवरी हमारी।`) on a crisp solid `#FFFFFF` / `#F8FAF7` surface with `1px solid #DFE7DD` border (no glassmorphic blur).
- **Right Column Onboarding Card (`16px` radius, `#FFFFFF`):**
  - Title: `FarmGate में आपका स्वागत है` / Subtitle: `आगे बढ़ने के लिए अपनी भूमिका चुनें।`
  - Two large (`>= 96px` height) role toggle tiles side-by-side:
    - `मैं किसान हूँ` ("अपनी फसल बेचें") — active `#EAF5E9` fill, `2px solid #14532D` border, top-right `#15803D` check badge.
    - `मैं खरीदार हूँ` ("थोक में सब्जियाँ खरीदें") — `#FFFFFF` fill, `1px solid #DFE7DD`.
  - `मोबाइल नंबर` input (`48px` height, `+91` prefix, 10-digit validation).
  - Primary CTA: `आगे बढ़ें →` (`#14532D`, full width, `48px` height).
  - Divider `या` + clearly labeled hackathon demo button: `डेमो अकाउंट से शुरू करें` (or `डेमो देखें`, opening a 1-click role preset picker: `Rajesh Kumar (Farmer)`, `Green Valley Society (Buyer)`, `Phulwari Hub Staff (Operator)`).
  - Footer text link: `मदद चाहिए? हमसे संपर्क करें` + minimal copyright/location footer (`Patna, Bihar`).
- **States:** Invalid 10-digit phone error inline; demo quick-login routes immediately to `/farmer/dashboard`, `/buyer/dashboard`, or `/hub/dashboard`.

---

### Screen 02 — Farmer Home (`/farmer/dashboard`)
- **Mode & Reference:** `Operate` — grounded in [Farmer's_Dashboard.png](file:///C:/Promptwars/asset/Design/Farmer's_Dashboard.png).
- **Layout:** `72px` header (`होम`, `बाज़ार`, `मेरी फसलें`, `मेरे ऑर्डर`). Desktop (`>= 1024px`) uses an 8/4 column workspace beneath a compact `12px`-radius hero banner; mobile stacks vertically with the hero actions at top, followed by active order alert, then buyer requirements.
- **First Viewport (Hero Action Strip):**
  - Deep Forest Green (`#14532D`) container with produce crate photograph cleanly framed on the right (solid/scrimmed edge, no neon gradient).
  - Greeting: `नमस्ते, राजेश जी`
  - Headline: `आज क्या बेचना है?`
  - Subtitle: `सीधे खरीदारों से जुड़ें और अपनी फसल सही दाम पर बेचें।`
  - Two unmistakable `48px–52px` CTAs side-by-side (stacking full-width on `< 430px`):
    - Harvest Yellow (`#F5A900`, `#18221B` ink): `+ फसल बेचें` → navigates to `/farmer/sell`.
    - Crisp White (`#FFFFFF`, `#18221B` ink): `बोलकर बेचें` (microphone icon) → opens `/farmer/sell?mode=voice`.
- **Main Left Section — Buyer Requirements (`अभी खरीदारों को चाहिए` / `खरीदारों की मांग`):**
  - Header row + `सभी देखें →` link to `/marketplace`.
  - Horizontal scrollable crop filter chips (`सभी`, `प्याज`, `आलू`, `टमाटर`, `गोभी`) with `28px` produce thumbnails and `48px` touch height.
  - 3–4 buyer requirement cards (`2` columns on tablet, `4` or `3` columns on desktop, `1` column or compact card on `360px` mobile):
    - Card fields: produce photo, crop name (`प्याज`), `500 किलो चाहिए`, `₹22 / किलो` (`#14532D`, `22px` bold), buyer (`Green Valley Society`), location (`पटना`), deadline (`3 दिनों में`).
    - **Refinement over `Farmer's_Dashboard.png`:** Standardize the card primary button label to **`ऑफर दें →`** (matching Screen 02 & Screen 04 specs) routing to `/deal/:id`.
- **Right Sidebar (Operational Panels):**
  1. `चालू ऑर्डर` (Active Order): Shows `FG-001` (or active farmer order) with Buyer (`Green Valley Society`), Crop (`प्याज`), Qty (`500 किलो`), Rate (`₹23 / किलो`), `#FEF3C7` amber reminder strip (`कल सुबह 10 बजे तक FarmGate Hub तक पहुँचाएँ`), 4-step milestone bar, `ऑर्डर देखें →`, and explicit note: *"आपको अपनी फसल खुद Hub तक ले जानी है।"*
  2. `नज़दीकी FarmGate Hub`: Compact location card (`फुलवारी शरीफ, पटना · 4.2 किमी`) + `Hub देखें →` modal/details.
- **States:** Empty requirements (`"अभी आपकी फसल के लिए कोई मांग नहीं है।"` + `"अपनी फसल लिस्ट करें"`), empty active orders (`"अभी कोई चालू ऑर्डर नहीं है।"`), loading skeletons.

---

### Screen 03 — Sell Produce & AI Voice Listing (`/farmer/sell`)
- **Mode:** `Operate` (30–60 second target completion).
- **Layout:** Single focused centered column (`max-width: 720px`) on `#F4F8F2` canvas with one `#FFFFFF` card (`12px` radius).
- **Top Section — Voice Entry Banner:**
  - Heading: `अपनी फसल बेचें`
  - Prominent `#EAF5E9` / `1px solid #14532D` voice card: `बोलकर जानकारी भरें` with microphone button (`56px` height) and example prompt: *"जैसे बोलें: मेरे पास 500 किलो प्याज है। 23 रुपये किलो में बेचना है। कल से उपलब्ध है।"*
  - Displays live recording waveform/indicator, `"आपकी जानकारी समझ रहे हैं..."` processing state, and extracted fields banner (*"कृपया नीचे भरी गई जानकारी जांचें और सही होने पर आगे बढ़ें"* — **never auto-publishes**).
- **Manual Form (4 Essential Fields Only):**
  1. `फसल चुनें` (`CropSelector`): visual thumbnails for `प्याज`, `आलू`, `टमाटर`, `गोभी`, `अन्य`. Choosing `अन्य` reveals a single `फसल का नाम लिखें` text input.
  2. `उपलब्ध मात्रा (किलो में)` (`QuantityInput`): numeric input + quick chips (`100`, `250`, `500` किलो).
  3. `आपका भाव (₹ प्रति किलो)` (`PriceInput`): numeric input with `₹` prefix and `/ किलो` suffix.
  4. `कब से उपलब्ध है?` (`DateInput`): quick pills (`आज`, `कल`, `परसों`) + date picker.
  - Optional: `फसल की फोटो जोड़ें (वैकल्पिक)` simple file/camera button.
- **Live Gross Calculation Box:**
  - Soft green `#EAF5E9` summary row: `500 किलो × ₹23 = ₹11,500` (labeled `अनुमानित कुल मूल्य`).
  - Explicit clarification line: *"नोट: इस राशि में खेत से FarmGate Hub तक लाने का किराया शामिल नहीं है।"*
- **Primary Action:** `फसल लिस्ट करें` (`#14532D`, full-width `48px`).
- **Success State:** Clear confirmation screen with listing summary, `बाज़ार में मांग देखें` (`/marketplace`), and `मेरी फसलें देखें` (`/farmer/listings`).
- **Error Fallback:** `"आपकी आवाज़ ठीक से समझ नहीं आई। दोबारा बोलें या जानकारी खुद भरें।"` — preserves any already-entered fields.

---

### Screen 04 — Marketplace (`/marketplace`)
- **Mode:** `Operate`
- **Role-Aware Default Views:**
  - Farmer sees **`खरीदारों की मांग`** (Buyer Requirements) by default, with an optional secondary tab/toggle `अन्य फसलें` if needed, or strictly focused on buyer demand.
  - Buyer sees **`उपलब्ध फसलें`** (Available Farmer Produce) by default, plus a secondary tab `Active Requirements`.
- **Controls Row (Inside Page, Not Global Header):**
  - Crop category chips with thumbnails (`सभी`, `प्याज`, `आलू`, `टमाटर`, `गोभी`, `अन्य`).
  - Compact optional search input (`फसल या जगह खोजें...`) + single sort dropdown (`नया पहले`, `भाव अधिक से कम`, `मात्रा`).
- **Card Grid:** `1` col (`360px`), `2` cols (`768px`), `3–4` cols (`1280px`).
  - Farmer card prioritizes: crop photo, crop name, `500 किलो चाहिए`, `₹22 / किलो`, buyer name & Patna locality, deadline (`3 दिनों में`), optional plain-language match note (`"यह खरीदार आपकी प्याज खरीदना चाहता है।"`), CTA: **`ऑफर दें`**.
  - Buyer card prioritizes: crop photo, crop name, `500 किलो उपलब्ध`, `₹23 / किलो`, farmer name & district (`Rajesh Kumar · Patna`), availability (`कल से उपलब्ध`), CTA: **`खरीदने का प्रस्ताव दें`** / **`Make Offer`**.
- **Anti-Patterns Enforced:** Zero cart buttons, zero discount tags, zero star ratings, zero fake urgency timers.

---

### Screen 05 — Requirement / Produce Details & Negotiation (`/deal/:id`)
- **Mode:** `Operate`
- **Layout:** Desktop 2-column (`7/5` split: Produce & Terms on left, Structured Negotiation Box on right); mobile vertical stack with sticky bottom action summary.
- **Left Column (Transaction Context):**
  - Produce photo (`16:10`), crop name, counterparty (`Rajesh Kumar` / `Green Valley Society`), available/required quantity (`500 किलो`), availability/required delivery date, expected hub arrival window, quality expectations (`ग्रेड A, सूखे व साफ़ प्याज`), and optional contact/call link (`Call` button only if permitted).
- **Right Column (Structured Negotiation Panel):**
  - Clear turn-by-turn price summary (no messy chat required):
    - `Buyer offered:` `₹22 / किलो`
    - `Farmer counter-offer:` `₹24 / किलो`
    - `Proposed / Agreed rate:` `₹23 / किलो`
    - `Quantity:` `500 किलो`
    - `Total produce value:` **`₹11,500`** (explicitly separate from per-kg rate).
  - Context-dependent actions (`48px` height):
    - Primary: **`ऑफर स्वीकार करें`** / **`Accept Offer`** (routes to `/orders/:id/confirm`).
    - Secondary: **`नया भाव दें`** / **`Counter Offer`** (opens inline price/qty/date adjuster + **`ऑफर भेजें`**).
  - Optional collapsible `बातचीत का इतिहास` (short structured log of offers + optional 1-line note).
- **Constraint:** No ambiguous order states—accepting locks proposed terms for Screen 09 confirmation; order is not confirmed until Screen 09 completes.

---

### Screen 06 — Buyer Home (`/buyer/dashboard`)
- **Mode:** `Operate`
- **Default Language:** English (`en`) with prominent header `हिंदी / English` switch.
- **First Viewport:**
  - Clean greeting + concise header strip: **`Fresh produce. Direct from farmers.`**
  - Two clear `48px` actions: Primary **`Post Requirement`** (`/buyer/requirements/new`) + Secondary **`Explore Produce`** (`/marketplace`).
  - No multi-KPI analytics cards or charts.
- **Main Content (8/4 Desktop Split):**
  - **Left:** `Available Produce` grid (example demo listings: `Onion — 500 kg — ₹23/kg`, `Potato — 200 kg — ₹19/kg`, `Tomato — 150 kg — ₹24/kg`), each with `Make Offer` CTA → `/deal/:id`.
  - **Right:** Two compact operational cards:
    1. `Active Requirements & Offers`: e.g., `Onion · 500 kg · Target ₹22/kg · 1 farmer offer received` → `View Offers`.
    2. `Pending Order`: `FG-001 · 500 kg Onion · ₹13,275 total · Awaiting hub arrival` → `Track Order`.

---

### Screen 07 — Post Buyer Requirement (`/buyer/requirements/new`)
- **Mode:** `Operate`
- **Layout:** Single centered form card (`max-width: 680px`).
- **Fields (Essential Only):**
  1. `Produce Name` (visual selector + custom name).
  2. `Required Quantity (kg)` (`48px` numeric input).
  3. `Target Price per kg (₹/kg)`.
  4. `Required Delivery Date`.
  5. `Delivery Location` (auto-prefilled from buyer profile, e.g., `Green Valley Society, Boring Road, Patna`).
  6. `Quality Expectations (Optional)` (short text/chips e.g., `Medium-large, dry, sorted`).
- **Live Estimate Panel:**
  - `Estimated target produce budget:` `500 kg × ₹22 = ₹11,000`
  - Clear notice: *"Delivery from FarmGate Hub and platform fulfilment service charges are quoted separately upon order confirmation."*
- **Primary Action:** **`Post Requirement`**.
- **Post-Submit State:** Confirmation banner + immediate list of matching farmer listings (e.g., *"1 matching farmer listing found: Rajesh Kumar — 500 kg Onion @ ₹23/kg"*) with `Make Offer` CTA.

---

### Screen 08 — My Produce (`/farmer/listings`) & My Requirements (`/buyer/requirements`)
- **Mode:** `Operate`
- **Layout:** Clean filter tabs (`सभी / Active`, `Paused / Closed`) + compact horizontal rows on desktop (`12px` radius white list items) collapsing to stacked cards on mobile.
- **Farmer Listing Row (`/farmer/listings`):**
  - Produce thumbnail, crop name (`प्याज`), quantity (`500 किलो`), asking rate (`₹23 / किलो`), availability (`कल से`), plain text status (`Active` / `Paused` / `Sold`), and offer count (`1 नया ऑफर`).
  - Actions: `ऑफर देखें` (`/deal/:id`), `बदलें` (Edit), `रोकें` (Pause), `उपलब्ध नहीं` (Mark Unavailable).
- **Buyer Requirement Row (`/buyer/requirements`):**
  - Crop name (`Onion`), required qty (`500 kg`), target rate (`₹22/kg`), delivery date, received offers (`1 Offer`), plain text status (`Open` / `Negotiating` / `Closed`).
  - Actions: `View Offers` (`/deal/:id`), `Edit`, `Close Requirement`.
- **Empty States:**
  - Farmer: `"आपने अभी कोई फसल नहीं जोड़ी है।"` + CTA `"पहली फसल जोड़ें"`.
  - Buyer: `"You have not posted any bulk requirements yet."` + CTA `"Post Requirement"`.

---

### Screen 09 — Order Confirmation & Transparent Pricing (`/orders/:id/confirm`)
- **Mode:** `Operate` (Trust-critical financial screen).
- **Layout:** Centered `max-width: 960px` 2-column breakdown (Terms & Logistics Responsibilities on left; Role-Specific Financial Breakdown + Confirmation Action on right).
- **Negotiated Terms & Responsibilities (Both Roles):**
  - Produce & Quantity: `Onion — 500 kg`, Negotiated hub-delivered rate: `₹23 / kg`.
  - Hub Arrival Schedule: `Tomorrow, 10:00 AM at FarmGate Hub (Phulwari Sharif, Patna)`.
  - Buyer Delivery Window: `Tomorrow, 4:00 PM – 6:00 PM`.
  - Quality Acceptance Condition: Final settlement is based on **accepted weight** after physical hub inspection.
  - Explicit Transport Responsibility Split:
    - *"Farmer arranges and bears transport from farm to FarmGate Hub."*
    - *"FarmGate arranges transport from FarmGate Hub to the buyer."*
- **Buyer Pricing Breakdown (Deterministic):**
  - Produce Value (`500 kg × ₹23`): `₹11,500`
  - Hub-to-Buyer Delivery Fee: `₹1,200`
  - FarmGate Fulfilment Service Fee (`5%`): `₹575`
  - **Final Buyer Payable:** **`₹13,275`** (`Effective delivered price: ₹26.55 / kg`)
  - Demo Benchmark Box (explicitly labeled): `Estimated alternative market price (demo assumption): ₹30.00 / kg` → `Illustrative savings: ₹1,725 (11.5%)`.
- **Farmer Proceeds Breakdown (Deterministic):**
  - Gross Produce Payment (`500 किलो × ₹23`): **`₹11,500`**
  - Editable `खेत से Hub तक आपका अनुमानित खर्च` (Farmer Transport Estimate): default `₹800` (editable input).
  - **अनुमानित शुद्ध आय (Estimated Net Proceeds):** **`₹10,700`**
  - Clearly distinguishes gross produce payment (`₹11,500`) from estimated net proceeds (`₹10,700`).
- **Dual-Party Confirmation Gate:**
  - Displays acceptance status of both parties (`Farmer: Confirmed / Pending`, `Buyer: Confirmed / Pending`) and simulated payment arrangement notice (`Demo / Simulated Settlement — No real money charged`).
  - Primary Action: **`ऑर्डर पक्का करें`** / **`Confirm Order`** (`48px`, opens `ConfirmationDialog` before locking order to Stage 1).

---

### Screen 10 — My Orders (`/orders`) & Order Tracking (`/orders/:id`)
- **Mode:** `Operate`
- **Orders List (`/orders`):** Filter tabs (`Active`, `Completed`), each row showing Order ID (`FG-001`), Crop & Qty (`Onion · 500 kg`), Agreed Rate (`₹23/kg`), Counterparty, Current Stage text, and Next Action prompt.
- **Order Detail (`/orders/:id`):**
  - **Prominent Role-Specific Next Action Banner:**
    - Farmer (Stage 2): `"अपनी फसल कल सुबह 10 बजे FarmGate Hub (फुलवारी शरीफ) तक पहुँचाएँ।"`
    - Buyer (Stage 4–6): `"Quality check completed (500 kg accepted). Dispatch scheduled for today 4:00 PM."`
  - **8-Stage Progress Timeline:**
    1. `Order confirmed` (`ऑर्डर पक्का हुआ`)
    2. `Awaiting arrival at hub` (`हब पर आने की प्रतीक्षा`)
    3. `Received at hub` (`हब पर प्राप्त हुआ`)
    4. `Quality check completed` (`गुणवत्ता जाँच पूरी`)
    5. `Ready for dispatch` (`डिस्पैच के लिए तैयार`)
    6. `Out for delivery` (`डिलीवरी के लिए निकला`)
    7. `Delivered` (`डिलीवर हुआ`)
    8. `Payment settled` (`भुगतान पूरा (Demo)`)
  - **Digital Hub Inspection Summary (visible from Stage 4+):**
    - Received `510 kg` · Rejected `10 kg` · Accepted **`500 kg`**, freshness/damage notes, inspector name, and inspection photos.
  - **Strict Constraint:** No fake GPS live-tracking maps or simulated moving vehicle dots.

---

### Screen 11 — Hub Management & Quality Inspection (`/hub/dashboard`)
- **Mode:** `Operate` (Compact operational layout).
- **Layout:** Segmented operational queue tabs + responsive operational table:
  1. `Expected Today` (e.g., `FG-001 · Rajesh Kumar · Onion · Expected 500 kg · 10:00 AM · Awaiting arrival` → **`Receive Produce`**)
  2. `Awaiting Inspection`
  3. `Ready for Dispatch` (links to `/hub/dispatch`)
  4. `Recently Completed`
- **Receive & Quality Inspection Drawer/Page (`Receive Produce` Action):**
  - `Actual Received Weight (kg)` (numeric input, e.g., `510`)
  - `Rejected Weight (kg)` (numeric input, e.g., `10`)
  - `Accepted Weight (kg)` (read-only auto-computed: `received - rejected = 500`, highlighted `#15803D`)
  - `Visible Freshness` (`Fresh` / `Moderate` / `Fair`) & `Visible Damage` (`None` / `Minor bruising` / `Sprouting/Moisture`)
  - `Size / Grade` (`Grade A` / `Grade B` / `Mixed`)
  - `Inspection Photos (Optional)` + **`Draft Observations with Gemini`** button
    - Explicit mandatory disclaimer beside AI assist: *"AI assists with visible defect notes only. Photos cannot verify pesticide residues, chemical contamination, or complete food safety."*
  - `Inspector Notes` (editable textarea) & `Inspector Name` (required text input)
  - Primary CTA: **`Approve Inspection & Update Order`** (human approval required; updates linked order to Stage 4/5 and adjusts payable weight if applicable).

---

### Screen 12 — Dispatch & Shared Logistics (`/hub/dispatch`)
- **Mode:** `Operate`
- **Layout:** Left 7 cols = Ready-to-Dispatch Orders table with selection checkboxes; Right 5 cols = Vehicle Allocator & Load Calculator.
- **Ready Orders Table:** Order ID (`FG-001`, `FG-003`, `FG-004`), Buyer & Patna Locality, Accepted Weight (`kg`), Delivery Window, Dispatch Status.
- **Vehicle Options (Sample Quotations Clearly Labeled):**
  - `Electric Loader` — `300 kg` capacity
  - `Three-Wheeler` — `500 kg` capacity
  - `Small Goods Vehicle` — `750 kg` capacity
- **Deterministic Load & Capacity Logic:**
  - Live sum of selected orders (e.g., `Society A 250 kg + Hostel B 200 kg + Society C 300 kg = 750 kg`).
  - Red `#B91C1C` capacity warning banner + disabled confirm button if `selectedWeight > vehicleCapacity`.
  - Illustrative pooled freight allocation: `Sample quotation: ₹1,200` → `Effective freight: ₹1.60/kg` → itemized per-order allocation shown transparently.
  - Route/grouping suggestion labeled explicitly: **`Simulated Route & Consolidation Estimate`**.
- **Primary Action:** **`Confirm Dispatch`** (advances selected orders to Stage 6 `Out for delivery`).

---

### Screen 13 — Profile & Help (`/profile`)
- **Mode:** `Operate`
- **Layout:** Single centered column (`max-width: 600px`).
- **Fields:**
  - Read-only / lightly editable: `Name`, `Mobile Number (+91)`, `Location (Patna, Bihar)`, `Account Role` (`Farmer` / `Buyer` / `Hub Operator`).
  - `Preferred Language` toggle (`हिंदी` / `English`).
  - `Help & Support` section (clear Patna Hub address, helpline demo contact, simple FAQ on farm-to-hub transport and payment settlement).
  - `Logout` button (`48px`, returns to `/login`).
- **Constraints:** No Aadhaar/PAN/bank-kyc fields or non-existent feature toggles.

---

## 4. AI Workflows & Deterministic Rules Engine

### 4.1 Hindi Voice-to-Listing State Machine (`Screen 03`)
1. `idle`: Ready (`बोलकर जानकारी भरें`), example Hindi sentence visible.
2. `recording`: Active Web Speech / audio capture with visible stop button (`रोकें`).
3. `processing`: Non-blocking banner `"आपकी जानकारी समझ रहे हैं..."` + skeleton pulse on the 4 form fields.
4. `review`: Gemini returns structured JSON `{ crop, quantityKg, pricePerKg, availableDate, confidence }`; populates editable form fields with subtle `"AI से भरा गया — कृपया जांचें"` indicator.
5. `error`: `"आपकी आवाज़ ठीक से समझ नहीं आई। दोबारा बोलें या जानकारी खुद भरें।"` — manual form remains immediately usable.
6. `confirmed`: Only farmer clicking `फसल लिस्ट करें` persists the listing.

### 4.2 Deterministic Financial & Logistics Formulas (No LLM Arithmetic)
- `produceValue = acceptedOrAgreedQuantityKg * agreedPricePerKg`
- `serviceFee = Math.round(produceValue * 0.05)` (5% transparent fulfilment fee; `₹11,500 * 0.05 = ₹575`)
- `buyerTotal = produceValue + deliveryCharge + serviceFee` (`₹11,500 + ₹1,200 + ₹575 = ₹13,275`)
- `effectiveDeliveredPricePerKg = +(buyerTotal / quantityKg).toFixed(2)` (`₹26.55 / kg`)
- `farmerEstimatedNet = produceValue - farmerTransportExpense` (`₹11,500 - ₹800 = ₹10,700`)
- `acceptedWeightKg = Math.max(0, receivedWeightKg - rejectedWeightKg)` (`510 - 10 = 500 kg`)
- `isOverCapacity = totalSelectedDispatchWeightKg > selectedVehicle.capacityKg`

---

## 5. End-to-End Demo Scenario Data Contract (Rajesh Kumar ↔ Green Valley Society)

All screens must remain state-synchronized around this canonical walkthrough:

| Step | Actor & Screen | Exact State & Figures |
|---|---|---|
| 1 | Rajesh Kumar (`/farmer/sell`) | Lists **Onion**, `500 kg`, asking `₹23 / kg`, available tomorrow (`₹11,500` gross). |
| 2 | Green Valley Society (`/buyer/requirements/new`) | Posts requirement: **Onion**, `500 kg`, target `₹22 / kg`, Patna (`₹11,000` target budget). |
| 3 | Negotiation (`/deal/deal-fg-001`) | Buyer offers `₹22/kg` → Rajesh counters/agrees at **`₹23 / kg`** for `500 kg`. |
| 4 | Order Quote (`/orders/FG-001/confirm`) | Produce `₹11,500` + Delivery `₹1,200` + Service Fee `₹575` = Buyer Total **`₹13,275`** (`₹26.55/kg`; demo benchmark `₹30/kg` → `₹1,725 / 11.5%` savings). |
| 5 | Confirmation (`/orders/FG-001/confirm`) | Both parties confirm → Order `FG-001` enters Stage 1 (`Order confirmed`) → Stage 2 (`Awaiting arrival at hub`). |
| 6 | Farmer Delivery (`/orders/FG-001`) | Rajesh sees: `"अपनी फसल कल सुबह 10 बजे FarmGate Hub तक पहुँचाएँ।"` |
| 7–8 | Hub Operator (`/hub/dashboard`) | Receives `510 kg`, rejects `10 kg`, auto-computes **`500 kg` accepted**, approves digital quality inspection report → Stage 4/5. |
| 9 | Hub Dispatch (`/hub/dispatch`) | Assigns vehicle (e.g., `Three-Wheeler 500 kg` or pooled `Small Goods Vehicle 750 kg`) and confirms dispatch → Stage 6 (`Out for delivery`). |
| 10–11 | Delivery & Settlement (`/orders/FG-001`) | Marked `Delivered` → `Payment settled (Simulated Demo)`. |
| 12 | Farmer Net View (`/orders/FG-001/confirm` or `/orders/FG-001`) | Rajesh enters `₹800` farm-to-hub transport expense → sees **`₹10,700` estimated net proceeds**. |

---

## 6. Responsive & Verification Matrix (For Implementation Phase)

When frontend code is implemented later, verify against these exact viewports:
- **`360px × 800px` (Budget Android Chrome):** Zero horizontal overflow; `48px+` buttons and chips; bottom nav visible; crop cards stack cleanly; long Devanagari labels wrap gracefully without clipping.
- **`390px–430px` (Standard Mobile):** Voice modal and confirmation dialogs fit inside viewport without obscured submit buttons.
- **`768px` (Tablet):** 2-column marketplace grid; Hub table readable without broken cells.
- **`1024px–1280px` & `1440px` (Desktop):** Max `1280px` centered workspace; `72px` single-row header; 8/4 farmer and buyer dashboard splits; Hub tables and inspection forms fit cleanly without wasted whitespace.

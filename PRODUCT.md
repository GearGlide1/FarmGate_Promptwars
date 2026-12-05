# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Stack

Frontend-first phase: product truth, design system, and complete frontend specifications precede application code. Target frontend stack specified in the product brief: React, TypeScript, Vite, Tailwind CSS, React Router, and Lucide Icons, with a clean service abstraction for Gemini API (voice-to-listing extraction, inspection assistance) and Firebase (Auth, Firestore, Storage, Hosting). Backend/server-side API routes and live database integration are deferred until after frontend design approval.

## Users

- **Primary user — Small farmer (e.g., Rajesh Kumar, rural Patna district, Bihar):** Uses a basic Android smartphone via Chrome, primarily understands Hindi, has limited experience with digital marketplaces, prefers speaking over typing, and needs clear answers on quantity, price per kg, hub drop-off responsibilities, and expected net payment without lengthy forms or analytics clutter.
- **Secondary user — Institutional bulk buyer (residential society coordinators, restaurant owners, hostel mess managers, vegetable retailers):** Purchases produce in bulk (100–500+ kg), compares total delivered costs, posts requirements, negotiates directly, and requires predictable delivery and physical quality verification.
- **Third user — Hub operator (FarmGate collection & fulfilment centre staff):** Receives incoming farmer batches, records actual vs. rejected weight, performs physical quality inspection, approves digital inspection reports, consolidates compatible orders, and assigns delivery vehicles.

## Product Purpose

FarmGate is an AI-powered agricultural marketplace and managed fulfilment web platform connecting small farmers directly with bulk institutional buyers in Patna, Bihar, India. Farmers list available produce (including by speaking in Hindi), discover buyer demand, negotiate prices directly, and deliver confirmed orders to a central FarmGate collection hub; FarmGate handles physical weighing, quality inspection, sorting, order consolidation, and hub-to-buyer transport for a transparent fulfilment service fee and quoted delivery charge. Success means a farmer can list produce in 30–60 seconds and immediately understand what to sell, at what price, and where/when to deliver to the hub.

## Positioning

Unlike traditional mandi intermediaries, grocery delivery apps, agricultural advisory portals, or passive mandi-price boards, FarmGate combines direct farmer-to-bulk-buyer negotiation with a physical central collection hub that performs verified weighing, physical quality grading, and pooled hub-to-buyer logistics under transparent, itemized pricing.

## Operating Context

- Accessed via mobile Chrome on budget Android phones and desktop browsers at `1440px` (operators and buyers).
- **Physical fulfilment split (binding domain truth):** Farmers arrange and pay for farm-to-hub delivery to the FarmGate Hub (e.g., Phulwari Sharif, Patna); FarmGate inspects/weighs at the hub and arranges hub-to-buyer delivery.
- **Two-party confirmation & inspection lifecycle:** 8 explicit order stages (`Order confirmed` → `Awaiting arrival at hub` → `Received at hub` → `Quality check completed` → `Ready for dispatch` → `Out for delivery` → `Delivered` → `Payment settled`).
- **Scope:** Hackathon MVP designed for commercial viability, anchored by one end-to-end demonstration transaction (Rajesh Kumar 500 kg Onion @ ₹23/kg ↔ Green Valley Society ↔ FarmGate Hub).

## Capabilities and Constraints

- **P0 Core MVP:** Role selection & demo login (`/login`), Farmer Home (`/farmer/dashboard`), manual + Gemini-assisted Hindi produce listing (`/farmer/sell`), role-aware Marketplace (`/marketplace`), structured Negotiation (`/deal/:id`), Buyer Home (`/buyer/dashboard`), Post Requirement (`/buyer/requirements/new`), My Produce / My Requirements (`/farmer/listings`, `/buyer/requirements`), Order Confirmation & Transparent Pricing (`/orders/:id/confirm`), Order Tracking (`/orders`, `/orders/:id`), and Hub Receiving & Quality Inspection (`/hub/dashboard`).
- **P1 Scope (if time permits):** Live microphone recording, pooled delivery consolidation & vehicle capacity matching (`/hub/dispatch`), live Hindi/English switching, editable farmer net earnings calculator, Gemini visual defect drafting, and Profile/Help (`/profile`).
- **Explicit non-goals (P2 / out of scope):** Live payment gateways, real-time GPS vehicle tracking, weather widgets, crop disease tools, mandi news feeds, retail grocery carts, discount countdowns, or unverified market price claims.
- **Human-in-the-loop AI & deterministic math:** Gemini never auto-publishes listings and never certifies pesticide/chemical food safety; all financial arithmetic, weight acceptance (`accepted = received - rejected`), and vehicle capacity checks must be deterministic.
- **Demo labeling:** Illustrative benchmark market prices, simulated settlements, simulated route estimates, and sample records must be explicitly labeled as demonstration/estimated data.

## Brand Commitments

- **Product name & tagline:** FarmGate — `अपनी फसल, अपना सही दाम।`
- **Official logo:** `asset/FarmGate Logo` (farmer with produce crate → open farm gate with rising sun & green fields → buyer with produce cart; two-tone wordmark combining forest green `#14532D` and harvest yellow `#F5A900`). Preserve proportions and colors; use a compact lockup in tight navigation headers.
- **Pinned colour palette:** Forest Green `#14532D`, Harvest Yellow `#F5A900` (always paired with dark `#18221B` text, never yellow text on white), Soft Green `#EAF5E9`, Page Background `#F4F8F2`, Surface `#FFFFFF`, Primary Text `#18221B`, Secondary Text `#66736A`, Border `#DFE7DD`, Semantic Success `#15803D`, Warning `#B45309`, Error `#B91C1C`.
- **Pinned typography:** `Plus Jakarta Sans` (English) and `Noto Sans Devanagari` (Hindi).
- **Personality & visual inspiration:** Consumer-tech clarity inspired by Zepto's hierarchy, clean produce photography, prominent pricing, and fast transactional CTAs—without retail gimmicks, purple branding, or SaaS dashboard bloat.

## Evidence on Hand

- Official brand logo: `asset/FarmGate Logo` (PNG).
- Established screen references: `asset/Design/HomePage.png` (`/login`) and `asset/Design/Farmer's_Dashboard.png` (`/farmer/dashboard`).
- End-to-end demonstration transaction dataset defined in the master brief (Rajesh Kumar 500 kg Onion @ ₹23/kg, Green Valley Society initial offer ₹22/kg, agreed ₹23/kg, produce value ₹11,500, delivery fee ₹1,200, service fee ₹575, buyer total ₹13,275, hub 510 kg received / 10 kg rejected / 500 kg accepted, farmer ₹800 farm-to-hub expense → ₹10,700 estimated net).
- Real produce photography and hub imagery will need to be sourced/verified during asset preparation (only demo screenshots and logo exist in `asset/` so far).

## Product Principles

1. **Minimum information, maximum clarity, fastest possible action:** A farmer must understand any primary screen within five seconds and complete a listing in 30–60 seconds.
2. **Respectful simplicity:** Plain, natural Hindi and clear numbers (`₹23 / किलो`, `500 किलो`, `₹11,500`) without childish visuals or intimidating jargon.
3. **Radical cost and responsibility transparency:** Always separate price/kg from total value, gross payment from net farmer proceeds, and farm-to-hub responsibility from FarmGate hub-to-buyer delivery.
4. **AI assists, humans confirm:** Gemini accelerates Hindi voice input and photo defect notes, while farmers and hub operators always review and explicitly approve final records.
5. **One shared transactional system:** Farmer, Buyer, and Hub Operator interfaces share unified order states, pricing math, and design tokens.

## Accessibility & Inclusion

- Hindi-first farmer experience with seamless English toggle; English default option for institutional buyers with visible Hindi switch.
- Minimum `48px` touch targets on all primary controls and role/category selectors; readable body (`16px`) and generous Devanagari line height.
- Never convey critical status, acceptance, or errors solely through color; pair icons/badges with clear text labels.
- Keyboard navigable, visible focus states, persistent form labels, preserved form state on recoverable errors, and `prefers-reduced-motion` support.

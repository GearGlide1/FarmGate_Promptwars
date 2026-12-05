---
name: FarmGate
description: "अपनी फसल, अपना सही दाम। — AI-powered agricultural marketplace and managed fulfilment platform."
colors:
  forest-green: "#14532D"
  forest-green-hover: "#0F3F22"
  harvest-yellow: "#F5A900"
  harvest-yellow-hover: "#DFA000"
  soft-green: "#EAF5E9"
  canvas-bg: "#F4F8F2"
  surface-white: "#FFFFFF"
  surface-subtle: "#F8FAF7"
  ink-primary: "#18221B"
  ink-secondary: "#66736A"
  border-subtle: "#DFE7DD"
  semantic-success: "#15803D"
  semantic-warning: "#B45309"
  semantic-error: "#B91C1C"
  warning-tint: "#FEF3C7"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "2.25rem"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.015em"
  headline:
    fontFamily: "Plus Jakarta Sans, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.3
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Plus Jakarta Sans, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "1.125rem"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "0em"
  body:
    fontFamily: "Plus Jakarta Sans, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.55
    letterSpacing: "0em"
  label:
    fontFamily: "Plus Jakarta Sans, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 600
    lineHeight: 1.4
    letterSpacing: "0em"
  price:
    fontFamily: "Plus Jakarta Sans, Noto Sans Devanagari, system-ui, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
rounded:
  sm: "8px"
  md: "10px"
  lg: "12px"
  xl: "16px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  2xl: "32px"
  3xl: "48px"
  4xl: "64px"
components:
  button-primary:
    backgroundColor: "{colors.forest-green}"
    textColor: "{colors.surface-white}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "12px 20px"
    height: "48px"
  button-primary-hover:
    backgroundColor: "{colors.forest-green-hover}"
    textColor: "{colors.surface-white}"
  button-harvest:
    backgroundColor: "{colors.harvest-yellow}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.md}"
    padding: "12px 24px"
    height: "48px"
  button-harvest-hover:
    backgroundColor: "{colors.harvest-yellow-hover}"
    textColor: "{colors.ink-primary}"
  button-secondary:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.sm}"
    padding: "12px 20px"
    height: "48px"
  card-marketplace:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    rounded: "{rounded.lg}"
    padding: "16px"
  input-field:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.body}"
    rounded: "{rounded.sm}"
    padding: "12px 14px"
    height: "48px"
  chip-category:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    typography: "{typography.label}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
    height: "48px"
  chip-category-selected:
    backgroundColor: "{colors.soft-green}"
    textColor: "{colors.forest-green}"
  header-nav:
    backgroundColor: "{colors.surface-white}"
    textColor: "{colors.ink-primary}"
    height: "72px"
    padding: "0 24px"
---

# Design System: FarmGate

## Overview

**Creative North Star: "The Trusted Harvest Gateway"**

FarmGate translates the speed, photography-led scannability, and unmistakable action hierarchy of modern Indian quick-commerce into an agricultural bulk-trade marketplace grounded in Patna's mandi and harvest reality. Grounded in the official FarmGate identity (`asset/FarmGate Logo`) and established reference screens (`asset/Design/HomePage.png` and `asset/Design/Farmer's_Dashboard.png`), every surface balances two clear priorities: a farmer on a budget Android smartphone must understand what to do within five seconds, while institutional buyers and hub operators get crisp, transparent figures with zero visual clutter.

Rather than feeling like a government portal, generic B2B SaaS analytics dashboard, or purple-toned retail app, the interface rests on a calm field-tinted paper ground (`#F4F8F2`) with crisp white transactional cards (`#FFFFFF`) bounded by quiet sage-gray borders (`#DFE7DD`). Deep Forest Green (`#14532D`) anchors primary transactional commitments and pricing, while Harvest Yellow (`#F5A900`) is reserved strictly for high-priority entry actions such as `+ फसल बेचें` and selected brand highlights—always paired with deep charcoal-green ink (`#18221B`) for maximum outdoor legibility.

**Key Characteristics:**
- Mobile-first `48px` minimum interactive controls built for rapid thumb tapping on budget Android Chrome browsers.
- Honest produce photography framed cleanly in `12px`-radius cards without discount badges, countdowns, or retail cart chrome.
- Bilingual Hindi-first (`Noto Sans Devanagari`) and English (`Plus Jakarta Sans`) typography with generous Devanagari line height (`1.35–1.55`).
- Flat structural hierarchy driven by `1px solid #DFE7DD` borders, clean whitespace, and clear separation between per-kg rate and total order value.

## Colors

An agricultural palette anchored by deep field green and warm harvest gold on sunlit neutral surfaces, built for outdoor smartphone legibility.

### Primary
- **Forest Green** (`#14532D`): Primary transactional buttons (`आगे बढ़ें`, `ऑफर दें`, `फसल लिस्ट करें`), active navigation underlines, primary headings on dark-ink contexts, and per-kg prices (`₹22 / किलो`). Hover deepens to `#0F3F22`.
- **Soft Green** (`#EAF5E9`): Selected role cards (`मैं किसान हूँ`), selected category filter chips (`सभी`), avatar pill (`RK`), and subtle positive confirmation containers.

### Secondary
- **Harvest Yellow** (`#F5A900`): Reserved exclusively for primary farmer sell entry (`+ फसल बेचें`), the "Gate" brand highlight, and high-priority operational callout strips when tinted softly (`#FEF3C7`). Hover shifts to `#DFA000`.

### Neutral
- **Canvas Background** (`#F4F8F2`): Main application background behind cards and workspace columns.
- **Surface White** (`#FFFFFF`): Primary container surface for forms, marketplace cards, headers, and dialogs.
- **Subtle Surface** (`#F8FAF7`): Secondary resting surface for `+91` phone prefixes, flow explainers, and table headers.
- **Ink Primary** (`#18221B`): Primary headings, body copy, and mandatory text color on Harvest Yellow surfaces.
- **Ink Secondary** (`#66736A`): Supporting labels, unit metadata, location subtitles, and footer links.
- **Border Subtle** (`#DFE7DD`): Structural `1px` card, input, chip, and header borders replacing heavy drop shadows.

### Semantic
- **Success Green** (`#15803D`): Completed order timeline steps, accepted batch weights, and verified inspection completion.
- **Warning Amber** (`#B45309`): Hub delivery reminders (`कल सुबह 10 बजे तक Hub पर पहुँचाना है`), capacity alerts, and rejected-weight notices (paired with `#FEF3C7` surface).
- **Error Red** (`#B91C1C`): Validation errors, network failures, and vehicle over-capacity blocks, always accompanied by an icon and plain-language corrective copy.

### Named Rules
**The Grounded Contrast Rule.** Never render Harvest Yellow (`#F5A900`) text on white (`#FFFFFF`) or light green (`#F4F8F2`) backgrounds; Harvest Yellow backgrounds must always carry Ink Primary (`#18221B`) text.

**The Restrained Signal Rule.** Semantic colors communicate verified transaction states only—never use colorful status pills as decoration or fill more than one primary accent region per viewport.

## Typography

**Display & UI Font:** `Plus Jakarta Sans` (fallback: `system-ui, -apple-system, sans-serif`)
**Devanagari Font:** `Noto Sans Devanagari` (fallback: `sans-serif`)

**Character:** A sturdy, open-counter geometric sans paired with clean, well-spaced Devanagari glyphs so mixed Hindi-English strings (`₹23 / किलो`, `Green Valley Society`, `500 किलो`) align cleanly on the same baseline without cramped matras.

### Hierarchy
- **Display** (700, `2.25rem` / `36px` desktop, `1.75rem` / `28px` mobile, line-height `1.25`): Welcome headline (`अपनी फसल। अपना सही दाम।`) and compact dashboard hero prompt (`आज क्या बेचना है?`).
- **Headline** (700, `1.5rem` / `24px` desktop, `1.25rem` / `20px` mobile, line-height `1.3`): Section headings (`खरीदारों की मांग`, `अपनी फसल बेचें`, `Order Confirmation`).
- **Title** (600, `1.125rem` / `18px`, line-height `1.35`): Produce card titles (`प्याज`), buyer requirement headers, and sidebar panel headings (`चालू ऑर्डर`).
- **Body** (400–500, `1rem` / `16px`, line-height `1.55`): Supporting descriptions, metadata rows, and form values; prose constrained to `65ch`.
- **Label** (600, `0.875rem` / `14px`, line-height `1.4`): Form field labels, navigation items, button labels (`16px` on primary mobile buttons), and status text.
- **Price** (700, `1.375rem–1.75rem` / `22–28px`, line-height `1.2`): Per-kg rates and final settlement totals using `tabular-nums` for column alignment.

### Named Rules
**The Price-vs-Total Rule.** Per-kilogram rate (`₹23 / किलो`) and total produce/payable value (`₹11,500`) must never share the same row without distinct labels, and farm-to-hub transport exclusions must be stated inline wherever a total appears.

## Layout

Mobile-first responsive layout targeting `360px` (compact Android Chrome) and `390–430px` (standard mobile) up to `1280px` max content width within a `1440px` desktop viewport. Spacing adheres strictly to `4, 8, 12, 16, 24, 32, 48, 64px` steps, with `24px` outer desktop gutters and `16px` mobile gutters.

- **Header:** Single-row white navigation bar (`72px` height desktop, `64px` compact mobile) containing FarmGate compact lockup, active location pill, role primary links (4 destinations max), language switcher, help, and user avatar. No secondary nav rows and no permanent global search bar.
- **Mobile Navigation:** On viewports `< 768px`, primary navigation destinations (`होम`, `बाज़ार`, `मेरी फसलें`, `मेरे ऑर्डर`) move to a fixed `64px` bottom navigation bar with `48px+` tap zones and active top-border/pill indicators.
- **Desktop Grids:** Farmer and Buyer home screens use a clean asymmetric two-column layout on `>= 1024px` (main 8-column marketplace stream + 4-column active order & hub status rail). Hub Operator views (`/hub/dashboard`, `/hub/dispatch`) shift to compact full-width operational tables and side-by-side batch inspection panels.

## Elevation & Depth

Surfaces are **flat by default**. Structural separation relies on canvas-to-surface contrast (`#F4F8F2` ground vs. `#FFFFFF` cards) and crisp `1px solid #DFE7DD` borders rather than ambient drop shadows or glassmorphism.

### Shadow Vocabulary
- **Card Hover** (`box-shadow: 0 2px 8px rgba(20, 83, 45, 0.08)`): Subtle lift applied only on desktop pointer hover over interactive marketplace cards.
- **Modal / Dialog** (`box-shadow: 0 12px 32px rgba(24, 34, 27, 0.16)`): Reserved exclusively for modal confirmation dialogs and voice-recording overlays above a dimmed backdrop.

### Named Rules
**The Flat-By-Default Rule.** Cards, inputs, and navigation panels have zero resting shadow; depth is reserved for interactive hover states and modal overlays.

## Shapes

A consistent, approachable corner radius hierarchy paired with generous `48px` touch targets:
- **Inputs & Primary Buttons:** `8px` (`10px` for large hero action buttons like `+ फसल बेचें`).
- **Cards & Operational Panels:** `12px` with `1px solid #DFE7DD` stroke and zero nested cards inside cards.
- **Dialogs & Auth Panels:** `16px`.
- **Category & Language Pills:** `9999px` (pill) only for interactive filter chips, location selectors, and language toggles—never for random decorative status badges.

## Components

Every component enforces `min-height: 48px` on primary interactive elements, visible `:focus-visible` `2px solid #14532D` outline with `2px` offset, and paired icon + text labels.

### Buttons
- **Shape:** `8px` radius (`10px` for hero split CTAs), minimum `48px` height, `16px` font size on primary actions.
- **Primary:** `#14532D` fill, `#FFFFFF` text, `12px 20px` padding; hover `#0F3F22`, active `scale(0.99)` within `150ms`.
- **Harvest Primary:** `#F5A900` fill, `#18221B` text, reserved for `+ फसल बेचें` hero CTA.
- **Secondary / Outlined:** `#FFFFFF` fill, `1px solid #DFE7DD` border, `#18221B` text; hover shifts background to `#F8FAF7` and border to `#14532D`.

### Chips
- **Style:** `9999px` pill, `1px solid #DFE7DD`, `#FFFFFF` fill, `48px` height on touch screens, holding a `28px` circular crop thumbnail + Hindi/English label.
- **State:** Selected chip uses `#EAF5E9` fill, `1.5px solid #14532D` border, and `#14532D` bold label.

### Cards / Containers
- **Corner Style:** `12px` radius.
- **Background:** `#FFFFFF` on `#F4F8F2` page canvas.
- **Shadow Strategy:** Flat at rest (`1px solid #DFE7DD`), `0 2px 8px rgba(20, 83, 45, 0.08)` on hover.
- **Internal Padding:** `16px` (compact marketplace cards) to `24px` (detail panels and forms); produce photo sits flush inside a `12px` inner top/crop frame (`aspect-ratio: 16 / 10` or `4 / 3`).

### Inputs / Fields
- **Style:** `48px` height, `8px` radius, `1px solid #DFE7DD`, `#FFFFFF` background, persistent top label (`14px` `#18221B` semi-bold).
- **Focus:** `2px solid #14532D` border and `0 0 0 3px rgba(20, 83, 45, 0.14)` focus ring.
- **Error / Disabled:** `#B91C1C` border + inline error icon/message below field; disabled uses `#F8FAF7` with `#66736A` ink.

### Navigation
- **Desktop (`>= 1024px`):** `72px` white top bar, `1px solid #DFE7DD` bottom border, inline links (`होम`, `बाज़ार`, `मेरी फसलें`, `मेरे ऑर्डर`) with `2px solid #14532D` bottom active indicator.
- **Mobile (`< 768px`):** Compact `64px` top bar (logo, language toggle, help/profile) + fixed `64px` bottom tab bar for the 4 primary routes.

### Signature Components
- **Hindi Voice-to-Listing Trigger (`बोलकर बेचें` / `बोलकर जानकारी भरें`):** High-contrast microphone button (`48px–56px` height) transitioning clearly across Ready → Recording (pulsing outer ring respecting `prefers-reduced-motion`) → Processing (`"आपकी जानकारी समझ रहे हैं..."`) → Editable Review Form with explicit manual fallback.
- **8-Stage Order & Hub Progress Stepper:** Horizontal 4-milestone summary on dashboard (`ऑर्डर पक्का` → `हब पर पहुँचा` → `डिलीवरी` → `भुगतान`) expanding to the full 8-stage timeline on `/orders/:id` with checkmarks + text labels so status never relies on color alone.

## Do's and Don'ts

### Do:
- **Do** preserve `asset/FarmGate Logo` proportions and colors (`#14532D` + `#F5A900`) and switch to a clean compact lockup at `< 640px`.
- **Do** enforce `min-height: 48px` on every primary button, category chip, role selector, and form control.
- **Do** pair every status indicator and price calculation with clear Hindi/English text labels and explicit unit formatting (`₹23 / किलो`, `500 किलो`).
- **Do** label all benchmark market prices, simulated settlements, and simulated dispatch routes clearly as estimates or demonstration data.
- **Do** keep farmer and buyer dashboards action-oriented with real produce photos and immediate transaction CTAs.

### Don't:
- **Don't** place cards inside cards, add decorative gradients, glassmorphism, dark mode, or purple-blue AI branding.
- **Don't** render yellow text on white or light backgrounds, or use sparkle icons to decorate AI features.
- **Don't** add grocery cart animations, discount badges, countdown timers, star ratings, weather widgets, or KPI analytics charts to farmer/buyer homepages.
- **Don't** add a persistent global search bar to the top header or split navigation into two stacked bars.
- **Don't** auto-publish Gemini voice extractions or claim photo inspection certifies pesticide/chemical food safety.

# Design System Specification ("Pulse & Flow")

## Visual Source of Truth: Google Stitch UI System

This document outlines the design tokens, visual hierarchy, motion principles, and accessibility standards for the **Student Management & Attendance System**.

---

## 1. Color Palette & Semantic Tokens

| Token | Hex Value | RGB | Role / Usage |
|---|---|---|---|
| **Primary** | `#3730A3` | `rgb(55, 48, 163)` | Deep Indigo — Academic institutional primary, brand headers, active tabs, major buttons |
| **Accent** | `#14B8A6` | `rgb(20, 184, 166)` | Teal — Secondary highlights, unlock glows, success rings, filter chips |
| **Warning** | `#F59E0B` | `rgb(245, 158, 11)` | Amber — Non-working day alerts, pending approvals, attendance shortage (<75%) |
| **Present** | `#10B981` | `rgb(16, 185, 129)` | Emerald — Student Present toggle, positive progress indicators |
| **Absent** | `#F43F5E` | `rgb(244, 63, 94)` | Rose — Student Absent toggle, critical attendance alerts (<65%) |
| **Surface Glass** | `rgba(255, 255, 255, 0.85)` | — | Light mode glassmorphism with 14px backdrop blur |
| **Surface Dark** | `rgba(15, 23, 42, 0.85)` | — | Dark mode slate glassmorphism with 14px backdrop blur |

---

## 2. Typography

- **Headings**: `Plus Jakarta Sans`, font-weights `600`, `700`, `800`.
- **Body & Data Tables**: `Inter`, font-weights `400`, `500`, `600`.
- **Codes & Registers**: `JetBrains Mono` for Registration Numbers (`PRG-BATCH-SEC-0001`) and Application IDs.
- **Tabular Numerals**: Enforced via `.tnum` (`font-variant-numeric: tabular-nums`) to prevent layout shift during count-ups.

---

## 3. Elevation & Layered Surfaces

- **Card Radius**: `16px` (`rounded-2xl`) and `20px` (`rounded-3xl`).
- **Layered Shadows**:
  - `shadow-glass`: `0 4px 20px -2px rgba(55, 48, 163, 0.08)`
  - `shadow-layered`: `0 10px 30px -4px rgba(55, 48, 163, 0.12)`
  - `shadow-elevated`: `0 20px 40px -8px rgba(15, 23, 42, 0.15)`

---

## 4. Signature Animation System ("Pulse & Flow")

Implemented using **Framer Motion**:

1. **Hour Cards Entrance & Tap**:
   - Staggered spring entrance (`staggerChildren: 0.06s`).
   - Tapping an Hour Card opens the Attendance Drawer with a spring flip.
2. **Present / Absent Toggle**:
   - Liquid morph sliding pill that transitions from emerald (`#10B981`) to rose (`#F43F5E`) with spring bounce.
3. **Cascading Dropdowns Unlock**:
   - Selecting a parent dropdown triggers an **unlock ripple glow** on the child dropdown (`.unlock-pulse`).
4. **Non-Working Day Ambient Atmosphere**:
   - Ambient gradient animation (`.ambient-non-working`) indicating non-instructional days.
5. **Page Transitions**:
   - Spring fade-slide (`250ms`, `prefers-reduced-motion` compliant).

---

## 5. Accessibility (WCAG 2.1 AA Compliance)

- All text meets minimum contrast ratio of `4.5:1` against glass and solid backgrounds.
- Tap targets have a minimum dimension of `48px × 48px` on touch screens (`.stitch-tap-target`).
- Full keyboard navigation with visible focus rings (`focus:ring-2 focus:ring-primary-500/20`).
- Screen reader ARIA roles and labels on all icons, inputs, and modals.


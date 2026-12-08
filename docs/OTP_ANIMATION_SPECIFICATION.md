# EDUATTEND – PREMIUM OTP INPUT ANIMATION SPECIFICATION

**Implementation Date:** 2026-11-17  
**Component:** `frontend/src/components/forms/OtpInput.tsx`  
**Integrated Pages:** 
- `frontend/src/pages/auth/StudentSelfRegistrationPage.tsx` (Student Registration)
- `frontend/src/pages/auth/StaffInvitationAcceptancePage.tsx` (Staff Invitation & Profile Setup)
**Design System Standards:** Framer Motion, Tailwind CSS, WCAG 2.2 AA/AAA, prefers-reduced-motion

---

## 1. OVERVIEW & ARCHITECTURAL HIGHLIGHTS

The standard single-field OTP entry on the EduAttend platform has been upgraded to a 6-cell interactive OTP system featuring **Stretchy Focus** and **Tint Rise** animations acting in concert.

```
                  ┌────────────────────────────────────────┐
                  │          USER TAPS OTP CELL            │
                  └───────────────────┬────────────────────┘
                                      │
                 ┌────────────────────┴────────────────────┐
                 ▼                                         ▼
   ┌──────────────────────────┐              ┌──────────────────────────┐
   │  1. STRETCHY FOCUS       │              │  2. TINT RISE            │
   │  Scale X: 1.00 -> 1.06   │              │  Vertical reveal from    │
   │  Scale Y: 1.00 -> 1.02   │              │  bottom (y: 100% -> 0%)  │
   │  Translate Y: 0 -> -2px  │              │  Burgundy gradient tint  │
   │  Spring (stiff:420, d:26)│              │  Fluid cubic-bezier ease │
   └─────────────┬────────────┘              └─────────────┬────────────┘
                 │                                         │
                 └────────────────────┬────────────────────┘
                                      │
                                      ▼
                        ┌───────────────────────────┐
                        │   3. DIGIT ENTRY POP      │
                        │   Spring scale 0.45 -> 1  │
                        │   Auto-advance to cell+1  │
                        └─────────────┬─────────────┘
                                      │
                                      ▼
                        ┌───────────────────────────┐
                        │   4. 6-DIGIT COMPLETION   │
                        │   Subtle success glow     │
                        │   Ready for verification  │
                        └───────────────────────────┘
```

---

## 2. DETAILED ANIMATION SPECIFICATIONS

### 2.1 Stretchy Focus Animation
* **Trigger:** Focused state (`onFocus` of the target cell).
* **Transform Dynamics:**
  - `scaleX`: $1.00 \to 1.06$ (subtle horizontal stretch)
  - `scaleY`: $1.00 \to 1.02$ (vertical elasticity)
  - `y`: $0\text{px} \to -2\text{px}$ (subtle upward lift)
* **Spring Physics:**
  - `type: 'spring'`
  - `stiffness: 420`
  - `damping: 26`
  - `mass: 0.75`
* **Border & Shadow Highlight:**
  - Light Mode: `border-[#800021] ring-2 ring-[#800021]/20 shadow-[0_6px_20px_rgba(128,0,33,0.12)]`
  - Dark Mode: `dark:border-[#f0abb9] dark:ring-[#f0abb9]/25 dark:shadow-[0_6px_20px_rgba(240,171,185,0.15)]`
* **Blur (Rest) Transition:** Returns cleanly to `scale: 1, y: 0` with zero layout shift.

---

### 2.2 Tint Rise Animation
* **Trigger:** Synchronous with cell focus.
* **Movement:** A clipped vertical gradient reveals upwards from `y: 100%` (bottom anchor) to `y: 0%` (full cell).
* **Easing:** `cubic-bezier(0.16, 1, 0.3, 1)` with `0.28s` duration.
* **Palette:**
  - Light Mode: `bg-gradient-to-t from-[#800021]/15 via-[#800021]/8 to-transparent`
  - Dark Mode: `dark:from-[#800021]/40 dark:via-[#800021]/20 dark:to-transparent`
* **Retract Dynamics:** On blur, `y` glides back down to `100%` and opacity smoothly fades to `0`.

---

### 2.3 Digit Entry & Blinking Cursor
* **Entered Digit:** Animates with spring pop `scale: 0.45 -> 1.0`, `opacity: 0 -> 1`, `y: 3 -> 0`.
* **Empty Focused State:** Renders an animated blinking vertical cursor `w-0.5 h-6 bg-[#800021] dark:bg-[#f0abb9]` repeating smoothly.
* **Complete State:** When all 6 digits are filled, displays a checkmark confirmation badge and applies a subtle emerald ready tint.

---

## 3. INTERACTION & ACCESSIBILITY MATRIX

| Interaction Feature | Implementation | Verified Behavior |
|---|---|---|
| **6-Digit Entry** | 6 synchronized cells with `maxLength={1}` | Restricts to single numeric digit per cell |
| **Auto-Advance** | Automatically focuses `index + 1` | Immediate smooth progression |
| **Backspace Navigation** | Empty cell backspace deletes previous cell and shifts focus | Natural editing behavior |
| **Paste Handling** | `onPaste` strips non-digits and slices 6 characters | Instant distribution across all cells |
| **Keyboard Arrows** | `ArrowLeft` / `ArrowRight` focus shifts | Full keyboard navigation |
| **Mobile Keypad** | `inputMode="numeric"`, `pattern="[0-9]*"` | Triggers native numeric pad on iOS / Android |
| **SMS One-Time Code** | `autoComplete="one-time-code"` on first cell | Mobile autofill supported |
| **Error Feedback** | `hasError` triggers subtle horizontal shake `[0, -6, 6, -4, 4, 0]` | High-contrast rose border & alert |
| **Reduced Motion** | `useReducedMotion()` from Framer Motion | Bypasses transform & stretch; uses instant focus |
| **Screen Readers** | `aria-label="Digit X of 6"`, `role="group"` | Accessible labeling for assistive tech |

---

## 4. LIGHT & DARK MODE VISUAL FIDELITY

| Theme | Unfocused Empty | Unfocused Filled | Focused Active (Stretched + Tint) | Error State |
|---|---|---|---|---|
| **Light** | Card `bg-white`, border `#EADDE0` | Border `#800021`/50, text `#800021` | Border `#800021`, ring `#800021`/20, rising burgundy blush | Border `rose-500`, bg `rose-50/50` |
| **Dark** | Card `#1e151b`, border `#38232c` | Border `#f0abb9`/50, text `#f0abb9` | Border `#f0abb9`, ring `#f0abb9`/25, rising dark burgundy | Border `rose-400`, bg `rose-950/20` |

---

## 5. BUILD & VERIFICATION SUMMARY

- **Production Build:** `npm run build --workspace=frontend` passed with **0 errors** in 8.35s.
- **Zero Regressions:** Security logic, verification ticket handling, and cooldown timer in `StudentSelfRegistrationPage.tsx` and `StaffInvitationAcceptancePage.tsx` are fully preserved.


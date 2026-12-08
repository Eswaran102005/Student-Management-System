# Design System: Crimson Flow & Enterprise Academic Theme

## Visual Specification

---

## 1. Color Palette System

The visual identity is anchored by **Deep Burgundy** and **Dark Wine**, accented by **Deep Slate** and **Warm Blush**:

```
Primary Brand:      #800021 (Deep Burgundy)
Accent / Secondary: #881144 (Dark Wine)
Deep Contrast:      #243A66 (Deep Slate)
Subtle Highlight:   #C24366 (Dusty Rose)
Vibrant Accent:     #FF69B4 (Rose Pink)
Card Tint / Accent: #FFE4D8 (Warm Blush)
Canvas Background:  #FFF8F6 (Main Page Background)
Card Surface:       #FFFFFF (Pure Surface)
Primary Ink:        #292126 (High-contrast typography)
Secondary Ink:      #81747A (Muted details)
Border:             #EADDE0 (Refined dividers)
```

---

## 2. Typography

- **Headings & Brand Title**: `Plus Jakarta Sans`, weights 600, 700, 800.
- **Body & Controls**: `Inter` / `Plus Jakarta Sans`, weights 400, 500, 600.
- **Numbers & Percentages**: Tabular Numerals via `.tnum` (`font-variant-numeric: tabular-nums`).

---

## 3. Crimson Flow Animation Language ("Attendance Pulse")

Implemented using **Framer Motion**:
- **Entrance Animation**: Staggered spring slide-up (`duration: 0.28s, stiffness: 380, damping: 26`).
- **P/A Segmented Toggle**: Liquid morph sliding pill transitioning from emerald (`#10B981`) to burgundy (`#800021`) with soft spring physics.
- **Cascading Dropdowns**: Child dropdown emits a ripple glow (`.unlock-pulse`) upon parent selection.
- **Non-Working Day Atmosphere**: Gentle ambient shimmer gradient (`.ambient-non-working`).


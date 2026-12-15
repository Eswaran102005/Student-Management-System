import { Variants, Transition } from 'framer-motion';

// taste-skill 2.5 Motion Timings & Curves (zero bounce/overshoot)
export const transitions = {
  micro: { duration: 0.15, ease: [0.2, 0.8, 0.2, 1] } as Transition,
  dropdown: { duration: 0.2, ease: [0.2, 0.8, 0.2, 1] } as Transition,
  card: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] } as Transition,
  page: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } as Transition,
  modal: { duration: 0.2, ease: [0.22, 1, 0.36, 1] } as Transition,
  slide: { duration: 0.24, ease: [0.65, 0, 0.35, 1] } as Transition,
  spring: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } as Transition,
  drawer: { duration: 0.24, ease: [0.22, 1, 0.36, 1] } as Transition,
};

// Top-Left Corner to Full-Screen Opening Expansion
export const topLeftExpandVariants: Variants = {
  initial: {
    clipPath: 'circle(0% at 0 0)',
    opacity: 0.95,
  },
  animate: {
    clipPath: 'circle(180% at 0 0)',
    opacity: 1,
    transition: {
      duration: 0.78,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  exit: {
    opacity: 0,
    transition: { duration: 0.25 },
  },
};

// Shockwave Rings Radiating from Top-Left Origin
export const topLeftRippleVariants: Variants = {
  initial: {
    scale: 0,
    opacity: 0.85,
  },
  animate: {
    scale: [0, 1.8, 3.4],
    opacity: [0.85, 0.35, 0],
    transition: {
      duration: 0.85,
      ease: 'easeOut',
    },
  },
};

// Dashboard Full-Screen Radial Reveal from Top-Left Corner (0,0)
export const dashboardOpeningVariants: Variants = {
  hidden: {
    clipPath: 'circle(0% at 0 0)',
    opacity: 0.75,
  },
  visible: {
    clipPath: 'circle(180% at 0 0)',
    opacity: 1,
    transition: {
      duration: 0.82,
      ease: [0.16, 1, 0.3, 1],
      staggerChildren: 0.08,
      delayChildren: 0.12,
    },
  },
  show: {
    clipPath: 'circle(180% at 0 0)',
    opacity: 1,
    transition: {
      duration: 0.82,
      ease: [0.16, 1, 0.3, 1],
      staggerChildren: 0.08,
      delayChildren: 0.12,
    },
  },
};

// Dashboard Coordinated Stagger Container
export const dashboardStaggerVariants: Variants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.08,
      delayChildren: 0.1,
    },
  },
};

// Dashboard Stagger Item
export const dashboardItemVariants: Variants = {
  hidden: { opacity: 0, y: 20, scale: 0.98 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.42,
      ease: [0.16, 1, 0.3, 1],
    },
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.42,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

// Page Transition Variants
export const pageVariants: Variants = {
  initial: {
    opacity: 0,
    y: 8,
  },
  animate: {
    opacity: 1,
    y: 0,
    transition: transitions.page,
  },
  exit: {
    opacity: 0,
    y: -6,
    transition: { duration: 0.15 },
  },
};

// Alias for backwards compatibility
export const pageTransition = pageVariants;

// Staggered Container for Lists and Grids
export const staggerContainer: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
      delayChildren: 0.03,
    },
  },
};

// Stagger Child Item (Fade in + slight slide up)
export const staggerItem: Variants = {
  hidden: { opacity: 0, y: 10 },
  visible: {
    opacity: 1,
    y: 0,
    transition: transitions.card,
  },
};

// Card Hover & Micro-Elevation (taste-skill: exact 2px lift, 180ms)
export const cardHoverVariants: Variants = {
  rest: {
    y: 0,
    boxShadow: '0 2px 10px -2px rgba(15, 23, 42, 0.05)',
    transition: { duration: 0.12, ease: [0.2, 0.8, 0.2, 1] },
  },
  hover: {
    y: -2,
    boxShadow: '0 10px 24px -4px rgba(37, 99, 235, 0.12)',
    transition: { duration: 0.18, ease: [0.2, 0.8, 0.2, 1] },
  },
};

// Dropdown Popover Animations
export const dropdownVariants: Variants = {
  closed: {
    opacity: 0,
    scale: 0.96,
    y: -6,
    transition: transitions.dropdown,
  },
  open: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: transitions.dropdown,
  },
};

// Modal & Dialog Animations
export const modalVariants: Variants = {
  hidden: {
    opacity: 0,
    scale: 0.95,
    y: 12,
    transition: transitions.modal,
  },
  visible: {
    opacity: 1,
    scale: 1,
    y: 0,
    transition: transitions.modal,
  },
  exit: {
    opacity: 0,
    scale: 0.96,
    y: 8,
    transition: { duration: 0.15 },
  },
};

// Backdrop Fade
export const backdropVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { duration: 0.2 } },
  exit: { opacity: 0, transition: { duration: 0.15 } },
};

// Drawer Slide Variants (Left or Right)
export const drawerVariants: Variants = {
  closed: { x: '100%', transition: transitions.drawer },
  open: { x: 0, transition: transitions.drawer },
};

export const drawerLeftVariants: Variants = {
  closed: { x: '-100%', transition: transitions.drawer },
  open: { x: 0, transition: transitions.drawer },
};

// Button Press Feedback
export const buttonTap = {
  scale: 0.98,
  transition: transitions.micro,
};

// Badge / Dot Pulse Animation
export const pulseVariants: Variants = {
  initial: { scale: 1 },
  pulse: {
    scale: [1, 1.25, 1],
    opacity: [1, 0.7, 1],
    transition: {
      duration: 2,
      repeat: Infinity,
      ease: 'easeInOut',
    },
  },
};

// Checkmark Animated SVG Draw
export const checkmarkVariants: Variants = {
  hidden: { pathLength: 0, opacity: 0 },
  visible: {
    pathLength: 1,
    opacity: 1,
    transition: { duration: 0.35, ease: 'easeOut' },
  },
};

// Line-by-Line Sequential Text Reveal (Phase 7 Specification)
export const lineContainerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: (custom: { stagger?: number; delay?: number } = {}) => ({
    opacity: 1,
    transition: {
      staggerChildren: custom.stagger ?? 0.08,
      delayChildren: custom.delay ?? 0.04,
    },
  }),
};

export const lineItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 12,
  },
  visible: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.42,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};


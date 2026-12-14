import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion, HTMLMotionProps, Variants, useReducedMotion } from 'motion/react';

/**
 * Shared playful-yet-professional motion curves & spring configs.
 * Crisp, tactile, compositor-only (transform + opacity), zero sluggishness.
 */
export const EASE_SETTLE: [number, number, number, number] = [0.22, 1, 0.36, 1];
export const EASE_PLAYFUL: [number, number, number, number] = [0.34, 1.4, 0.64, 1];

export const SPRING_TACTILE = {
  type: 'spring' as const,
  stiffness: 420,
  damping: 30,
  mass: 0.85
};

export const SPRING_POP = {
  type: 'spring' as const,
  stiffness: 400,
  damping: 24,
  mass: 0.76
};

export const SPRING_PLAYFUL = {
  type: 'spring' as const,
  stiffness: 440,
  damping: 24,
  mass: 0.75
};

export const SPRING_NAV_PILL = {
  type: 'spring' as const,
  stiffness: 460,
  damping: 30,
  mass: 0.72
};

interface RevealProps extends HTMLMotionProps<'div'> {
  delay?: number;
  y?: number;
  immediate?: boolean;
  children: React.ReactNode;
}

/**
 * Scroll-triggered (or immediate above-the-fold) gentle upward reveal.
 * Runs once per section so content stays immediately accessible on scroll-back.
 */
export const TactileReveal: React.FC<RevealProps> = ({
  delay = 0,
  y = 14,
  immediate = false,
  className = '',
  children,
  ...rest
}) => {
  if (immediate) {
    return (
      <motion.div
        initial={{ opacity: 0, y, scale: 0.99 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.3, delay, ease: EASE_SETTLE }}
        className={className}
        {...rest}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, scale: 0.99 }}
      whileInView={{ opacity: 1, y: 0, scale: 1 }}
      viewport={{ once: true, amount: 0.1 }}
      transition={{ duration: 0.32, delay, ease: EASE_SETTLE }}
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

interface StaggerContainerProps extends HTMLMotionProps<'div'> {
  staggerDelay?: number;
  delayChildren?: number;
  children: React.ReactNode;
}

/**
 * Rhythmic domino-deal container for card grids, KPI rows, and lists.
 * Uses fast stagger so even 12+ cards feel snappy and joyful.
 */
export const StaggerContainer: React.FC<StaggerContainerProps> = ({
  staggerDelay = 0.04,
  delayChildren = 0.02,
  className = '',
  children,
  ...rest
}) => {
  const containerVariants: Variants = {
    hidden: {},
    visible: {
      transition: {
        staggerChildren: staggerDelay,
        delayChildren
      }
    }
  };

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      className={className}
      {...rest}
    >
      {children}
    </motion.div>
  );
};

const staggerItemVariants: Variants = {
  hidden: {
    opacity: 0,
    y: 12,
    scale: 0.975
  },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.28,
      ease: EASE_SETTLE
    }
  }
};

interface StaggerItemProps extends HTMLMotionProps<'div'> {
  children: React.ReactNode;
}

export const StaggerItem: React.FC<StaggerItemProps> = ({
  className = '',
  children,
  ...rest
}) => (
  <motion.div variants={staggerItemVariants} className={className} {...rest}>
    {children}
  </motion.div>
);

const horizontalSlideVariants: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? 22 : -22,
    scale: 0.992
  }),
  center: {
    opacity: 1,
    x: 0,
    scale: 1,
    transition: {
      duration: 0.24,
      ease: EASE_SETTLE
    }
  },
  exit: (direction: number) => ({
    opacity: 0,
    x: direction >= 0 ? -16 : 16,
    scale: 0.994,
    transition: {
      duration: 0.16,
      ease: EASE_SETTLE
    }
  })
};

const verticalSlideVariants: Variants = {
  enter: (direction: number) => ({
    opacity: 0,
    y: direction >= 0 ? 18 : -18,
    scale: 0.988
  }),
  center: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: {
      duration: 0.26,
      ease: EASE_SETTLE
    }
  },
  exit: (direction: number) => ({
    opacity: 0,
    y: direction >= 0 ? -12 : 12,
    scale: 0.992,
    transition: {
      duration: 0.14,
      ease: EASE_SETTLE
    }
  })
};

interface DirectionalTabPanelProps {
  tabKey: string;
  direction?: number;
  axis?: 'x' | 'y';
  className?: string;
  children: React.ReactNode;
}

/**
 * Spatial directional tab panel transition (slides left/right for horizontal tabs,
 * or up/down for vertical sidebar sections).
 */
export const DirectionalTabPanel: React.FC<DirectionalTabPanelProps> = ({
  tabKey,
  direction = 1,
  axis = 'x',
  className = '',
  children
}) => (
  <AnimatePresence mode="wait" custom={direction} initial={false}>
    <motion.div
      key={tabKey}
      custom={direction}
      variants={axis === 'x' ? horizontalSlideVariants : verticalSlideVariants}
      initial="enter"
      animate="center"
      exit="exit"
      className={className}
    >
      {children}
    </motion.div>
  </AnimatePresence>
);

interface SmoothAccordionProps {
  isOpen: boolean;
  className?: string;
  children: React.ReactNode;
}

/**
 * Smooth spring-eased accordion reveal for FAQs, collapsible analytics, and cards.
 */
export const SmoothAccordion: React.FC<SmoothAccordionProps> = ({
  isOpen,
  className = '',
  children
}) => (
  <AnimatePresence initial={false}>
    {isOpen && (
      <motion.div
        initial={{ height: 0, opacity: 0 }}
        animate={{
          height: 'auto',
          opacity: 1,
          transition: {
            height: { duration: 0.26, ease: EASE_SETTLE },
            opacity: { duration: 0.2, delay: 0.04 }
          }
        }}
        exit={{
          height: 0,
          opacity: 0,
          transition: {
            height: { duration: 0.2, ease: EASE_SETTLE },
            opacity: { duration: 0.14 }
          }
        }}
        className={`overflow-hidden ${className}`}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);

interface AnimatedBarProps {
  percent: number;
  className?: string;
  delay?: number;
}

/**
 * GPU-accelerated horizontal capacity / progress bar using scaleX.
 */
export const AnimatedBar: React.FC<AnimatedBarProps> = ({
  percent,
  className = 'h-full bg-[#182A5C] rounded-full',
  delay = 0.06
}) => {
  const clamped = Math.max(0, Math.min(100, percent));
  return (
    <motion.div
      initial={{ scaleX: 0 }}
      animate={{ scaleX: clamped / 100 }}
      transition={{ duration: 0.55, delay, ease: EASE_SETTLE }}
      style={{ originX: 0 }}
      className={`w-full ${className}`}
    />
  );
};

interface AnimatedNumberProps {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  duration?: number;
  formatLocale?: boolean;
  className?: string;
}

/**
 * Smooth, snappy numeric count-up for admin KPIs & live counters.
 * Honors prefers-reduced-motion automatically.
 */
export const AnimatedNumber: React.FC<AnimatedNumberProps> = ({
  value,
  prefix = '',
  suffix = '',
  decimals = 0,
  duration = 420,
  formatLocale = false,
  className = ''
}) => {
  const prefersReduced = useReducedMotion();
  const safeValue = Number.isFinite(value) ? value : 0;
  const [display, setDisplay] = useState<number>(prefersReduced ? safeValue : 0);
  const fromRef = useRef<number>(prefersReduced ? safeValue : 0);

  useEffect(() => {
    if (prefersReduced) {
      fromRef.current = safeValue;
      setDisplay(safeValue);
      return;
    }

    const startVal = fromRef.current;
    const diff = safeValue - startVal;
    if (Math.abs(diff) < 0.001) {
      setDisplay(safeValue);
      return;
    }

    let rafId = 0;
    const startTime = performance.now();

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      // Ease-out cubic for snappy landing
      const eased = 1 - Math.pow(1 - t, 3);
      const next = startVal + diff * eased;
      setDisplay(next);
      if (t < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        fromRef.current = safeValue;
        setDisplay(safeValue);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [safeValue, duration, prefersReduced]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : formatLocale
      ? Math.round(display).toLocaleString()
      : String(Math.round(display));

  return (
    <span className={`tabular-nums ${className}`}>
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
};

interface AdminModalProps {
  isOpen: boolean;
  onClose: () => void;
  panelClassName?: string;
  backdropClassName?: string;
  children: React.ReactNode;
}

/**
 * Playful spring pop-in/out modal shell for Admin views.
 */
export const AdminModal: React.FC<AdminModalProps> = ({
  isOpen,
  onClose,
  panelClassName = 'max-w-lg p-6 space-y-4 max-h-[90vh] overflow-y-auto',
  backdropClassName = 'z-50',
  children
}) => (
  <AnimatePresence>
    {isOpen && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18, ease: EASE_SETTLE }}
        onClick={onClose}
        className={`fixed inset-0 ${backdropClassName} bg-[#0C1740]/60 backdrop-blur-sm flex items-center justify-center p-4 cursor-pointer`}
      >
        <motion.div
          initial={{ opacity: 0, y: 18, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.96 }}
          transition={SPRING_POP}
          onClick={e => e.stopPropagation()}
          className={`bg-[#FDFCF4] border border-[#1B1D2A]/14 rounded-[26px] w-full shadow-2xl cursor-default ${panelClassName}`}
        >
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

interface AdminDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  panelClassName?: string;
  children: React.ReactNode;
}

/**
 * Spring slide-over right drawer for Admin participant/attendance inspection.
 */
export const AdminDrawer: React.FC<AdminDrawerProps> = ({
  isOpen,
  onClose,
  panelClassName = 'bg-[#FDFCF4] border-l border-[#1B1D2A]/14 w-full max-w-md h-full p-6 shadow-2xl space-y-5 overflow-y-auto cursor-default',
  children
}) => (
  <AnimatePresence>
    {isOpen && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.18, ease: EASE_SETTLE }}
        onClick={onClose}
        className="fixed inset-0 z-50 bg-[#0C1740]/60 backdrop-blur-sm flex justify-end cursor-pointer"
      >
        <motion.div
          initial={{ x: '100%', opacity: 0.6 }}
          animate={{ x: 0, opacity: 1 }}
          exit={{ x: '100%', opacity: 0.6 }}
          transition={SPRING_TACTILE}
          onClick={e => e.stopPropagation()}
          className={panelClassName}
        >
          {children}
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

interface PopBannerProps {
  show: boolean;
  bannerKey?: string;
  className?: string;
  id?: string;
  children: React.ReactNode;
}

/**
 * Springy inline toast/status banner with clean enter & exit.
 */
export const PopBanner: React.FC<PopBannerProps> = ({
  show,
  bannerKey = 'banner',
  className = '',
  id,
  children
}) => (
  <AnimatePresence>
    {show && (
      <motion.div
        key={bannerKey}
        id={id}
        initial={{ opacity: 0, y: -8, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -6, scale: 0.97 }}
        transition={SPRING_POP}
        className={className}
      >
        {children}
      </motion.div>
    )}
  </AnimatePresence>
);


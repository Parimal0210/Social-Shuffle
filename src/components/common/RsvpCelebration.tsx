import React from 'react';
import confetti from 'canvas-confetti';
import { motion, useReducedMotion } from 'motion/react';
import { EASE_SETTLE } from './MotionPrimitives';

const SOCIAL_SHUFFLE_CONFETTI_COLORS = [
  '#E85D1A', // sunset orange
  '#226F53', // forest green
  '#F3BA2F', // board-game mustard
  '#182A5C', // deep navy
  '#FF751F', // warm tangerine
  '#4AB4A4', // sage teal
  '#F8D987'  // warm cream gold
];

const prefersReducedMotionWindow = (): boolean => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
    return false;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
};

/**
 * Triggers a layered, joyful confetti burst in Social Shuffle brand colors.
 * Always renders above modal overlays (zIndex: 9999) and honors prefers-reduced-motion.
 */
export function fireRsvpConfetti(mode: 'full' | 'accent' = 'full'): () => void {
  if (prefersReducedMotionWindow()) {
    return () => {};
  }

  const timers: number[] = [];

  const safeFire = (options: confetti.Options) => {
    try {
      confetti({
        zIndex: 9999,
        disableForReducedMotion: true,
        colors: SOCIAL_SHUFFLE_CONFETTI_COLORS,
        ...options
      });
    } catch {
      // Ignore in headless/non-canvas environments
    }
  };

  if (mode === 'accent') {
    safeFire({
      particleCount: 44,
      spread: 68,
      startVelocity: 32,
      decay: 0.91,
      scalar: 0.88,
      ticks: 160,
      origin: { x: 0.5, y: 0.34 }
    });
    return () => {};
  }

  // Stage 1: Crisp center celebration burst
  safeFire({
    particleCount: 68,
    spread: 74,
    startVelocity: 38,
    decay: 0.9,
    scalar: 0.96,
    ticks: 190,
    origin: { x: 0.5, y: 0.58 }
  });

  // Stage 2: Twin celebratory side cannons
  timers.push(
    window.setTimeout(() => {
      safeFire({
        particleCount: 38,
        angle: 62,
        spread: 56,
        startVelocity: 42,
        decay: 0.91,
        scalar: 0.9,
        ticks: 180,
        origin: { x: 0.14, y: 0.66 }
      });
      safeFire({
        particleCount: 38,
        angle: 118,
        spread: 56,
        startVelocity: 42,
        decay: 0.91,
        scalar: 0.9,
        ticks: 180,
        origin: { x: 0.86, y: 0.66 }
      });
    }, 170)
  );

  // Stage 3: Gentle fluttering topper
  timers.push(
    window.setTimeout(() => {
      safeFire({
        particleCount: 24,
        spread: 96,
        startVelocity: 24,
        decay: 0.92,
        scalar: 0.82,
        ticks: 165,
        origin: { x: 0.5, y: 0.44 }
      });
    }, 340)
  );

  return () => {
    timers.forEach(id => window.clearTimeout(id));
  };
}

interface RsvpCheckmarkPopProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  animate?: boolean;
  tone?: 'green' | 'on-green';
  className?: string;
}

const SPARKLE_RAYS = [
  { angle: -90, color: '#E85D1A', distance: 38, dotSize: 6 },
  { angle: -30, color: '#F3BA2F', distance: 40, dotSize: 5 },
  { angle: 30, color: '#4AB4A4', distance: 38, dotSize: 6 },
  { angle: 90, color: '#E85D1A', distance: 37, dotSize: 5 },
  { angle: 150, color: '#F3BA2F', distance: 40, dotSize: 6 },
  { angle: 210, color: '#226F53', distance: 38, dotSize: 5 }
];

const SIZE_STYLES = {
  xs: {
    wrapper: 'w-4 h-4',
    badge: 'w-4 h-4 rounded-full',
    svg: 'w-3 h-3',
    strokeWidth: 3.1,
    showRays: false,
    ringInset: '-inset-1',
    rayScale: 0
  },
  sm: {
    wrapper: 'w-6 h-6',
    badge: 'w-6 h-6 rounded-full',
    svg: 'w-3.5 h-3.5',
    strokeWidth: 2.9,
    showRays: false,
    ringInset: '-inset-1',
    rayScale: 0
  },
  md: {
    wrapper: 'w-10 h-10',
    badge: 'w-10 h-10 rounded-full border-2 shadow-[0_2px_0_#164E39]',
    svg: 'w-5 h-5',
    strokeWidth: 2.8,
    showRays: true,
    ringInset: '-inset-1',
    rayScale: 0.65
  },
  lg: {
    wrapper: 'w-16 h-16',
    badge: 'w-16 h-16 rounded-full border-2 shadow-[0_4px_0_#164E39]',
    svg: 'w-8 h-8',
    strokeWidth: 3,
    showRays: true,
    ringInset: '-inset-1.5',
    rayScale: 1
  }
} as const;

/**
 * Tactile spring-physics checkmark pop badge with expanding ring ripple,
 * radial sparkle confetti dots, and animated SVG stroke-draw checkmark.
 */
export const RsvpCheckmarkPop: React.FC<RsvpCheckmarkPopProps> = ({
  size = 'lg',
  animate = true,
  tone = 'green',
  className = ''
}) => {
  const prefersReduced = useReducedMotion();
  const shouldAnimate = animate && !prefersReduced;
  const spec = SIZE_STYLES[size];

  const badgeToneClass =
    tone === 'on-green'
      ? 'bg-white/20 text-white border-white/40'
      : 'bg-[#226F53] text-[#FDFCF4] border-[#164E39]';

  return (
    <span
      className={`relative inline-flex items-center justify-center shrink-0 select-none ${spec.wrapper} ${className}`}
      aria-hidden="true"
    >
      {/* Expanding celebratory shockwave rings */}
      {shouldAnimate && (
        <>
          <motion.span
            initial={{ scale: 0.72, opacity: 0.78 }}
            animate={{ scale: size === 'xs' ? 1.85 : 1.72, opacity: 0 }}
            transition={{ duration: 0.62, ease: EASE_SETTLE }}
            className={`pointer-events-none absolute ${spec.ringInset} rounded-full border-2 ${
              tone === 'on-green' ? 'border-white/80' : 'border-[#226F53]'
            }`}
          />
          {size !== 'xs' && (
            <motion.span
              initial={{ scale: 0.8, opacity: 0.7 }}
              animate={{ scale: 1.48, opacity: 0 }}
              transition={{ duration: 0.54, delay: 0.09, ease: EASE_SETTLE }}
              className={`pointer-events-none absolute ${spec.ringInset} rounded-full border ${
                tone === 'on-green' ? 'border-[#F8D987]/80' : 'border-[#F3BA2F]'
              }`}
            />
          )}
        </>
      )}

      {/* Radial sparkle dots popping outward on md / lg hero badges */}
      {shouldAnimate && spec.showRays &&
        SPARKLE_RAYS.map((ray, idx) => {
          const rad = (ray.angle * Math.PI) / 180;
          const dist = ray.distance * spec.rayScale;
          const targetX = Math.cos(rad) * dist;
          const targetY = Math.sin(rad) * dist;
          const dotSize = Math.max(4, Math.round(ray.dotSize * spec.rayScale));

          return (
            <motion.span
              key={idx}
              initial={{ x: 0, y: 0, scale: 0, opacity: 0 }}
              animate={{
                x: [0, targetX * 0.88, targetX],
                y: [0, targetY * 0.88, targetY],
                scale: [0, 1.15, 0],
                opacity: [0, 1, 0]
              }}
              transition={{
                duration: 0.68,
                delay: 0.08 + idx * 0.025,
                ease: EASE_SETTLE
              }}
              style={{
                width: dotSize,
                height: dotSize,
                backgroundColor: ray.color
              }}
              className="pointer-events-none absolute rounded-full"
            />
          );
        })}

      {/* Spring-popped circular badge */}
      <motion.span
        initial={shouldAnimate ? { scale: 0.28, rotate: -18, opacity: 0 } : false}
        animate={{ scale: 1, rotate: 0, opacity: 1 }}
        transition={
          shouldAnimate
            ? {
                type: 'spring',
                stiffness: 470,
                damping: 18,
                mass: 0.76
              }
            : { duration: 0 }
        }
        className={`relative z-10 inline-flex items-center justify-center ${spec.badge} ${badgeToneClass}`}
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          className={spec.svg}
          stroke="currentColor"
          strokeWidth={spec.strokeWidth}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <motion.path
            d="M5 12.75L9.75 17.5L19 7.25"
            initial={shouldAnimate ? { pathLength: 0, opacity: 0 } : false}
            animate={{ pathLength: 1, opacity: 1 }}
            transition={
              shouldAnimate
                ? {
                    pathLength: { duration: 0.34, delay: 0.14, ease: EASE_SETTLE },
                    opacity: { duration: 0.08, delay: 0.14 }
                  }
                : { duration: 0 }
            }
          />
        </svg>
      </motion.span>
    </span>
  );
};

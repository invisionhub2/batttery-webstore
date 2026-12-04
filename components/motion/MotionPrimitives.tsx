'use client';

import React from 'react';
import { AnimatePresence, motion, type Transition } from 'motion/react';

/** Natural ease-out curve for editorial electronics UI */
export const EASE_OUT_EXPO: [number, number, number, number] = [0.16, 1, 0.3, 1];

/** Standardized motion timing tokens (seconds) */
export const DURATION_BUTTON = 0.15; // 120–180 ms
export const DURATION_DROPDOWN = 0.2; // 180–220 ms
export const DURATION_MEDIA = 0.3; // 250–350 ms
export const DURATION_SECTION = 0.42; // 350–500 ms
export const STAGGER_STEP = 0.09; // 80–120 ms

export function staggerDelay(index: number, step = STAGGER_STEP, max = 0.45): number {
  return Math.min(index * step, max);
}

export const TRANSITION_MICRO: Transition = {
  duration: DURATION_BUTTON,
  ease: EASE_OUT_EXPO,
};

export const TRANSITION_DROPDOWN: Transition = {
  duration: DURATION_DROPDOWN,
  ease: EASE_OUT_EXPO,
};

export const TRANSITION_CARD: Transition = {
  duration: DURATION_MEDIA,
  ease: EASE_OUT_EXPO,
};

export const TRANSITION_DRAWER: Transition = {
  type: 'spring',
  stiffness: 380,
  damping: 36,
  mass: 0.9,
};

export const TRANSITION_SECTION: Transition = {
  duration: DURATION_SECTION,
  ease: EASE_OUT_EXPO,
};

export const TRANSITION_MEDIA: Transition = {
  duration: DURATION_MEDIA,
  ease: EASE_OUT_EXPO,
};

interface SectionRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  y?: number;
}

/**
 * Transform-only viewport reveal so SSR HTML is always immediately visible
 * (never emits inline opacity: 0) and causes zero layout shift.
 */
export function SectionReveal({
  children,
  className = '',
  delay = 0,
  y = 14,
}: SectionRevealProps) {
  return (
    <motion.div
      initial={{ y }}
      whileInView={{ y: 0 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: DURATION_SECTION, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface ImageRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  scale?: number;
}

/**
 * Subtle scale settle for editorial photography entering the viewport.
 * Keeps images fully visible on first paint with zero opacity locking.
 */
export function ImageReveal({
  children,
  className = '',
  delay = 0,
  scale = 1.03,
}: ImageRevealProps) {
  return (
    <motion.div
      initial={{ scale }}
      whileInView={{ scale: 1 }}
      viewport={{ once: true, amount: 'some' }}
      transition={{ duration: 0.5, delay, ease: EASE_OUT_EXPO }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

interface SmoothAccordionProps {
  isOpen: boolean;
  children: React.ReactNode;
  className?: string;
}

export function SmoothAccordion({ isOpen, children, className = '' }: SmoothAccordionProps) {
  return (
    <AnimatePresence initial={false}>
      {isOpen && (
        <motion.div
          key="accordion-content"
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
          transition={{ duration: DURATION_DROPDOWN, ease: EASE_OUT_EXPO }}
          className={`overflow-hidden ${className}`}
        >
          {children}
        </motion.div>
      )}
    </AnimatePresence>
  );
}

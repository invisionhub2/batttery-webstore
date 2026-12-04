'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface RoadmapStage {
  id: string;
  label: string;
}

export const LANDING_ROADMAP_STAGES: RoadmapStage[] = [
  { id: 'discover', label: 'Discover' },
  { id: 'explore', label: 'Explore' },
  { id: 'compare', label: 'Compare' },
  { id: 'understand', label: 'Understand' },
  { id: 'enquire', label: 'Enquire' },
];

interface LandingScrollRoadmapProps {
  active: boolean;
  scrolled: boolean;
}

/**
 * Minimal, restrained scroll-storytelling progress indicator integrated into the
 * sticky header on the landing page. Uses native IntersectionObserver + rAF
 * scroll transform (scaleX) for zero layout shift and minimal rerenders.
 */
export const LandingScrollRoadmap: React.FC<LandingScrollRoadmapProps> = ({
  active,
  scrolled,
}) => {
  const [activeStageId, setActiveStageId] = useState<string>('discover');
  const barRef = useRef<HTMLDivElement>(null);

  // Smooth GPU-only scroll progress hairline (no React state updates per frame)
  useEffect(() => {
    if (!active) return;

    let rafId = 0;
    const updateProgress = () => {
      rafId = 0;
      const el = barRef.current;
      if (!el) return;
      const doc = document.documentElement;
      const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / maxScroll));
      el.style.transform = `scaleX(${ratio.toFixed(4)})`;
    };

    const onScroll = () => {
      if (!rafId) {
        rafId = window.requestAnimationFrame(updateProgress);
      }
    };

    updateProgress();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [active]);

  // Track which landing-page stage is currently in view via IntersectionObserver
  useEffect(() => {
    if (!active || typeof IntersectionObserver === 'undefined') return;

    const observed = LANDING_ROADMAP_STAGES.map((stage) =>
      document.getElementById(stage.id)
    ).filter((node): node is HTMLElement => node !== null);

    if (observed.length === 0) return;

    const ratios = new Map<string, number>();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          ratios.set(entry.target.id, entry.isIntersecting ? entry.intersectionRatio : 0);
        }

        // Prefer the visible section with the strongest presence near upper-mid viewport
        let bestId: string | null = null;
        let bestRatio = 0;
        for (const stage of LANDING_ROADMAP_STAGES) {
          const r = ratios.get(stage.id) ?? 0;
          if (r > bestRatio) {
            bestRatio = r;
            bestId = stage.id;
          }
        }

        if (bestId) {
          setActiveStageId(bestId);
        }
      },
      {
        rootMargin: '-22% 0px -50% 0px',
        threshold: [0, 0.1, 0.25, 0.5, 0.75, 1],
      }
    );

    for (const el of observed) {
      observer.observe(el);
    }

    return () => observer.disconnect();
  }, [active]);

  if (!active) return null;

  const activeStageIndex = Math.max(
    0,
    LANDING_ROADMAP_STAGES.findIndex((s) => s.id === activeStageId)
  );
  const currentStage = LANDING_ROADMAP_STAGES[activeStageIndex] ?? LANDING_ROADMAP_STAGES[0];

  return (
    <div className="relative w-full">
      {/* Subtle stage strip revealed once the visitor starts scrolling */}
      <div
        className={`overflow-hidden transition-[max-height,opacity] duration-200 ease-out border-t border-[#E8F1E8]/80 bg-white/90 ${
          scrolled ? 'max-h-10 opacity-100' : 'max-h-0 opacity-0 border-t-0 pointer-events-none'
        }`}
        aria-hidden={!scrolled}
      >
        <nav
          aria-label="Page journey stages"
          className="mx-auto flex h-9 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8"
        >
          {/* Desktop / Tablet: Clean minimal stage labels with direct jump links */}
          <ol className="hidden md:flex items-center gap-6 text-[12px]">
            {LANDING_ROADMAP_STAGES.map((stage, idx) => {
              const isCurrent = stage.id === activeStageId;
              const isPassed = idx < activeStageIndex;
              return (
                <li key={stage.id} className="flex items-center gap-6">
                  <a
                    href={`#${stage.id}`}
                    tabIndex={scrolled ? 0 : -1}
                    aria-current={isCurrent ? 'location' : undefined}
                    className={`relative py-1 transition-colors duration-150 ${
                      isCurrent
                        ? 'font-semibold text-[#111827]'
                        : isPassed
                          ? 'font-medium text-[#25A85D] hover:text-[#111827]'
                          : 'font-medium text-[#6B7280] hover:text-[#111827]'
                    }`}
                  >
                    {stage.label}
                    {isCurrent && (
                      <span
                        aria-hidden="true"
                        className="absolute inset-x-0 -bottom-[3px] h-[2px] rounded-full bg-[#2ECC71]"
                      />
                    )}
                  </a>
                  {idx < LANDING_ROADMAP_STAGES.length - 1 && (
                    <span aria-hidden="true" className="text-[#CBD5E1] select-none">
                      /
                    </span>
                  )}
                </li>
              );
            })}
          </ol>

          {/* Mobile: Restrained single current-stage readout */}
          <div className="flex md:hidden items-center gap-2 text-[11px]">
            <span className="font-mono font-semibold text-[#25A85D] tabular-nums">
              0{activeStageIndex + 1}/0{LANDING_ROADMAP_STAGES.length}
            </span>
            <span className="font-semibold text-[#111827]">{currentStage.label}</span>
          </div>

          <a
            href="#enquire"
            tabIndex={scrolled ? 0 : -1}
            className="text-[11px] font-semibold text-[#25A85D] transition-colors duration-150 hover:text-[#1B8247] whitespace-nowrap"
          >
            Jump to enquiry
          </a>
        </nav>
      </div>

      {/* Continuous 2px scroll-progress hairline (GPU scaleX, zero layout shift) */}
      <div
        aria-hidden="true"
        className="h-[2px] w-full bg-[#E8F1E8]/70 overflow-hidden"
      >
        <div
          ref={barRef}
          className="h-full w-full origin-left bg-[#2ECC71] will-change-transform"
          style={{ transform: 'scaleX(0)' }}
        />
      </div>
    </div>
  );
};

export default LandingScrollRoadmap;

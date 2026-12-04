'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import {
  DURATION_SECTION,
  EASE_OUT_EXPO,
  ImageReveal,
  SectionReveal,
  staggerDelay,
} from '@/components/motion/MotionPrimitives';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';

const solutionHighlights = [
  {
    title: 'Home & Backup Power',
    detail: 'Reliable battery and distribution setups to keep essential circuits running smoothly.',
  },
  {
    title: 'Circuit Protection & Switchgear',
    detail: 'Moulded case circuit breakers, isolators, and modular switches for safe load control.',
  },
  {
    title: 'Commercial & Site Installations',
    detail: 'Distribution enclosures, power sockets, data outlets, and installation accessories.',
  },
];

export const PowerSolutionsSection: React.FC = () => {
  const [imgError, setImgError] = useState(false);
  const contact = useBusinessContact();

  return (
    <section
      id="understand"
      aria-labelledby="power-solutions-heading"
      className="relative bg-white py-20 sm:py-28 lg:py-32 scroll-mt-24"
    >
      {/* Preserved anchor for /#power-solutions links */}
      <span id="power-solutions" className="absolute -top-24" aria-hidden="true" />

      <div className="mx-auto max-w-7xl px-5 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Editorial Architectural Photograph with subtle scale settle */}
          <div className="lg:col-span-7 overflow-hidden rounded-lg bg-[#F4FAF3]">
            <ImageReveal className="relative aspect-[16/11] w-full will-change-transform">
              {!imgError ? (
                <Image
                  src="/images/generated/editorial_power_solutions.jpg"
                  alt="Wall-mounted residential and commercial lithium battery and electrical distribution enclosure"
                  fill
                  loading="lazy"
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  className="object-cover"
                  onError={() => setImgError(true)}
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-[#F4FAF3] text-sm text-[#6B7280]">
                  Power &amp; Electrical Installations
                </div>
              )}
            </ImageReveal>
          </div>

          {/* Asymmetric Editorial Copy with progressive benefit sequence */}
          <div className="lg:col-span-5">
            <SectionReveal>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-[#25A85D]">
                Power Solutions
              </p>
              <h2
                id="power-solutions-heading"
                className="mt-3 text-balance text-3xl font-bold tracking-[-0.025em] text-[#111827] sm:text-4xl lg:leading-[1.12]"
              >
                Engineered for dependable energy, day and night.
              </h2>
              <p className="mt-5 text-base leading-relaxed text-[#6B7280]">
                {contact.businessName} supplies batteries, electrical switchgear, circuit protection,
                and power distribution hardware for homeowners, installers, and commercial projects.
                Every listing carries real SKU references and current stock status.
              </p>
            </SectionReveal>

            <dl className="mt-8 space-y-5">
              {solutionHighlights.map((item, idx) => (
                <motion.div
                  key={item.title}
                  initial={{ y: 12 }}
                  whileInView={{ y: 0 }}
                  viewport={{ once: true, amount: 'some' }}
                  transition={{
                    duration: DURATION_SECTION,
                    delay: staggerDelay(idx, 0.1, 0.3),
                    ease: EASE_OUT_EXPO,
                  }}
                >
                  <dt className="text-sm font-semibold text-[#111827]">{item.title}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-[#6B7280]">{item.detail}</dd>
                </motion.div>
              ))}
            </dl>

            <SectionReveal delay={0.18} className="mt-9 flex flex-wrap items-center gap-6">
              <Link
                href="/products"
                className="group inline-flex h-12 items-center gap-2 rounded-lg bg-[#2ECC71] px-6 text-sm font-semibold text-[#0F172A] transition-all duration-150 ease-out hover:bg-[#25A85D] hover:text-white active:scale-[0.975]"
              >
                <span>Browse Equipment</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
              </Link>
              <Link
                href="/contact"
                className="group inline-flex items-center gap-1.5 text-sm font-semibold text-[#1E293B] underline decoration-[#D8EAD8] underline-offset-8 transition-colors duration-150 hover:text-[#25A85D] hover:decoration-[#25A85D] active:opacity-80"
              >
                <span>Ask for Guidance</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
              </Link>
            </SectionReveal>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PowerSolutionsSection;

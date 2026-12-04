'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { motion } from 'motion/react';
import { ArrowRight } from 'lucide-react';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

const HeroSection: React.FC = () => {
  const [imageError, setImageError] = useState(false);

  return (
    <section
      id="discover"
      aria-label="Discover power solutions"
      className="relative w-full overflow-hidden bg-[#1B2430] text-white scroll-mt-24"
    >
      {/* Desktop / Tablet: Edge-to-edge editorial photograph */}
      <div className="relative flex min-h-[540px] flex-col justify-end sm:min-h-[600px] sm:justify-center lg:min-h-[680px] xl:min-h-[740px]">
        {!imageError && (
          <motion.div
            initial={{ scale: 1.035 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.72, ease: EASE_OUT_EXPO }}
            className="absolute inset-0 hidden sm:block will-change-transform"
          >
            <Image
              src="/images/generated/hero_campaign_power.jpg"
              alt="Modular lithium battery energy storage system in a dark studio setting"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[72%_center] lg:object-center"
              onError={() => setImageError(true)}
            />
            {/* Soft natural vignette for crisp typography legibility on the left */}
            <div
              aria-hidden="true"
              className="absolute inset-0"
              style={{
                background:
                  'linear-gradient(90deg, rgba(17,24,35,0.88) 0%, rgba(17,24,35,0.56) 42%, rgba(17,24,35,0.08) 72%, rgba(17,24,35,0) 100%)',
              }}
            />
          </motion.div>
        )}

        {/* Mobile: Cleanly framed product photograph above the headline */}
        {!imageError && (
          <motion.div
            initial={{ scale: 1.025 }}
            animate={{ scale: 1 }}
            transition={{ duration: 0.6, ease: EASE_OUT_EXPO }}
            className="relative aspect-[16/10] w-full sm:hidden will-change-transform"
          >
            <Image
              src="/images/generated/hero_campaign_power.jpg"
              alt="Modular lithium battery energy storage system"
              fill
              priority
              sizes="100vw"
              className="object-cover object-[76%_center]"
              onError={() => setImageError(true)}
            />
            <div
              aria-hidden="true"
              className="absolute inset-x-0 bottom-0 h-20"
              style={{
                background: 'linear-gradient(to top, #1B2430 0%, rgba(27,36,48,0) 100%)',
              }}
            />
          </motion.div>
        )}

        {/* Editorial Typography & CTAs — Headline visible immediately with zero delay */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-5 pb-14 pt-6 sm:px-6 sm:py-24 lg:px-8 lg:py-28">
          <div className="max-w-xl lg:max-w-2xl">
            <h1 className="text-balance text-4xl font-bold tracking-[-0.03em] text-white sm:text-5xl lg:text-[4.15rem] lg:leading-[1.04]">
              Reliable Power.
              <br />
              For Every Need.
            </h1>

            <motion.p
              initial={{ y: 8 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.38, delay: 0.06, ease: EASE_OUT_EXPO }}
              className="mt-5 max-w-md text-base leading-relaxed text-slate-300 sm:mt-6 sm:text-lg"
            >
              Discover quality switches, batteries, and power solutions for your home, business and
              everyday energy needs.
            </motion.p>

            <motion.div
              initial={{ y: 8 }}
              animate={{ y: 0 }}
              transition={{ duration: 0.38, delay: 0.14, ease: EASE_OUT_EXPO }}
              className="mt-8 flex flex-wrap items-center gap-4 sm:mt-10 sm:gap-6"
            >
              <Link
                href="/products"
                className="group inline-flex h-12 sm:h-[52px] items-center justify-center gap-2.5 rounded-lg bg-[#2ECC71] px-7 text-sm sm:text-[15px] font-semibold text-[#0F172A] transition-all duration-150 ease-out hover:bg-[#5FE093] active:scale-[0.975]"
              >
                <span>Explore Products</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 ease-out group-hover:translate-x-1" />
              </Link>

              <Link
                href="/contact"
                className="group inline-flex h-12 sm:h-[52px] items-center justify-center gap-2 rounded-lg px-2 text-sm sm:text-[15px] font-semibold text-white underline decoration-white/35 underline-offset-8 transition-all duration-150 ease-out hover:text-[#2ECC71] hover:decoration-[#2ECC71] active:opacity-80"
              >
                <span>Talk to Our Team</span>
                <ArrowRight className="h-4 w-4 text-white/70 transition-all duration-150 ease-out group-hover:translate-x-1 group-hover:text-[#2ECC71]" />
              </Link>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;

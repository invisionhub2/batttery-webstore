'use client';

import React, { useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';
import { SectionReveal, SmoothAccordion } from '@/components/motion/MotionPrimitives';

const comparisonRows = [
  {
    feature: 'Cycle Lifespan (Daily Usage)',
    lithium: '4,000 to 6,000 cycles (10–15 years)',
    tubular: '1,200 to 1,800 cycles (3–5 years)',
  },
  {
    feature: 'Usable Depth of Discharge (DoD)',
    lithium: 'Up to 90% usable without cell damage',
    tubular: 'Maximum 50% to prevent sulfation',
  },
  {
    feature: 'Charge Speed (0 to 100%)',
    lithium: '2 to 3 hours rapid charging',
    tubular: '8 to 10 hours slow absorption',
  },
  {
    feature: 'Maintenance & Ventilation',
    lithium: 'Zero maintenance, sealed, no acid fumes',
    tubular: 'Requires periodic distilled water top-up',
  },
  {
    feature: 'Weight & Space Footprint',
    lithium: 'Up to 65% lighter, wall or rack mountable',
    tubular: 'Heavy lead plates, larger floor footprint',
  },
  {
    feature: 'Total Cost per kWh Over Lifetime',
    lithium: 'Lower long-term cost over 10+ years',
    tubular: 'Higher replacement frequency over time',
  },
];

const glossaryItems = [
  {
    term: 'Ampere-Hour (Ah)',
    definition:
      'Measures stored energy capacity at a nominal voltage. For example, a 200Ah battery can deliver 20 Amps for 10 hours, or 100 Amps for 2 hours, subject to depth-of-discharge limits.',
  },
  {
    term: 'LiFePO4 (Lithium Iron Phosphate)',
    definition:
      'A thermally stable lithium battery chemistry engineered for deep daily cycling, long service life, and safe indoor installation in high ambient temperatures.',
  },
  {
    term: 'Pure Sine Wave',
    definition:
      'Clean AC electrical output matching grid waveform quality, protecting motors, inverter refrigerators, audio hardware, and sensitive computing electronics from overheating or hum.',
  },
  {
    term: 'Smart BMS (Battery Management System)',
    definition:
      'Integrated protection circuitry monitoring cell balance, over-voltage, short circuit, over-current, deep discharge, and thermal cutoffs automatically.',
  },
];

export const BatteryGuideSection: React.FC = () => {
  const [openGlossary, setOpenGlossary] = useState<number | null>(0);

  return (
    <section
      id="battery-guide"
      className="scroll-mt-20 border-t border-[#E7DCDC] bg-[#FAF8F8] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionReveal className="mb-10 max-w-2xl">
          <p className="text-xs font-semibold text-[#B91C1C]">Buyer&apos;s Technical Guide</p>
          <h2 className="mt-1.5 text-balance text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
            Understanding battery chemistry &amp; ratings
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
            Compare modern Lithium Iron Phosphate (LiFePO4) banks against traditional Tubular /
            Sealed Gel Lead-Acid storage before specifying your system.
          </p>
        </SectionReveal>

        {/* Comparison Table */}
        <SectionReveal
          delay={0.05}
          className="overflow-hidden rounded-xl border border-[#E7DCDC] bg-white"
        >
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-[#E7DCDC] bg-[#F6F2F2] text-xs font-semibold text-[#1E293B]">
                  <th className="px-6 py-4">Specification Metric</th>
                  <th className="px-6 py-4 text-[#991B1B] bg-[#FEF2F2]">
                    LiFePO4 Lithium · Recommended
                  </th>
                  <th className="px-6 py-4 text-[#6B7280]">Tubular / Sealed Gel Lead-Acid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1E8E8] text-sm">
                {comparisonRows.map((row) => (
                  <tr key={row.feature} className="transition-colors hover:bg-[#FAF8F8]">
                    <td className="px-6 py-4 font-semibold text-[#111827]">{row.feature}</td>
                    <td className="px-6 py-4 bg-[#F6F2F2]/55 font-medium text-[#111827]">
                      <span className="inline-flex items-start gap-2">
                        <Check
                          className="mt-0.5 h-4 w-4 shrink-0 text-[#B91C1C]"
                          strokeWidth={2.5}
                        />
                        <span>{row.lithium}</span>
                      </span>
                    </td>
                    <td className="px-6 py-4 text-[#6B7280]">{row.tubular}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionReveal>

        {/* Expandable Specification Glossary */}
        <SectionReveal delay={0.1} className="mt-12">
          <h3 className="mb-4 text-lg font-bold tracking-tight text-[#111827]">
            Specification glossary
          </h3>
          <div className="overflow-hidden rounded-xl border border-[#E7DCDC] bg-white divide-y divide-[#F1E8E8]">
            {glossaryItems.map((item, idx) => {
              const isOpen = openGlossary === idx;
              return (
                <div key={item.term}>
                  <button
                    type="button"
                    onClick={() => setOpenGlossary(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#F6F2F2]/60 cursor-pointer"
                  >
                    <span className="text-sm font-semibold text-[#111827]">{item.term}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 text-[#6B7280] transition-transform duration-200 ${
                        isOpen ? 'rotate-180 text-[#B91C1C]' : ''
                      }`}
                    />
                  </button>
                  <SmoothAccordion isOpen={isOpen}>
                    <p className="px-5 pb-4 text-sm leading-relaxed text-[#6B7280] max-w-3xl">
                      {item.definition}
                    </p>
                  </SmoothAccordion>
                </div>
              );
            })}
          </div>
        </SectionReveal>
      </div>
    </section>
  );
};

export default BatteryGuideSection;

'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Fan,
  Laptop,
  Lightbulb,
  Minus,
  Plus,
  Refrigerator,
  Snowflake,
  Tv,
  type LucideIcon,
} from 'lucide-react';
import { SectionReveal } from '@/components/motion/MotionPrimitives';

interface Appliance {
  id: string;
  name: string;
  watts: number;
  Icon: LucideIcon;
}

const commonAppliances: Appliance[] = [
  { id: 'led_lights', name: 'LED Bulbs', watts: 10, Icon: Lightbulb },
  { id: 'fans', name: 'Ceiling Fans', watts: 75, Icon: Fan },
  { id: 'tv', name: 'Smart TV & Decoder', watts: 120, Icon: Tv },
  { id: 'fridge', name: 'Inverter Refrigerator', watts: 250, Icon: Refrigerator },
  { id: 'laptops', name: 'Laptops & Routers', watts: 80, Icon: Laptop },
  { id: 'freezer', name: 'Deep Freezer', watts: 350, Icon: Snowflake },
];

export const BatteryCalculator: React.FC = () => {
  const [quantities, setQuantities] = useState<Record<string, number>>({
    led_lights: 6,
    fans: 2,
    tv: 1,
    fridge: 1,
    laptops: 2,
    freezer: 0,
  });
  const [backupHours, setBackupHours] = useState<number>(8);

  const updateQty = (id: string, delta: number) => {
    setQuantities((prev) => ({
      ...prev,
      [id]: Math.max(0, (prev[id] || 0) + delta),
    }));
  };

  const totalWatts = commonAppliances.reduce(
    (sum, app) => sum + (quantities[app.id] || 0) * app.watts,
    0
  );

  const requiredInverterVa = Math.ceil((totalWatts * 1.35) / 500) * 500;
  const inverterRatingKva = Math.max(1, requiredInverterVa / 1000).toFixed(1);
  const totalEnergyWh = totalWatts * backupHours;
  const systemVoltage = totalWatts > 1500 ? 48 : 24;
  const batteryAhNeeded = totalWatts > 0 ? Math.round(totalEnergyWh / (systemVoltage * 0.85)) : 0;
  const batteryKwh = (totalEnergyWh / 1000).toFixed(1);

  const enquirySummary = `Power sizing estimate: ${totalWatts}W load, ${backupHours}h runtime (${batteryKwh} kWh) — ${systemVoltage}V ~${batteryAhNeeded}Ah LiFePO4 & ${inverterRatingKva} kVA Pure Sine Wave inverter.`;

  return (
    <section
      id="battery-calculator"
      className="scroll-mt-20 border-t border-slate-700/60 bg-[#1E293B] py-16 text-white sm:py-20"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionReveal className="max-w-2xl">
          <p className="text-xs font-semibold text-[#6BE89F]">Power Sizing Tool</p>
          <h2 className="mt-1.5 text-balance text-2xl font-bold tracking-tight text-white sm:text-3xl">
            Battery &amp; inverter load calculator
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Select your essential appliances and target backup runtime to estimate battery bank
            capacity and inverter headroom before sending an enquiry.
          </p>
        </SectionReveal>

        <div className="mt-10 grid grid-cols-1 items-start gap-8 lg:grid-cols-12">
          {/* Appliance selection */}
          <SectionReveal
            delay={0.05}
            className="lg:col-span-7 rounded-xl border border-slate-700/80 bg-[#0F172A]/60 p-5 sm:p-6"
          >
            <h3 className="text-sm font-semibold text-slate-200 mb-4">
              01. Active appliances during outage
            </h3>

            <div className="divide-y divide-slate-800">
              {commonAppliances.map(({ id, name, watts, Icon }) => {
                const count = quantities[id] || 0;
                return (
                  <div
                    key={id}
                    className="flex items-center justify-between gap-4 py-3.5 first:pt-1 last:pb-1"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-[#6BE89F]">
                        <Icon className="h-4 w-4" strokeWidth={1.8} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate text-sm font-medium text-white">{name}</div>
                        <div className="font-mono text-xs text-slate-400 tabular-nums">
                          {watts}W each{count > 0 ? ` · ${count * watts}W total` : ''}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-1 shrink-0">
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => updateQty(id, -1)}
                        disabled={count === 0}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-white disabled:opacity-35 cursor-pointer disabled:cursor-not-allowed"
                        aria-label={`Decrease ${name}`}
                      >
                        <Minus className="h-3.5 w-3.5" />
                      </motion.button>
                      <span className="w-7 text-center font-mono text-sm font-semibold text-white tabular-nums">
                        {count}
                      </span>
                      <motion.button
                        type="button"
                        whileTap={{ scale: 0.92 }}
                        onClick={() => updateQty(id, 1)}
                        className="flex h-8 w-8 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-white cursor-pointer"
                        aria-label={`Increase ${name}`}
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </motion.button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Runtime slider */}
            <div className="mt-6 border-t border-slate-800 pt-6">
              <div className="mb-3 flex items-center justify-between gap-2">
                <label htmlFor="backup-runtime" className="text-sm font-semibold text-slate-200">
                  02. Desired continuous runtime
                </label>
                <span className="font-mono text-sm font-bold text-[#2ECC71] tabular-nums">
                  {backupHours} {backupHours === 1 ? 'hour' : 'hours'}
                </span>
              </div>
              <input
                id="backup-runtime"
                type="range"
                min="2"
                max="24"
                step="1"
                value={backupHours}
                onChange={(e) => setBackupHours(Number(e.target.value))}
                className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-slate-700 accent-[#2ECC71]"
              />
              <div className="mt-2 flex justify-between font-mono text-[11px] text-slate-400">
                <span>2 hrs</span>
                <span>8 hrs overnight</span>
                <span>24 hrs full day</span>
              </div>
            </div>
          </SectionReveal>

          {/* Summary panel */}
          <SectionReveal
            delay={0.12}
            className="lg:col-span-5 rounded-xl border border-[#2ECC71]/35 bg-[#0F172A] p-6 sm:p-7"
          >
            <p className="text-xs font-semibold text-[#6BE89F]">Estimated Configuration</p>
            <h3 className="mt-1 text-lg font-bold text-white">Recommended system sizing</h3>

            <div className="mt-6 grid grid-cols-2 gap-4 border-y border-slate-800 py-5">
              <div>
                <p className="text-xs text-slate-400">Concurrent Load</p>
                <p className="mt-1 font-mono text-2xl font-bold text-white tabular-nums">
                  {totalWatts}
                  <span className="ml-1 text-xs font-medium text-slate-400">W</span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-400">Energy Required</p>
                <p className="mt-1 font-mono text-2xl font-bold text-[#2ECC71] tabular-nums">
                  {batteryKwh}
                  <span className="ml-1 text-xs font-medium text-slate-400">kWh</span>
                </p>
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-4">
                <p className="text-xs font-medium text-[#6BE89F]">Optimal Battery Bank</p>
                <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                  {systemVoltage}V · ~{batteryAhNeeded}Ah LiFePO4
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Sized for {backupHours} hours runtime at 85% usable depth of discharge.
                </p>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-900/90 p-4">
                <p className="text-xs font-medium text-slate-400">Recommended Inverter</p>
                <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                  {inverterRatingKva} kVA / {systemVoltage}V
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  Pure sine wave output including 35% surge headroom for compressor and fan starts.
                </p>
              </div>
            </div>

            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href="/products"
                className="group flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#2ECC71] px-4 text-sm font-bold text-[#0F172A] transition-colors hover:bg-[#6BE89F] active:scale-[0.985]"
              >
                <span>Browse Matching Equipment</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link
                href={`/contact?product=${encodeURIComponent(enquirySummary)}`}
                className="flex h-11 w-full items-center justify-center rounded-lg border border-slate-700 text-xs font-semibold text-slate-200 transition-colors hover:border-[#2ECC71] hover:text-white"
              >
                Send This Estimate to Sales Desk
              </Link>
            </div>
          </SectionReveal>
        </div>
      </div>
    </section>
  );
};

export default BatteryCalculator;

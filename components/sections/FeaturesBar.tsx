'use client';

import React from 'react';
import { motion } from 'motion/react';
import { FileSpreadsheet, MessageSquareText, PhoneCall, ShieldCheck } from 'lucide-react';
import { EASE_OUT_EXPO } from '@/components/motion/MotionPrimitives';

const trustFeatures = [
  {
    Icon: ShieldCheck,
    title: 'Certified Electrical Standards',
    subtitle: 'Authentic equipment specified for residential & commercial projects',
  },
  {
    Icon: FileSpreadsheet,
    title: 'SKU & Spec Transparency',
    subtitle: 'Verified SKU references, technical details, and stock status',
  },
  {
    Icon: MessageSquareText,
    title: 'Direct Owner Enquiries',
    subtitle: 'Pre-filled Email, Phone, WhatsApp, and Telegram product requests',
  },
  {
    Icon: PhoneCall,
    title: 'Technical Consultation',
    subtitle: 'Direct support for contractor rates, lead times, and bulk quotes',
  },
];

const FeaturesBar: React.FC = () => (
  <section className="border-b border-[#D8EAD8] bg-white">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 divide-y divide-[#E7F0E7] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        {trustFeatures.map(({ Icon, title, subtitle }, i) => (
          <motion.div
            key={title}
            initial={{ y: 10 }}
            whileInView={{ y: 0 }}
            viewport={{ once: true, amount: 'some' }}
            transition={{ duration: 0.38, delay: i * 0.04, ease: EASE_OUT_EXPO }}
            className="flex items-start gap-3.5 py-6 sm:px-5 first:sm:pl-0 last:sm:pr-0"
          >
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#F4FAF3] text-[#25A85D] border border-[#D8EAD8]">
              <Icon className="h-5 w-5" strokeWidth={1.8} />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-[#111827] leading-snug">{title}</h2>
              <p className="mt-1 text-xs leading-relaxed text-[#6B7280]">{subtitle}</p>
            </div>
          </motion.div>
        ))}
      </div>
    </div>
  </section>
);

export default FeaturesBar;

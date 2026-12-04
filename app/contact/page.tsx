import React from 'react';
import Link from 'next/link';
import BusinessInfo from '@/components/contact/BusinessInfo';
import WhatsAppCTA from '@/components/contact/WhatsAppCTA';
import { WhatsAppButton } from '@/components/contact/WhatsAppButton';
import { CallButton } from '@/components/contact/CallButton';

export const dynamic = 'force-dynamic';

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-[#F7FBF7]">
      <div className="border-b border-slate-700/60 bg-[#1E293B] py-12 sm:py-16">
        <div className="mx-auto max-w-7xl px-4 text-center sm:px-6 lg:px-8">
          <p className="text-xs font-semibold text-[#6BE89F]">Direct Sales &amp; Technical Desk</p>
          <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Product &amp; Sales Enquiries
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-slate-300">
            Reach our team directly on WhatsApp or by phone for current availability, pricing,
            warranty coverage, and delivery options—no account required.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-[#6B7280]">
          <Link href="/" className="transition-colors hover:text-[#25A85D]">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#111827]">Contact</span>
        </nav>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <div className="rounded-xl border border-[#D8EAD8] bg-white p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-semibold text-[#25A85D]">Speak With a Specialist</p>
                <h2 className="mt-1 text-2xl font-bold tracking-tight text-[#111827]">
                  How would you like to reach us?
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
                  Start a WhatsApp chat for quick product quotes, photo confirmations, and bulk
                  lists, or call our desk directly to speak with a sales engineer.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="flex flex-col justify-between rounded-xl border border-[#D8EAD8] bg-[#F7FBF7] p-5 space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#25A85D]">Primary Channel</p>
                    <h3 className="text-base font-bold text-[#111827]">WhatsApp Inquiry</h3>
                    <p className="text-xs leading-relaxed text-[#6B7280]">
                      Best for checking live stock, requesting prices, confirming warranty terms,
                      and arranging delivery.
                    </p>
                  </div>
                  <WhatsAppButton label="WhatsApp Us" size="md" variant="primary" fullWidth />
                </div>

                <div className="flex flex-col justify-between rounded-xl border border-[#D8EAD8] bg-white p-5 space-y-4">
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[#6B7280]">Secondary Channel</p>
                    <h3 className="text-base font-bold text-[#111827]">Direct Phone Call</h3>
                    <p className="text-xs leading-relaxed text-[#6B7280]">
                      Speak immediately with our store desk for urgent replacements, sizing advice,
                      or same-day pickup.
                    </p>
                  </div>
                  <CallButton label="Call Now" showNumber size="md" variant="outline" fullWidth />
                </div>
              </div>

              <div className="border-t border-[#E7F0E7] pt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-[#6B7280]">
                <p>
                  Looking for a specific battery, switch, or accessory? Open any product page to
                  send its name, SKU, and link automatically via WhatsApp.
                </p>
                <Link
                  href="/products"
                  className="font-semibold text-[#25A85D] hover:text-[#1B8247] hover:underline whitespace-nowrap"
                >
                  Browse Catalogue →
                </Link>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-5">
            <WhatsAppCTA />
            <BusinessInfo />
          </div>
        </div>
      </div>
    </div>
  );
}

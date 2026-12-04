import React, { Suspense } from 'react';
import Link from 'next/link';
import ContactForm from '@/components/contact/ContactForm';
import BusinessInfo from '@/components/contact/BusinessInfo';
import WhatsAppCTA from '@/components/contact/WhatsAppCTA';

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
            Enquire directly about product availability, wholesale pricing, technical datasheets,
            or project quotations—no account required.
          </p>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-6 pb-16 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 flex items-center gap-2 text-xs text-[#6B7280]">
          <Link href="/" className="transition-colors hover:text-[#25A85D]">
            Home
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-[#111827]">Enquire</span>
        </nav>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <Suspense
              fallback={
                <div className="rounded-xl border border-[#D8EAD8] bg-white p-6 text-sm text-[#6B7280]">
                  Loading enquiry form...
                </div>
              }
            >
              <ContactForm />
            </Suspense>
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

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const PromoBanner: React.FC = () => (
  <section className="bg-[#F7FBF7] py-12">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-slate-700/60 bg-[#1E293B] p-8 sm:p-10">
          <div>
            <p className="text-xs font-semibold text-[#6BE89F]">Trade &amp; Bulk Supply</p>
            <h3 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">
              Commercial Project Quotations
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-slate-300">
              Submit your bill of quantities or SKU list directly to our sales desk for availability
              confirmation and contractor pricing.
            </p>
          </div>
          <Link
            href="/contact"
            className="group mt-6 inline-flex h-11 w-fit items-center gap-2 rounded-lg bg-[#2ECC71] px-5 text-sm font-bold text-[#0F172A] transition-colors hover:bg-[#6BE89F]"
          >
            <span>Request Quotation</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-[#D8EAD8] bg-white p-8 sm:p-10">
          <div>
            <p className="text-xs font-semibold text-[#25A85D]">Live Inventory</p>
            <h3 className="mt-2 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
              Full Switchgear &amp; Accessories Range
            </h3>
            <p className="mt-2 max-w-md text-sm leading-relaxed text-[#6B7280]">
              Explore MCCB circuit protection, distribution boards, modular switches, and floor
              sockets with verified SKU references.
            </p>
          </div>
          <Link
            href="/products"
            className="group mt-6 inline-flex h-11 w-fit items-center gap-2 rounded-lg border border-[#D8EAD8] bg-[#F7FBF7] px-5 text-sm font-semibold text-[#111827] transition-colors hover:border-[#25A85D] hover:bg-[#F4FAF3]"
          >
            <span>Browse Catalogue</span>
            <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </div>
  </section>
);

export default PromoBanner;

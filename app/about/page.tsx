import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowRight, CheckCircle2, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { fetchProducts } from '@/features/products/actions/get-products';
import { getBusinessContactConfig } from '@/lib/config/business-contact';
import { SectionReveal } from '@/components/motion/MotionPrimitives';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'About — JavaL Electrical & Power Systems Catalogue',
  description:
    'Learn about our electrical, switchgear, distribution board, and power backup product catalogue and how to submit direct trade enquiries.',
};

const capabilities = [
  'Direct specification and SKU lookup synced with our live inventory database.',
  'Curated electrical switchgear, circuit protection, sockets, distribution boards, and accessories.',
  'Built-in battery and inverter load calculator to estimate runtime before requesting a quote.',
  'Manual, human-reviewed quotation flow via Email, Phone, WhatsApp, or Telegram—no account required.',
];

export default async function AboutPage() {
  const [{ product: products = [] }, contact] = await Promise.all([
    fetchProducts(),
    Promise.resolve(getBusinessContactConfig()),
  ]);

  const categoryMap = new Map<string, number>();
  const brands = new Set<string>();
  for (const item of products) {
    if (item.category?.trim()) {
      const cat = item.category.trim();
      categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + 1);
    }
    if (item.brand?.trim()) {
      brands.add(item.brand.trim());
    }
  }

  const categoryRows = Array.from(categoryMap.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="min-h-screen bg-[#F7FBF7]">
      {/* Hero Banner */}
      <section className="border-b border-slate-700/60 bg-[#1E293B] py-14 text-white sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <nav aria-label="Breadcrumb" className="mb-5 flex items-center gap-2 text-xs text-slate-400">
            <Link href="/" className="transition-colors hover:text-[#6BE89F]">
              Home
            </Link>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-white">About</span>
          </nav>

          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-xs font-semibold text-[#6BE89F]">About {contact.businessName}</p>
              <h1 className="mt-2 text-balance text-3xl font-bold tracking-tight text-white sm:text-5xl leading-tight">
                Reliable electrical &amp; power hardware, direct from our sales desk.
              </h1>
              <p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                {contact.businessName} operates as a dedicated product catalogue and direct trade
                enquiry platform. We help electrical engineers, contractors, facility managers, and
                individual buyers confirm exact SKU specifications and availability before ordering.
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <Link
                  href="/products"
                  className="group inline-flex h-12 items-center gap-2 rounded-lg bg-[#2ECC71] px-6 text-sm font-bold text-[#0F172A] transition-colors hover:bg-[#6BE89F]"
                >
                  <span>Explore Catalogue</span>
                  <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5" />
                </Link>
                <Link
                  href="/contact"
                  className="inline-flex h-12 items-center rounded-lg border border-slate-500/80 px-6 text-sm font-semibold text-white transition-colors hover:border-[#2ECC71] hover:bg-slate-800"
                >
                  Contact Sales Desk
                </Link>
              </div>
            </div>

            <div className="relative min-h-[240px] overflow-hidden rounded-xl border border-slate-700/80 bg-[#0F172A] lg:col-span-5">
              <Image
                src="/images/generated/category_protection_mccb_1790629206361.jpg"
                alt="Electrical circuit protection and distribution equipment"
                fill
                sizes="(max-width: 1024px) 100vw, 42vw"
                className="object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0F172A]/75 via-transparent to-transparent" />
            </div>
          </div>
        </div>
      </section>

      {/* Live Inventory Metrics */}
      {products.length > 0 && (
        <section className="border-b border-[#D8EAD8] bg-white py-10">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-3">
              <div>
                <p className="text-xs font-medium text-[#6B7280]">Catalogue Products</p>
                <p className="mt-1 font-mono text-3xl font-bold text-[#111827] tabular-nums">
                  {products.length.toLocaleString()}
                </p>
                <p className="mt-0.5 text-xs text-[#6B7280]">Active records in live database</p>
              </div>
              <div className="sm:border-l sm:border-[#D8EAD8] sm:pl-6">
                <p className="text-xs font-medium text-[#6B7280]">Categories</p>
                <p className="mt-1 font-mono text-3xl font-bold text-[#111827] tabular-nums">
                  {categoryRows.length}
                </p>
                <p className="mt-0.5 text-xs text-[#6B7280]">Across switchgear, panels &amp; accessories</p>
              </div>
              <div className="sm:border-l sm:border-[#D8EAD8] sm:pl-6">
                <p className="text-xs font-medium text-[#6B7280]">Brands Listed</p>
                <p className="mt-1 font-mono text-3xl font-bold text-[#111827] tabular-nums">
                  {brands.size}
                </p>
                <p className="mt-0.5 text-xs text-[#6B7280]">Verified manufacturer references</p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Main Content */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
            <SectionReveal className="space-y-6 lg:col-span-6">
              <div>
                <p className="text-xs font-semibold text-[#25A85D]">Our Approach</p>
                <h2 className="mt-1.5 text-2xl font-bold tracking-tight text-[#111827] sm:text-3xl">
                  Built for direct trade enquiries, not guesswork.
                </h2>
              </div>
              <p className="text-sm leading-relaxed text-[#475569]">
                Electrical installations and backup power systems require accurate component
                matching, verified stock confirmation, and flexible bulk pricing. Instead of online
                checkout carts, every product in our catalogue connects directly to our team with
                its exact product name, SKU, and page link pre-filled.
              </p>

              <ul className="space-y-3 pt-1">
                {capabilities.map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm text-[#1E293B]">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#25A85D]" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {(contact.businessAddress || contact.businessHours) && (
                <div className="rounded-xl border border-[#D8EAD8] bg-white p-5 space-y-2 text-sm">
                  {contact.businessAddress && (
                    <div>
                      <span className="text-xs text-[#6B7280] block">Showroom Address</span>
                      <span className="font-semibold text-[#111827]">
                        {contact.businessAddress}
                      </span>
                    </div>
                  )}
                  {contact.businessHours && (
                    <div>
                      <span className="text-xs text-[#6B7280] block">Business Hours</span>
                      <span className="font-semibold text-[#111827]">{contact.businessHours}</span>
                    </div>
                  )}
                </div>
              )}
            </SectionReveal>

            {/* Real Live Category Coverage Table */}
            <SectionReveal delay={0.08} className="lg:col-span-6">
              <div className="overflow-hidden rounded-xl border border-[#D8EAD8] bg-white">
                <div className="border-b border-[#D8EAD8] bg-[#F4FAF3] px-5 py-4">
                  <h3 className="text-sm font-bold text-[#111827]">Live Catalogue Coverage</h3>
                  <p className="mt-0.5 text-xs text-[#6B7280]">
                    Current product counts grouped directly from PostgreSQL.
                  </p>
                </div>
                <div className="divide-y divide-[#E7F0E7]">
                  {categoryRows.map((row) => (
                    <Link
                      key={row.name}
                      href={`/products?category=${encodeURIComponent(row.name)}`}
                      className="group flex items-center justify-between px-5 py-3.5 text-sm transition-colors hover:bg-[#F7FBF7]"
                    >
                      <span className="font-medium text-[#111827] group-hover:text-[#25A85D] transition-colors">
                        {row.name}
                      </span>
                      <span className="flex items-center gap-2 font-mono text-xs text-[#6B7280] tabular-nums">
                        <span>{row.count.toLocaleString()} items</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5 text-[#25A85D]" />
                      </span>
                    </Link>
                  ))}
                </div>
              </div>

              {/* Direct Channels */}
              <div className="mt-6 flex flex-wrap items-center gap-2.5">
                {contact.whatsapp && (
                  <a
                    href={`https://wa.me/${contact.whatsapp}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#25A85D] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#1B8247]"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>WhatsApp</span>
                  </a>
                )}
                {contact.telegram && (
                  <a
                    href={`https://t.me/${contact.telegram}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#0088cc] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0070a8]"
                  >
                    <Send className="h-4 w-4" />
                    <span>Telegram</span>
                  </a>
                )}
                {contact.email && (
                  <a
                    href={`mailto:${contact.email}`}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D8EAD8] bg-white px-4 text-xs font-semibold text-[#111827] transition-colors hover:border-[#25A85D]"
                  >
                    <Mail className="h-4 w-4 text-[#25A85D]" />
                    <span>Email Us</span>
                  </a>
                )}
                {contact.phone && (
                  <a
                    href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}
                    className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#D8EAD8] bg-white px-4 text-xs font-semibold text-[#111827] transition-colors hover:border-[#25A85D]"
                  >
                    <Phone className="h-4 w-4 text-[#25A85D]" />
                    <span>{contact.phone}</span>
                  </a>
                )}
              </div>
            </SectionReveal>
          </div>
        </div>
      </section>
    </div>
  );
}

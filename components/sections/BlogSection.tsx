import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

const guides = [
  {
    id: 'guide-1',
    category: 'Circuit Protection',
    title: 'Selecting the Right MCCB & Distribution Board Capacity',
    excerpt:
      'Match breaking capacity, pole count, and enclosure IP ratings to commercial and residential installations.',
    href: '/products?category=MCCB%20%26%20Protection',
  },
  {
    id: 'guide-2',
    category: 'Wiring Accessories',
    title: 'Modular Switches, Sockets & Cover Plate Compatibility',
    excerpt:
      'Browse switches, sockets, dimmers, and mounting boxes across standard architectural finishes.',
    href: '/products?category=Switches',
  },
  {
    id: 'guide-3',
    category: 'Power Backup',
    title: 'Sizing Lithium Battery Banks for Inverter Systems',
    excerpt:
      'Estimate daily watt-hours and inverter surge load before requesting a formal equipment quote.',
    href: '/#battery-calculator',
  },
];

const BlogSection: React.FC = () => (
  <section className="border-t border-slate-700/60 bg-[#1E293B] py-16">
    <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#6BE89F]">Specification Library</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">
            Technical reference guides
          </h2>
        </div>
        <Link
          href="/products"
          className="group inline-flex items-center gap-1.5 text-xs font-semibold text-[#6BE89F] hover:text-white transition-colors"
        >
          <span>Browse catalogue</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {guides.map((guide) => (
          <Link
            key={guide.id}
            href={guide.href}
            className="group flex flex-col justify-between gap-3 rounded-xl border border-slate-700/80 bg-[#0F172A]/70 p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-[#2ECC71]"
          >
            <div>
              <span className="text-xs font-semibold text-[#6BE89F]">{guide.category}</span>
              <h3 className="mt-2 text-base font-semibold leading-snug text-white group-hover:text-[#6BE89F] transition-colors">
                {guide.title}
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{guide.excerpt}</p>
            </div>
            <span className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-white group-hover:text-[#2ECC71] transition-colors">
              <span>Explore section</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
            </span>
          </Link>
        ))}
      </div>
    </div>
  </section>
);

export default BlogSection;

'use client';

import React from 'react';
import Link from 'next/link';
import { Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';

export interface FooterCategoryItem {
  name: string;
}

const DEFAULT_FOOTER_CATEGORIES = [
  'Accessories',
  'Switches',
  'MCCB & Protection',
  'Distribution Boards',
  'Sockets',
  'Data Accessories',
];

const companyLinks = [
  { label: 'Home', href: '/' },
  { label: 'All Products', href: '/products' },
  { label: 'Power Solutions', href: '/#power-solutions' },
  { label: 'Brands', href: '/#brands' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact', href: '/contact' },
  { label: 'Admin Portal', href: '/admin?tab=excel' },
];

const Footer: React.FC<{ categories?: FooterCategoryItem[] }> = ({ categories }) => {
  const contact = useBusinessContact();
  const categoryNames =
    categories && categories.length > 0
      ? categories.slice(0, 6).map((c) => c.name)
      : DEFAULT_FOOTER_CATEGORIES;

  const hasDirectChannels = Boolean(
    contact.email || contact.phone || contact.whatsapp || contact.telegram
  );

  return (
    <footer className="bg-[#1E293B] text-slate-300">
      <div className="mx-auto max-w-7xl px-4 pt-20 pb-12 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-12 sm:grid-cols-2 lg:grid-cols-12">
          {/* Brand Description */}
          <div className="lg:col-span-4 space-y-4">
            <Link href="/" className="inline-flex items-baseline w-fit">
              <span className="text-2xl font-extrabold tracking-tight text-white">Jav</span>
              <span className="text-2xl font-extrabold tracking-tight text-[#2ECC71]">aL</span>
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-slate-400">
              {contact.businessName} — Batteries, electrical switchgear, circuit protection,
              distribution boards, and backup power solutions. Browse our live product catalogue
              and enquire directly with our team.
            </p>
            {contact.businessAddress && (
              <p className="text-xs leading-relaxed text-slate-400">{contact.businessAddress}</p>
            )}
            {contact.businessHours && (
              <p className="text-xs text-slate-500">{contact.businessHours}</p>
            )}
          </div>

          {/* Product Categories */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-white">
              Categories
            </h4>
            <ul className="space-y-3 text-sm text-slate-400">
              {categoryNames.map((name) => (
                <li key={name}>
                  <Link
                    href={`/products?category=${encodeURIComponent(name)}`}
                    className="transition-colors duration-150 hover:text-[#2ECC71]"
                  >
                    {name}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Company & Navigation */}
          <div className="lg:col-span-2 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-white">
              Company
            </h4>
            <ul className="space-y-3 text-sm text-slate-400">
              {companyLinks.map((link) => (
                <li key={link.label}>
                  <Link
                    href={link.href}
                    className="transition-colors duration-150 hover:text-[#2ECC71]"
                  >
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Direct Contact Channels */}
          <div className="lg:col-span-3 space-y-4">
            <h4 className="text-xs font-semibold uppercase tracking-[0.12em] text-white">
              Get in Touch
            </h4>
            {hasDirectChannels ? (
              <ul className="space-y-3 text-sm text-slate-300">
                {contact.phone && (
                  <li>
                    <a
                      href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}
                      className="inline-flex items-center gap-2.5 transition-colors hover:text-[#2ECC71]"
                    >
                      <Phone className="h-4 w-4 text-[#2ECC71] shrink-0" />
                      <span>{contact.phone}</span>
                    </a>
                  </li>
                )}
                {contact.email && (
                  <li>
                    <a
                      href={`mailto:${contact.email}`}
                      className="inline-flex items-center gap-2.5 transition-colors hover:text-[#2ECC71] break-all"
                    >
                      <Mail className="h-4 w-4 text-[#2ECC71] shrink-0" />
                      <span>{contact.email}</span>
                    </a>
                  </li>
                )}
                {contact.whatsapp && (
                  <li>
                    <a
                      href={`https://wa.me/${contact.whatsapp}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2.5 transition-colors hover:text-[#2ECC71]"
                    >
                      <MessageCircle className="h-4 w-4 text-[#2ECC71] shrink-0" />
                      <span>WhatsApp</span>
                    </a>
                  </li>
                )}
                {contact.telegram && (
                  <li>
                    <a
                      href={`https://t.me/${contact.telegram}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2.5 transition-colors hover:text-[#2ECC71]"
                    >
                      <Send className="h-4 w-4 text-[#2ECC71] shrink-0" />
                      <span>Telegram</span>
                    </a>
                  </li>
                )}
              </ul>
            ) : (
              <p className="text-sm text-slate-400">
                Visit our{' '}
                <Link href="/contact" className="text-[#2ECC71] hover:underline">
                  contact page
                </Link>{' '}
                to reach our team directly.
              </p>
            )}
          </div>
        </div>

        <div className="mt-16 flex flex-col items-start justify-between gap-4 border-t border-slate-700/60 pt-8 text-xs text-slate-500 sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {contact.businessName}. All rights reserved.
          </p>
          <p>Direct Product Catalogue &amp; Enquiry Platform</p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;

'use client';

import React, { useMemo } from 'react';
import { usePathname } from 'next/navigation';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import {
  buildGeneralWhatsAppMessage,
  buildWhatsAppLink,
} from '@/lib/config/business-contact';
import { WhatsAppIcon } from './WhatsAppButton';

export const FloatingWhatsAppButton: React.FC = () => {
  const contact = useBusinessContact();
  const pathname = usePathname();

  const href = useMemo(() => {
    if (!contact.whatsapp) return null;
    const message = buildGeneralWhatsAppMessage(contact.businessName);
    return buildWhatsAppLink(contact.whatsapp, message);
  }, [contact.whatsapp, contact.businessName]);

  // Hide on admin routes or when WhatsApp is not configured
  if (!href || pathname?.startsWith('/admin')) return null;

  // Lift above the sticky mobile action bar on product detail pages
  const isProductDetailPage = Boolean(
    pathname && pathname.startsWith('/products/') && pathname !== '/products/'
  );

  return (
    <div
      className={`fixed right-4 z-40 sm:right-6 pb-[env(safe-area-inset-bottom)] ${
        isProductDetailPage ? 'bottom-20 lg:bottom-6' : 'bottom-5 sm:bottom-6'
      }`}
    >
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Chat with ${contact.businessName} on WhatsApp`}
        className="group inline-flex h-13 items-center gap-2.5 rounded-full bg-[#B91C1C] px-4 text-sm font-semibold text-white shadow-[0_12px_30px_-8px_rgba(153, 27, 27,0.55)] ring-1 ring-white/20 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-[#991B1B] hover:shadow-[0_16px_36px_-8px_rgba(153, 27, 27,0.65)] active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2 sm:h-14 sm:px-5"
      >
        <WhatsAppIcon className="h-5 w-5 shrink-0 transition-transform duration-200 group-hover:scale-110 sm:h-[22px] sm:w-[22px]" />
        <span className="hidden sm:inline">WhatsApp Us</span>
      </a>
    </div>
  );
};

export default FloatingWhatsAppButton;

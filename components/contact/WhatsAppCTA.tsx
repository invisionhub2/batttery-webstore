'use client';

import React from 'react';
import { MessageCircle, Phone, Send } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';

interface WhatsAppCTAProps {
  message?: string;
}

const WhatsAppCTA: React.FC<WhatsAppCTAProps> = ({
  message = "Hello, I'd like to enquire about products from your catalogue.",
}) => {
  const contact = useBusinessContact();

  if (!contact.whatsapp && !contact.telegram && !contact.phone) {
    return null;
  }

  return (
    <div className="rounded-xl bg-[#1E293B] p-6 text-center space-y-3 border border-slate-700/60">
      <h3 className="text-base font-bold text-white">Instant Messaging &amp; Calls</h3>
      <p className="text-xs leading-relaxed text-slate-300">
        Reach {contact.businessName} directly for stock verification, pricing, and quotations.
      </p>

      <div className="flex flex-col gap-2.5 pt-2">
        {contact.whatsapp && (
          <a
            href={`https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#2ECC71] px-4 text-sm font-bold text-[#0F172A] transition-colors hover:bg-[#6BE89F]"
          >
            <MessageCircle className="h-4 w-4" />
            <span>Chat on WhatsApp</span>
          </a>
        )}

        {contact.telegram && (
          <a
            href={`https://t.me/${contact.telegram}?text=${encodeURIComponent(message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#0088cc] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0070a8]"
          >
            <Send className="h-4 w-4" />
            <span>Message on Telegram</span>
          </a>
        )}

        {contact.phone && (
          <a
            href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-slate-600 bg-slate-800/80 px-4 text-sm font-semibold text-white transition-colors hover:border-[#2ECC71]"
          >
            <Phone className="h-4 w-4 text-[#6BE89F]" />
            <span>Call {contact.phone}</span>
          </a>
        )}
      </div>
    </div>
  );
};

export default WhatsAppCTA;

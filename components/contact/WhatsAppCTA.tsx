'use client';

import React from 'react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import { WhatsAppButton } from './WhatsAppButton';
import { CallButton } from './CallButton';
import { buildTelLink } from '@/lib/config/business-contact';

interface WhatsAppCTAProps {
  message?: string;
}

const WhatsAppCTA: React.FC<WhatsAppCTAProps> = ({ message }) => {
  const contact = useBusinessContact();
  const hasWhatsApp = Boolean(contact.whatsapp);
  const hasPhone = Boolean(buildTelLink(contact.phone));

  if (!hasWhatsApp && !hasPhone) {
    return null;
  }

  return (
    <div className="rounded-xl border border-slate-700/60 bg-[#1E293B] p-6 text-center space-y-3">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FCA5A5]">
        Fastest Response
      </p>
      <h3 className="text-base font-bold text-white">WhatsApp &amp; Direct Call</h3>
      <p className="text-xs leading-relaxed text-slate-300">
        Reach {contact.businessName} directly for stock verification, pricing, warranty details, and
        delivery options.
      </p>

      <div className="flex flex-col gap-2.5 pt-2">
        {hasWhatsApp && (
          <WhatsAppButton
            customMessage={message}
            label="WhatsApp Us"
            size="md"
            variant="bright"
            fullWidth
          />
        )}

        {hasPhone && (
          <CallButton
            label="Call Now"
            showNumber
            size="md"
            variant="dark-outline"
            fullWidth
          />
        )}
      </div>
    </div>
  );
};

export default WhatsAppCTA;

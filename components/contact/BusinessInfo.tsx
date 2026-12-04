'use client';

import React from 'react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';

const BusinessInfo: React.FC = () => {
  const contact = useBusinessContact();

  const items: Array<{
    label: string;
    value: string;
    href: string | null;
  }> = [
    ...(contact.phone
      ? [
          {
            label: 'Phone',
            value: contact.phone,
            href: `tel:${contact.phone.replace(/[^0-9+]/g, '')}`,
          },
        ]
      : []),
    ...(contact.email
      ? [
          {
            label: 'Email',
            value: contact.email,
            href: `mailto:${contact.email}`,
          },
        ]
      : []),
    ...(contact.whatsapp
      ? [
          {
            label: 'WhatsApp',
            value: `+${contact.whatsapp}`,
            href: `https://wa.me/${contact.whatsapp}`,
          },
        ]
      : []),
    ...(contact.telegram
      ? [
          {
            label: 'Telegram',
            value: `@${contact.telegram}`,
            href: `https://t.me/${contact.telegram}`,
          },
        ]
      : []),
    ...(contact.businessAddress
      ? [{ label: 'Address', value: contact.businessAddress, href: null }]
      : []),
    ...(contact.businessHours
      ? [{ label: 'Business Hours', value: contact.businessHours, href: null }]
      : []),
  ];

  return (
    <div className="rounded-xl border border-[#D8EAD8] bg-white p-6">
      <h2 className="text-base font-bold tracking-tight text-[#111827]">Contact Information</h2>
      <p className="mt-1 mb-5 text-xs text-[#6B7280]">
        Direct communication channels for {contact.businessName}.
      </p>

      {items.length > 0 ? (
        <div className="divide-y divide-[#E7F0E7]">
          {items.map((item) => (
            <div key={item.label} className="py-3 first:pt-0 last:pb-0">
              <p className="text-xs text-[#6B7280]">{item.label}</p>
              {item.href ? (
                <a
                  href={item.href}
                  target={item.href.startsWith('http') ? '_blank' : undefined}
                  rel={item.href.startsWith('http') ? 'noopener noreferrer' : undefined}
                  className="mt-0.5 block break-all text-sm font-semibold text-[#111827] transition-colors hover:text-[#25A85D]"
                >
                  {item.value}
                </a>
              ) : (
                <p className="mt-0.5 text-sm font-semibold text-[#111827]">{item.value}</p>
              )}
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs leading-relaxed text-[#6B7280]">
          Direct contact channels have not been configured in environment variables yet.
        </p>
      )}
    </div>
  );
};

export default BusinessInfo;

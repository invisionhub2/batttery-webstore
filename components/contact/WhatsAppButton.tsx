'use client';

import React, { useMemo, useSyncExternalStore } from 'react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import {
  buildGeneralWhatsAppMessage,
  buildProductUrl,
  buildProductWhatsAppMessage,
  buildWhatsAppLink,
  type ProductEnquiryContext,
} from '@/lib/config/business-contact';

const subscribeOrigin = () => () => {};
const getClientOrigin = () =>
  typeof window !== 'undefined' && window.location?.origin ? window.location.origin : undefined;
const getServerOrigin = () => undefined;

export const WhatsAppIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path d="M20.52 3.48A11.86 11.86 0 0 0 12.06 0C5.5 0 .16 5.34.16 11.9c0 2.1.55 4.15 1.59 5.95L0 24l6.33-1.66a11.87 11.87 0 0 0 5.73 1.46h.01c6.56 0 11.9-5.34 11.9-11.9 0-3.18-1.24-6.17-3.45-8.42ZM12.07 21.8h-.01a9.9 9.9 0 0 1-5.05-1.38l-.36-.22-3.76.99 1-3.66-.24-.38a9.87 9.87 0 0 1-1.51-5.25c0-5.46 4.45-9.9 9.92-9.9 2.65 0 5.14 1.03 7.01 2.91a9.84 9.84 0 0 1 2.9 7.01c0 5.46-4.45 9.88-9.9 9.88Zm5.43-7.42c-.3-.15-1.76-.87-2.04-.97-.27-.1-.47-.15-.67.15-.2.3-.77.97-.94 1.17-.17.2-.35.22-.65.07-.3-.15-1.26-.46-2.39-1.48-.88-.79-1.48-1.76-1.65-2.06-.17-.3-.02-.46.13-.61.13-.13.3-.35.45-.52.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.67-1.62-.92-2.22-.24-.58-.49-.5-.67-.51h-.57c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.48 0 1.46 1.07 2.87 1.21 3.07.15.2 2.1 3.2 5.08 4.49.71.31 1.26.49 1.69.63.71.23 1.36.2 1.87.12.57-.09 1.76-.72 2.01-1.41.25-.7.25-1.29.17-1.42-.07-.12-.27-.2-.57-.35Z" />
  </svg>
);

export interface WhatsAppButtonProps {
  product?: ProductEnquiryContext;
  customMessage?: string;
  customNote?: string;
  label?: string;
  size?: 'sm' | 'md' | 'lg';
  variant?: 'primary' | 'dark' | 'bright';
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

const SIZE_CLASSES: Record<NonNullable<WhatsAppButtonProps['size']>, string> = {
  sm: 'min-h-[40px] px-3.5 py-2 text-xs gap-1.5',
  md: 'min-h-[44px] px-4 py-2.5 text-sm gap-2',
  lg: 'min-h-[50px] px-6 py-3 text-sm gap-2.5',
};

const VARIANT_CLASSES: Record<NonNullable<WhatsAppButtonProps['variant']>, string> = {
  primary: 'bg-[#25A85D] text-white hover:bg-[#1B8247]',
  dark: 'bg-[#1E293B] text-white hover:bg-[#0F172A]',
  bright: 'bg-[#2ECC71] text-[#0F172A] hover:bg-[#25A85D] hover:text-white',
};

export const WhatsAppButton: React.FC<WhatsAppButtonProps> = ({
  product,
  customMessage,
  customNote,
  label = 'WhatsApp Us',
  size = 'md',
  variant = 'primary',
  fullWidth = false,
  className = '',
  ariaLabel,
  onClick,
}) => {
  const contact = useBusinessContact();
  const runtimeOrigin = useSyncExternalStore(subscribeOrigin, getClientOrigin, getServerOrigin);

  const href = useMemo(() => {
    if (!contact.whatsapp) return null;

    const message = customMessage
      ? customMessage
      : product
        ? buildProductWhatsAppMessage(
            product,
            contact.businessName,
            buildProductUrl(product, runtimeOrigin ?? contact.siteUrl),
            customNote
          )
        : buildGeneralWhatsAppMessage(contact.businessName);

    return buildWhatsAppLink(contact.whatsapp, message);
  }, [contact.whatsapp, contact.businessName, contact.siteUrl, customMessage, customNote, product, runtimeOrigin]);

  if (!href) return null;

  const computedAriaLabel =
    ariaLabel ??
    (product
      ? `Inquire about ${product.name} on WhatsApp`
      : `Chat with ${contact.businessName} on WhatsApp`);

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label={computedAriaLabel}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-150 ease-out active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2ECC71] focus-visible:ring-offset-2 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      <WhatsAppIcon
        className={`shrink-0 ${size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} ${
          variant === 'dark' ? 'text-[#2ECC71]' : ''
        }`}
      />
      <span>{label}</span>
    </a>
  );
};

export default WhatsAppButton;

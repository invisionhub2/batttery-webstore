'use client';

import React from 'react';
import { Phone } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import { buildTelLink, formatDisplayPhone } from '@/lib/config/business-contact';

export interface CallButtonProps {
  label?: string;
  showNumber?: boolean;
  size?: 'sm' | 'md' | 'lg' | 'icon';
  variant?: 'outline' | 'surface' | 'dark-outline';
  fullWidth?: boolean;
  className?: string;
  ariaLabel?: string;
  onClick?: (e: React.MouseEvent<HTMLAnchorElement>) => void;
}

const SIZE_CLASSES: Record<NonNullable<CallButtonProps['size']>, string> = {
  sm: 'min-h-[40px] px-3.5 py-2 text-xs gap-1.5',
  md: 'min-h-[44px] px-4 py-2.5 text-sm gap-2',
  lg: 'min-h-[50px] px-6 py-3 text-sm gap-2.5',
  icon: 'h-10 w-10 p-0',
};

const VARIANT_CLASSES: Record<NonNullable<CallButtonProps['variant']>, string> = {
  outline:
    'border border-[#E7DCDC] bg-[#FAF8F8] text-[#111827] hover:border-[#B91C1C] hover:bg-[#FEF2F2]',
  surface: 'bg-white text-[#1E293B] hover:bg-[#FAF8F8]',
  'dark-outline':
    'border border-slate-600 bg-slate-800/80 text-white hover:border-[#DC2626] hover:bg-slate-800',
};

export const CallButton: React.FC<CallButtonProps> = ({
  label = 'Call Now',
  showNumber = false,
  size = 'md',
  variant = 'outline',
  fullWidth = false,
  className = '',
  ariaLabel,
  onClick,
}) => {
  const contact = useBusinessContact();
  const href = buildTelLink(contact.phone);
  const displayPhone = formatDisplayPhone(contact.phone);

  if (!href || !displayPhone) return null;

  const computedLabel = showNumber ? `${label} · ${displayPhone}` : label;
  const computedAriaLabel = ariaLabel ?? `Call ${contact.businessName} at ${displayPhone}`;

  return (
    <a
      href={href}
      aria-label={computedAriaLabel}
      onClick={onClick}
      className={`inline-flex items-center justify-center rounded-lg font-semibold transition-all duration-150 ease-out active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#DC2626] focus-visible:ring-offset-2 ${SIZE_CLASSES[size]} ${VARIANT_CLASSES[variant]} ${fullWidth ? 'w-full' : ''} ${className}`}
    >
      <Phone
        className={`shrink-0 ${size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4'} ${
          variant === 'dark-outline' ? 'text-[#FCA5A5]' : 'text-[#B91C1C]'
        }`}
      />
      {size !== 'icon' && <span className="truncate">{computedLabel}</span>}
    </a>
  );
};

export default CallButton;

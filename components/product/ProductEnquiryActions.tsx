'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { Check, Copy } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import { WhatsAppButton } from '@/components/contact/WhatsAppButton';
import { CallButton } from '@/components/contact/CallButton';
import {
  buildProductUrl,
  buildProductWhatsAppMessage,
  buildTelLink,
  formatDisplayPhone,
  type ProductEnquiryContext,
} from '@/lib/config/business-contact';

const subscribeOrigin = () => () => {};
const getClientOrigin = () =>
  typeof window !== 'undefined' && window.location?.origin ? window.location.origin : undefined;
const getServerOrigin = () => undefined;

interface ProductEnquiryActionsProps {
  product: ProductEnquiryContext & { stockStatus?: string | null };
  compact?: boolean;
}

export const ProductEnquiryActions: React.FC<ProductEnquiryActionsProps> = ({
  product,
  compact = false,
}) => {
  const contact = useBusinessContact();
  const [customNote, setCustomNote] = useState('');
  const runtimeOrigin = useSyncExternalStore(subscribeOrigin, getClientOrigin, getServerOrigin);
  const [copied, setCopied] = useState(false);

  const productUrl = useMemo(
    () => buildProductUrl(product, runtimeOrigin ?? contact.siteUrl),
    [product, runtimeOrigin, contact.siteUrl]
  );

  const whatsappMessage = useMemo(
    () =>
      buildProductWhatsAppMessage(
        product,
        contact.businessName,
        productUrl,
        customNote
      ),
    [product, contact.businessName, productUrl, customNote]
  );

  const hasWhatsApp = Boolean(contact.whatsapp);
  const hasPhone = Boolean(buildTelLink(contact.phone));
  const displayPhone = formatDisplayPhone(contact.phone);
  const hasDirectChannel = hasWhatsApp || hasPhone;

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(whatsappMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      className={`rounded-xl border border-[#E7DCDC] bg-white ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } space-y-4`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#F1E8E8] pb-3.5">
        <div>
          <p className="text-xs font-semibold text-[#B91C1C]">Direct Sales &amp; Technical Desk</p>
          <h2 className="mt-0.5 text-base font-bold tracking-tight text-[#111827] sm:text-lg">
            Inquire About This Product
          </h2>
        </div>
        {product.sku && (
          <span className="font-mono text-xs text-[#6B7280] tabular-nums">
            SKU {product.sku}
          </span>
        )}
      </div>

      {/* Primary WhatsApp & Secondary Direct Call actions */}
      {hasDirectChannel ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {hasWhatsApp && (
            <WhatsAppButton
              product={product}
              customNote={customNote}
              label="WhatsApp Us"
              size="lg"
              variant="primary"
              fullWidth
            />
          )}
          {hasPhone && (
            <CallButton
              label="Call Now"
              size="lg"
              variant="outline"
              fullWidth
            />
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-[#E7DCDC] bg-[#F6F2F2] p-4 text-xs text-[#1E293B] space-y-2">
          <p className="font-medium">
            Direct WhatsApp and phone lines are currently unavailable. Visit our contact page to
            reach our team.
          </p>
          <Link
            href={`/contact?product=${encodeURIComponent(product.name)}&sku=${encodeURIComponent(
              product.sku || ''
            )}&url=${encodeURIComponent(productUrl)}`}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#B91C1C] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#991B1B]"
          >
            Visit Contact Page →
          </Link>
        </div>
      )}

      {displayPhone && (
        <p className="text-xs text-[#6B7280]">
          Ask for current availability, pricing, warranty, and delivery options. Direct line:{' '}
          <a
            href={buildTelLink(contact.phone) ?? undefined}
            className="font-semibold text-[#111827] transition-colors hover:text-[#B91C1C]"
          >
            {displayPhone}
          </a>
        </p>
      )}

      {/* Optional customer note appended to the prefilled WhatsApp message */}
      <div>
        <label
          htmlFor={`enquiry-note-${product.id}`}
          className="mb-1.5 block text-xs font-semibold text-[#111827]"
        >
          Optional Note (Quantity, Delivery Location, or Specs)
        </label>
        <textarea
          id={`enquiry-note-${product.id}`}
          rows={2}
          value={customNote}
          onChange={(e) => setCustomNote(e.target.value)}
          placeholder="e.g. Need 4 units delivered to Lekki, Lagos..."
          className="w-full rounded-lg border border-[#E7DCDC] bg-[#FAF8F8] px-3.5 py-2 text-sm text-[#111827] placeholder:text-[#6B7280] transition-colors focus:border-[#B91C1C] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20"
        />
      </div>

      {/* Auto-included WhatsApp message preview */}
      {!compact && (
        <div className="rounded-lg border border-[#F1E8E8] bg-[#FAF8F8] px-3.5 py-2.5 text-xs text-[#475569] space-y-1">
          <p className="font-semibold text-[#111827]">Prefilled WhatsApp Details</p>
          <p className="text-[#6B7280] leading-relaxed">
            Includes product name (<span className="font-medium text-[#111827]">{product.name}</span>
            ){product.sku ? (
              <>
                , SKU (<span className="font-mono tabular-nums text-[#111827]">{product.sku}</span>)
              </>
            ) : null}
            , product link, and a request for availability, price, warranty, and delivery options.
          </p>
        </div>
      )}

      {/* Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#F1E8E8] pt-3 text-xs">
        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-1.5 font-medium text-[#475569] transition-colors hover:text-[#111827] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#B91C1C]" />
              <span className="font-semibold text-[#991B1B]">Message copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy inquiry message</span>
            </>
          )}
        </button>

        <span className="text-[11px] text-[#6B7280]">No account required</span>
      </div>
    </div>
  );
};

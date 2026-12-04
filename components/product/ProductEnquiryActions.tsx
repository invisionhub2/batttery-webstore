'use client';

import React, { useMemo, useState, useSyncExternalStore } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Check, Copy, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import {
  buildEnquiryPayloads,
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
  const [message, setMessage] = useState(
    `Hello, I would like to enquire about availability, pricing, and ordering options for ${product.name}.`
  );
  const runtimeOrigin = useSyncExternalStore(subscribeOrigin, getClientOrigin, getServerOrigin);
  const [copied, setCopied] = useState(false);

  const payloads = useMemo(
    () => buildEnquiryPayloads(product, contact, message, runtimeOrigin),
    [product, contact, message, runtimeOrigin]
  );

  const handleCopySummary = async () => {
    try {
      await navigator.clipboard.writeText(payloads.summaryText);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div
      className={`rounded-xl border border-[#D8EAD8] bg-white ${
        compact ? 'p-4' : 'p-5 sm:p-6'
      } space-y-4`}
    >
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-[#E7F0E7] pb-3.5">
        <div>
          <p className="text-xs font-semibold text-[#25A85D]">Direct Sales &amp; Technical Desk</p>
          <h2 className="mt-0.5 text-base font-bold tracking-tight text-[#111827] sm:text-lg">
            Enquire About This Product
          </h2>
        </div>
        {product.sku && (
          <span className="font-mono text-xs text-[#6B7280] tabular-nums">
            SKU {product.sku}
          </span>
        )}
      </div>

      {/* Auto-included product context preview */}
      <div className="rounded-lg border border-[#E7F0E7] bg-[#F7FBF7] px-3.5 py-2.5 text-xs text-[#475569] space-y-1">
        <div className="font-semibold text-[#111827]">{product.name}</div>
        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[#6B7280]">
          <span className="font-mono tabular-nums">SKU: {product.sku || 'N/A'}</span>
          {payloads.formattedPrice && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">Price: {payloads.formattedPrice}</span>
            </>
          )}
          <span aria-hidden="true">·</span>
          <span>{product.stockStatus ?? 'In Stock'}</span>
        </div>
      </div>

      {/* Customer Enquiry Message */}
      <div>
        <label
          htmlFor={`enquiry-message-${product.id}`}
          className="mb-1.5 block text-xs font-semibold text-[#111827]"
        >
          Your Enquiry Message
        </label>
        <textarea
          id={`enquiry-message-${product.id}`}
          rows={3}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Ask about quantity, bulk pricing, delivery timeline, or technical specs..."
          className="w-full rounded-lg border border-[#D8EAD8] bg-[#F7FBF7] px-3.5 py-2.5 text-sm text-[#111827] placeholder:text-[#6B7280] transition-colors focus:border-[#25A85D] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#2ECC71]/20"
        />
        <p className="mt-1.5 text-[11px] text-[#6B7280]">
          Product name, SKU, and page link are automatically included. No account required.
        </p>
      </div>

      {/* Four configurable contact channels */}
      {payloads.hasAnyChannel ? (
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {payloads.whatsappHref && (
            <motion.a
              whileTap={{ scale: 0.985 }}
              href={payloads.whatsappHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#25A85D] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#1B8247] sm:text-sm"
            >
              <MessageCircle className="h-4 w-4 shrink-0" />
              <span>WhatsApp Enquiry</span>
            </motion.a>
          )}

          {payloads.telegramHref && (
            <motion.a
              whileTap={{ scale: 0.985 }}
              href={payloads.telegramHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#0088cc] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0070a8] sm:text-sm"
            >
              <Send className="h-4 w-4 shrink-0" />
              <span>Telegram Enquiry</span>
            </motion.a>
          )}

          {payloads.emailHref && (
            <motion.a
              whileTap={{ scale: 0.985 }}
              href={payloads.emailHref}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#1E293B] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#0F172A] sm:text-sm"
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>Email Enquiry</span>
            </motion.a>
          )}

          {payloads.phoneHref && (
            <motion.a
              whileTap={{ scale: 0.985 }}
              href={payloads.phoneHref}
              className="flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D8EAD8] bg-[#F7FBF7] px-4 py-2.5 text-xs font-semibold text-[#111827] transition-colors hover:border-[#25A85D] hover:bg-[#F4FAF3] sm:text-sm"
            >
              <Phone className="h-4 w-4 shrink-0 text-[#25A85D]" />
              <span className="truncate">Call {contact.phone}</span>
            </motion.a>
          )}
        </div>
      ) : (
        <div className="rounded-lg border border-[#D8EAD8] bg-[#F4FAF3] p-4 text-xs text-[#1E293B] space-y-2">
          <p className="font-medium">
            Direct instant contact channels are not configured yet. Submit your request through our
            enquiry form and our sales team will follow up.
          </p>
          <Link
            href={`/contact?product=${encodeURIComponent(product.name)}&sku=${encodeURIComponent(
              product.sku || ''
            )}&url=${encodeURIComponent(payloads.productUrl)}`}
            className="inline-flex min-h-[40px] items-center justify-center rounded-lg bg-[#25A85D] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#1B8247]"
          >
            Open Enquiry Form →
          </Link>
        </div>
      )}

      {/* Utility Row */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E7F0E7] pt-3 text-xs">
        <button
          type="button"
          onClick={handleCopySummary}
          className="inline-flex items-center gap-1.5 font-medium text-[#475569] transition-colors hover:text-[#111827] cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#25A85D]" />
              <span className="text-[#1B8247] font-semibold">Summary copied</span>
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              <span>Copy summary for reference</span>
            </>
          )}
        </button>

        <Link
          href={`/contact?product=${encodeURIComponent(product.name)}&sku=${encodeURIComponent(
            product.sku || ''
          )}&url=${encodeURIComponent(payloads.productUrl)}`}
          className="font-semibold text-[#25A85D] hover:text-[#1B8247] hover:underline"
        >
          Send via contact form →
        </Link>
      </div>
    </div>
  );
};

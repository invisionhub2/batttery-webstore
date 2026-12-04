export interface BusinessContactConfig {
  businessName: string;
  email: string | null;
  phone: string | null;
  whatsapp: string | null;
  telegram: string | null;
  siteUrl: string;
  businessAddress: string | null;
  businessHours: string | null;
}

export interface ProductEnquiryContext {
  id: string;
  name: string;
  sku?: string | null;
  price?: number | string | null;
  slug?: string | null;
}

export interface EnquiryPayloads {
  productUrl: string;
  formattedPrice: string | null;
  summaryText: string;
  emailHref: string | null;
  phoneHref: string | null;
  whatsappHref: string | null;
  telegramHref: string | null;
  hasAnyChannel: boolean;
}

function cleanEnvValue(value?: string): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

const DEFAULT_COUNTRY_CODE = '234';

/**
 * Normalizes WhatsApp numbers to international digits only (for https://wa.me/<digits>).
 * Converts domestic 11-digit Nigerian numbers (e.g. 08086507936 -> 2348086507936).
 */
export function normalizeWhatsAppNumber(
  raw?: string | null,
  defaultCountryCode = DEFAULT_COUNTRY_CODE
): string | null {
  if (!raw) return null;
  let digits = raw.replace(/[^0-9]/g, '');
  if (!digits) return null;

  if (digits.startsWith('00') && digits.length >= 12) {
    digits = digits.slice(2);
  } else if (digits.length === 11 && digits.startsWith('0')) {
    digits = `${defaultCountryCode}${digits.slice(1)}`;
  }

  return digits.length >= 10 && digits.length <= 15 ? digits : null;
}

/**
 * Normalizes a Telegram username or t.me link into a clean handle.
 */
export function normalizeTelegramHandle(raw?: string | null): string | null {
  if (!raw) return null;
  let value = raw.trim();
  if (!value) return null;

  // Reject unsafe schemes
  if (/^(javascript|data|vbscript):/i.test(value)) {
    return null;
  }

  value = value
    .replace(/^https?:\/\/(www\.)?(t\.me|telegram\.me)\//i, '')
    .replace(/^@+/, '')
    .split(/[/?#]/)[0]
    .trim();

  if (!/^[a-zA-Z0-9_]{3,64}$/.test(value)) {
    return null;
  }

  return value;
}

/**
 * Normalizes a phone string for storage/display.
 */
export function normalizePhoneNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[^0-9+\s()-]/g, '').trim();
  const digitsOnly = cleaned.replace(/[^0-9]/g, '');
  return digitsOnly.length >= 6 ? cleaned : null;
}

/**
 * Converts a phone string into an E.164-style international number (e.g. +2348086507936).
 */
export function toInternationalPhone(
  raw?: string | null,
  defaultCountryCode = DEFAULT_COUNTRY_CODE
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const hasPlus = trimmed.startsWith('+');
  let digits = trimmed.replace(/[^0-9]/g, '');
  if (!digits) return null;

  if (!hasPlus) {
    if (digits.startsWith('00') && digits.length >= 12) {
      digits = digits.slice(2);
    } else if (digits.length === 11 && digits.startsWith('0')) {
      digits = `${defaultCountryCode}${digits.slice(1)}`;
    }
  }

  if (digits.length < 7 || digits.length > 15) return null;
  return `+${digits}`;
}

/**
 * Builds a native tel: URI in international format (e.g. tel:+2348086507936).
 */
export function buildTelLink(
  phone?: string | null,
  defaultCountryCode = DEFAULT_COUNTRY_CODE
): string | null {
  const intl = toInternationalPhone(phone, defaultCountryCode);
  return intl ? `tel:${intl}` : null;
}

/**
 * Formats a phone number for clean human-readable display (e.g. +234 808 650 7936).
 */
export function formatDisplayPhone(
  phone?: string | null,
  defaultCountryCode = DEFAULT_COUNTRY_CODE
): string | null {
  const intl = toInternationalPhone(phone, defaultCountryCode);
  if (!intl) return null;

  const digits = intl.slice(1);
  if (digits.startsWith('234') && digits.length === 13) {
    return `+234 ${digits.slice(3, 6)} ${digits.slice(6, 9)} ${digits.slice(9)}`;
  }

  return normalizePhoneNumber(phone) ?? intl;
}

export function normalizeEmailAddress(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed) ? trimmed : null;
}

export function normalizeSiteUrl(raw?: string | null): string {
  const trimmed = raw?.trim();
  if (!trimmed) return 'http://localhost:3000';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.origin + parsed.pathname.replace(/\/+$/, '');
    }
  } catch {
    // Fallback
  }
  return 'http://localhost:3000';
}

const DEFAULT_BUSINESS_WHATSAPP = '2348086507936';
const DEFAULT_BUSINESS_PHONE = '+2348086507936';

/**
 * Server-side reader for centrally configured business contact details.
 * Environment variables always take precedence; setting an env var to an empty
 * or invalid string returns null so the UI automatically hides that channel.
 */
export function getBusinessContactConfig(): BusinessContactConfig {
  const email = normalizeEmailAddress(process.env.BUSINESS_EMAIL);
  const rawPhone =
    process.env.BUSINESS_PHONE !== undefined
      ? process.env.BUSINESS_PHONE
      : process.env.NEXT_PUBLIC_BUSINESS_PHONE !== undefined
        ? process.env.NEXT_PUBLIC_BUSINESS_PHONE
        : DEFAULT_BUSINESS_PHONE;
  const rawWhatsApp =
    process.env.BUSINESS_WHATSAPP !== undefined
      ? process.env.BUSINESS_WHATSAPP
      : process.env.NEXT_PUBLIC_WHATSAPP_NUMBER !== undefined
        ? process.env.NEXT_PUBLIC_WHATSAPP_NUMBER
        : DEFAULT_BUSINESS_WHATSAPP;

  const phone = normalizePhoneNumber(rawPhone);
  const whatsapp = normalizeWhatsAppNumber(rawWhatsApp);
  const telegram = normalizeTelegramHandle(process.env.BUSINESS_TELEGRAM);
  const siteUrl = normalizeSiteUrl(process.env.NEXT_PUBLIC_SITE_URL);

  return {
    businessName: cleanEnvValue(process.env.BUSINESS_NAME) ?? 'JavaL Light & Plug Concept',
    email,
    phone,
    whatsapp,
    telegram,
    siteUrl,
    businessAddress: cleanEnvValue(process.env.BUSINESS_ADDRESS),
    businessHours: cleanEnvValue(process.env.BUSINESS_HOURS) ?? 'Mon – Sat: 8:00 AM – 6:00 PM',
  };
}

export function formatEnquiryPrice(price?: number | string | null): string | null {
  if (price === null || price === undefined || price === '') return null;
  const numeric = typeof price === 'number' ? price : Number(String(price).replace(/[^0-9.-]+/g, ''));
  if (!Number.isFinite(numeric) || numeric <= 0) return null;
  return `₦${Math.round(numeric).toLocaleString('en-NG')}`;
}

export function buildProductUrl(product: ProductEnquiryContext, baseOrigin?: string): string {
  const origin = normalizeSiteUrl(baseOrigin);
  const identifier = product.id || product.slug || '';
  return `${origin}/products/${encodeURIComponent(identifier)}`;
}

/**
 * Generates a friendly general WhatsApp greeting message.
 */
export function buildGeneralWhatsAppMessage(businessName: string): string {
  const name = businessName.trim() || 'BatteryStore';
  return [
    `Hello ${name},`,
    '',
    'I would like to make an inquiry about your products and power solutions. How can you assist me?',
    '',
    'Thank you.',
  ].join('\n');
}

/**
 * Generates a contextual product-specific WhatsApp inquiry message containing
 * product name, SKU/identifier (when available), product URL, and requests for
 * current availability, price, warranty, and delivery options.
 */
export function buildProductWhatsAppMessage(
  product: ProductEnquiryContext,
  businessName: string,
  productUrl: string,
  customNote?: string
): string {
  const name = businessName.trim() || 'BatteryStore';
  const sku = product.sku?.trim();
  const detailLines = [
    `Product: ${product.name}`,
    ...(sku ? [`SKU: ${sku}`] : []),
    `Product link: ${productUrl}`,
  ];
  const note = customNote?.trim();

  return [
    `Hello ${name},`,
    '',
    'I am interested in the following product:',
    '',
    ...detailLines,
    '',
    'Please confirm the current availability, price, warranty and delivery options.',
    ...(note ? ['', `Additional note: ${note}`] : []),
    '',
    'Thank you.',
  ].join('\n');
}

/**
 * Builds a WhatsApp Click-to-Chat link (https://wa.me/PHONE_NUMBER?text=ENCODED_MESSAGE).
 */
export function buildWhatsAppLink(
  whatsappNumber?: string | null,
  message?: string
): string | null {
  const normalized = normalizeWhatsAppNumber(whatsappNumber);
  if (!normalized) return null;
  const trimmedMessage = message?.trim();
  if (!trimmedMessage) return `https://wa.me/${normalized}`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(trimmedMessage)}`;
}

/**
 * Builds structured enquiry payloads and channel links for WhatsApp, Phone, Email, and Telegram.
 * Unconfigured channels return null.
 */
export function buildEnquiryPayloads(
  product: ProductEnquiryContext,
  contact: BusinessContactConfig,
  customMessage?: string,
  runtimeOrigin?: string
): EnquiryPayloads {
  const origin = runtimeOrigin ? normalizeSiteUrl(runtimeOrigin) : contact.siteUrl;
  const productUrl = buildProductUrl(product, origin);
  const formattedPrice = formatEnquiryPrice(product.price);
  const skuLabel = product.sku?.trim() || 'N/A';
  const trimmedCustom = customMessage?.trim();

  const summaryText = buildProductWhatsAppMessage(
    product,
    contact.businessName,
    productUrl,
    trimmedCustom
  );

  const emailSubject = `Product Enquiry: ${product.name}${product.sku ? ` (SKU: ${product.sku})` : ''}`;
  const emailBody = [
    `Product Enquiry: ${product.name}`,
    `SKU: ${skuLabel}`,
    ...(formattedPrice ? [`Listed Price: ${formattedPrice}`] : []),
    `Product URL: ${productUrl}`,
    `Message: ${
      trimmedCustom ||
      'Please confirm the current availability, price, warranty and delivery options.'
    }`,
  ].join('\n');

  const emailHref = contact.email
    ? `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
    : null;

  const phoneHref = buildTelLink(contact.phone);
  const whatsappHref = buildWhatsAppLink(contact.whatsapp, summaryText);

  const telegramHref = contact.telegram
    ? `https://t.me/${contact.telegram}?text=${encodeURIComponent(summaryText)}`
    : null;

  const hasAnyChannel = Boolean(emailHref || phoneHref || whatsappHref || telegramHref);

  return {
    productUrl,
    formattedPrice,
    summaryText,
    emailHref,
    phoneHref,
    whatsappHref,
    telegramHref,
    hasAnyChannel,
  };
}

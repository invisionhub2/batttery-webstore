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

/**
 * Normalizes WhatsApp numbers to international digits only (for https://wa.me/<digits>).
 */
export function normalizeWhatsAppNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const digits = raw.replace(/[^0-9]/g, '');
  return digits.length >= 7 ? digits : null;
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
 * Normalizes a phone string for display and tel: URIs.
 */
export function normalizePhoneNumber(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const cleaned = trimmed.replace(/[^0-9+\s()-]/g, '').trim();
  const digitsOnly = cleaned.replace(/[^0-9]/g, '');
  return digitsOnly.length >= 6 ? cleaned : null;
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

/**
 * Server-side reader for centrally configured business contact details.
 * Unconfigured channels return null so the UI automatically hides them.
 */
export function getBusinessContactConfig(): BusinessContactConfig {
  const email = normalizeEmailAddress(process.env.BUSINESS_EMAIL);
  const phone = normalizePhoneNumber(process.env.BUSINESS_PHONE);
  const whatsapp = normalizeWhatsAppNumber(process.env.BUSINESS_WHATSAPP);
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
 * Builds structured enquiry payloads and channel links for Email, Phone, WhatsApp, and Telegram.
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
  const customerMessage =
    customMessage?.trim() ||
    `Hello, I would like to enquire about availability, pricing, and ordering options for ${product.name}.`;

  const lines = [
    `Product Enquiry: ${product.name}`,
    `SKU: ${skuLabel}`,
    ...(formattedPrice ? [`Listed Price: ${formattedPrice}`] : []),
    `Product URL: ${productUrl}`,
    `Message: ${customerMessage}`,
  ];

  const summaryText = lines.join('\n');

  const emailSubject = `Product Enquiry: ${product.name}${product.sku ? ` (SKU: ${product.sku})` : ''}`;
  const emailHref = contact.email
    ? `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(summaryText)}`
    : null;

  const phoneDigitsForTel = contact.phone ? contact.phone.replace(/[^0-9+]/g, '') : null;
  const phoneHref = phoneDigitsForTel ? `tel:${phoneDigitsForTel}` : null;

  const whatsappHref = contact.whatsapp
    ? `https://wa.me/${contact.whatsapp}?text=${encodeURIComponent(summaryText)}`
    : null;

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

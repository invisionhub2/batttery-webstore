import { describe, expect, it } from 'vitest';
import {
  buildEnquiryPayloads,
  formatEnquiryPrice,
  getBusinessContactConfig,
  normalizeEmailAddress,
  normalizePhoneNumber,
  normalizeTelegramHandle,
  normalizeWhatsAppNumber,
  type BusinessContactConfig,
} from '../lib/config/business-contact';

describe('Business Contact & Product Enquiry Configuration', () => {
  it('normalizes phone, whatsapp, email, and telegram inputs cleanly', () => {
    expect(normalizeEmailAddress('  sales@example.com  ')).toBe('sales@example.com');
    expect(normalizeEmailAddress('invalid-email')).toBeNull();

    expect(normalizePhoneNumber('+234 803 123 4567')).toBe('+234 803 123 4567');
    expect(normalizePhoneNumber('123')).toBeNull();

    expect(normalizeWhatsAppNumber('+234 803 123 4567')).toBe('2348031234567');
    expect(normalizeTelegramHandle('https://t.me/javal_plug/')).toBe('javal_plug');
    expect(normalizeTelegramHandle('@javal_store')).toBe('javal_store');
    expect(normalizeTelegramHandle('javascript:alert(1)')).toBeNull();
  });

  it('builds structured enquiry links for configured channels and hides unconfigured ones', () => {
    const contact: BusinessContactConfig = {
      businessName: 'JavaL Light & Plug Concept',
      email: 'sales@javal.ng',
      phone: '+2348031234567',
      whatsapp: '2348031234567',
      telegram: null,
      siteUrl: 'https://javal.ng',
      businessAddress: 'Lagos, Nigeria',
      businessHours: 'Mon - Sat: 8am - 6pm',
    };

    const payloads = buildEnquiryPayloads(
      {
        id: 'prod-123',
        name: 'Felicity 5kVA Solar Inverter',
        sku: 'FEL-INV-5K',
        price: 750000,
        slug: 'felicity-5kva-solar-inverter',
      },
      contact,
      'Is installation included?'
    );

    expect(payloads.productUrl).toBe('https://javal.ng/products/prod-123');
    expect(payloads.formattedPrice).toBe('₦750,000');
    expect(payloads.emailHref).toContain('mailto:sales%40javal.ng');
    expect(payloads.emailHref).toContain('FEL-INV-5K');
    expect(payloads.phoneHref).toBe('tel:+2348031234567');
    expect(payloads.whatsappHref).toContain('https://wa.me/2348031234567?text=');
    expect(payloads.whatsappHref).toContain('Is%20installation%20included%3F');
    expect(payloads.telegramHref).toBeNull();
    expect(payloads.hasAnyChannel).toBe(true);
  });

  it('returns hasAnyChannel=false when no contact channels are configured', () => {
    const emptyContact: BusinessContactConfig = {
      businessName: 'JavaL',
      email: null,
      phone: null,
      whatsapp: null,
      telegram: null,
      siteUrl: 'http://localhost:3000',
      businessAddress: null,
      businessHours: null,
    };

    const payloads = buildEnquiryPayloads(
      { id: '1', name: '12V 200Ah Battery', sku: 'BAT-200' },
      emptyContact
    );

    expect(payloads.hasAnyChannel).toBe(false);
    expect(payloads.emailHref).toBeNull();
    expect(payloads.phoneHref).toBeNull();
    expect(payloads.whatsappHref).toBeNull();
    expect(payloads.telegramHref).toBeNull();
  });

  it('formats enquiry prices safely and omits missing/zero prices', () => {
    expect(formatEnquiryPrice(125000)).toBe('₦125,000');
    expect(formatEnquiryPrice('85000')).toBe('₦85,000');
    expect(formatEnquiryPrice(0)).toBeNull();
    expect(formatEnquiryPrice(null)).toBeNull();
    expect(getBusinessContactConfig().businessName).toBeTruthy();
  });
});

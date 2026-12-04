import { describe, expect, it } from 'vitest';
import {
  buildEnquiryPayloads,
  buildGeneralWhatsAppMessage,
  buildProductWhatsAppMessage,
  buildTelLink,
  buildWhatsAppLink,
  formatDisplayPhone,
  formatEnquiryPrice,
  getBusinessContactConfig,
  normalizeEmailAddress,
  normalizePhoneNumber,
  normalizeTelegramHandle,
  normalizeWhatsAppNumber,
  toInternationalPhone,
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

  it('normalizes domestic 11-digit Nigerian numbers to international WhatsApp and tel: formats', () => {
    expect(normalizeWhatsAppNumber('08086507936')).toBe('2348086507936');
    expect(normalizeWhatsAppNumber('0808 650 7936')).toBe('2348086507936');
    expect(normalizeWhatsAppNumber('+234 808 650 7936')).toBe('2348086507936');
    expect(normalizeWhatsAppNumber('002348086507936')).toBe('2348086507936');
    expect(normalizeWhatsAppNumber('12345')).toBeNull();
    expect(normalizeWhatsAppNumber('')).toBeNull();

    expect(toInternationalPhone('08086507936')).toBe('+2348086507936');
    expect(buildTelLink('08086507936')).toBe('tel:+2348086507936');
    expect(buildTelLink('+234 808 650 7936')).toBe('tel:+2348086507936');
    expect(buildTelLink('123')).toBeNull();
    expect(buildTelLink(null)).toBeNull();

    expect(formatDisplayPhone('08086507936')).toBe('+234 808 650 7936');
    expect(formatDisplayPhone('+2348086507936')).toBe('+234 808 650 7936');
    expect(formatDisplayPhone('2348086507936')).toBe('+234 808 650 7936');
    expect(formatDisplayPhone('')).toBeNull();
  });

  it('generates contextual product and general WhatsApp Click-to-Chat links with encodeURIComponent', () => {
    const productMessage = buildProductWhatsAppMessage(
      {
        id: 'prod-42',
        name: 'Legrand Arteor 2-Gang Switch & Frame',
        sku: 'LEG-5720-02',
      },
      'BatteryStore',
      'https://batterystore.ng/products/prod-42'
    );

    expect(productMessage).toContain('Hello BatteryStore,');
    expect(productMessage).toContain('Product: Legrand Arteor 2-Gang Switch & Frame');
    expect(productMessage).toContain('SKU: LEG-5720-02');
    expect(productMessage).toContain('Product link: https://batterystore.ng/products/prod-42');
    expect(productMessage).toContain('availability, price, warranty and delivery options');

    const waUrl = buildWhatsAppLink('08086507936', productMessage);
    expect(waUrl).toMatch(/^https:\/\/wa\.me\/2348086507936\?text=/);
    expect(waUrl).toContain(encodeURIComponent('Legrand Arteor 2-Gang Switch & Frame'));
    expect(waUrl).toContain(encodeURIComponent('https://batterystore.ng/products/prod-42'));

    // Omits SKU line cleanly when absent
    const noSkuMessage = buildProductWhatsAppMessage(
      { id: 'prod-99', name: '12V 200Ah Deep Cycle Battery', sku: null },
      'BatteryStore',
      'https://batterystore.ng/products/prod-99'
    );
    expect(noSkuMessage).not.toContain('SKU:');

    const generalMessage = buildGeneralWhatsAppMessage('BatteryStore');
    expect(generalMessage).toContain('Hello BatteryStore,');
    expect(buildWhatsAppLink('2348086507936', generalMessage)).toContain(
      'https://wa.me/2348086507936?text='
    );
    expect(buildWhatsAppLink(null, generalMessage)).toBeNull();
    expect(buildWhatsAppLink('invalid', generalMessage)).toBeNull();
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

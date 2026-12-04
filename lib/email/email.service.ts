import { Resend } from 'resend';
import { getBusinessContactConfig } from '@/lib/config/business-contact';

export interface EnquiryEmailPayload {
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  subject: string;
  message: string;
  productName?: string;
  productSku?: string;
  productPrice?: string;
  productUrl?: string;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export async function sendEnquiryEmail(payload: EnquiryEmailPayload): Promise<{
  sent: boolean;
  error?: string;
}> {
  const resendApiKey = process.env.RESEND_API_KEY?.trim();
  const contactConfig = getBusinessContactConfig();
  const recipient = contactConfig.email || process.env.STORE_OWNER_EMAIL?.trim() || null;

  if (!resendApiKey) {
    return {
      sent: false,
      error: 'Email service (RESEND_API_KEY) is not configured.',
    };
  }

  if (!recipient) {
    return {
      sent: false,
      error: 'Business recipient email (BUSINESS_EMAIL) is not configured.',
    };
  }

  const fromEmail = process.env.RESEND_FROM_EMAIL?.trim() || 'enquiries@java-lights.com';
  const fromName = process.env.RESEND_FROM_NAME?.trim() || contactConfig.businessName;
  const resend = new Resend(resendApiKey);

  const productBlock = payload.productName
    ? `
      <div style="background:#F8FAFC;border:1px solid #E2E8F0;border-radius:8px;padding:14px;margin-bottom:16px;">
        <div style="font-size:12px;font-weight:700;text-transform:uppercase;color:#CC0000;margin-bottom:6px;">Product Details</div>
        <div style="font-size:14px;color:#0F172A;font-weight:700;">${escapeHtml(payload.productName)}</div>
        ${payload.productSku ? `<div style="font-size:12px;color:#475569;">SKU: ${escapeHtml(payload.productSku)}</div>` : ''}
        ${payload.productPrice ? `<div style="font-size:12px;color:#475569;">Listed Price: ${escapeHtml(payload.productPrice)}</div>` : ''}
        ${payload.productUrl ? `<div style="font-size:12px;color:#475569;">URL: <a href="${escapeHtml(payload.productUrl)}">${escapeHtml(payload.productUrl)}</a></div>` : ''}
      </div>
    `
    : '';

  const html = `
    <!DOCTYPE html>
    <html>
      <body style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#F1F5F9;padding:24px;color:#0F172A;">
        <div style="max-width:600px;margin:0 auto;background:#FFFFFF;border-radius:12px;overflow:hidden;border:1px solid #E2E8F0;">
          <div style="background:#0D1B2A;padding:20px 24px;border-bottom:4px solid #CC0000;color:#FFFFFF;">
            <h1 style="margin:0;font-size:18px;">New Customer Product Enquiry</h1>
            <p style="margin:4px 0 0;font-size:12px;color:#94A3B8;">${escapeHtml(contactConfig.businessName)}</p>
          </div>
          <div style="padding:24px;">
            ${productBlock}
            <div style="font-size:13px;line-height:1.6;margin-bottom:16px;">
              <div><strong>Name:</strong> ${escapeHtml(payload.customerName)}</div>
              <div><strong>Email:</strong> ${escapeHtml(payload.customerEmail)}</div>
              <div><strong>Phone:</strong> ${escapeHtml(payload.customerPhone)}</div>
              <div><strong>Subject:</strong> ${escapeHtml(payload.subject)}</div>
            </div>
            <div style="background:#F8FAFC;border-left:4px solid #CC0000;padding:12px 16px;font-size:14px;line-height:1.6;white-space:pre-wrap;">${escapeHtml(payload.message)}</div>
          </div>
        </div>
      </body>
    </html>
  `;

  try {
    const response = await resend.emails.send({
      from: `${fromName} <${fromEmail}>`,
      to: recipient,
      replyTo: payload.customerEmail,
      subject: payload.productName
        ? `Product Enquiry: ${payload.productName} (${payload.customerName})`
        : `Catalogue Enquiry: ${payload.subject} (${payload.customerName})`,
      html,
    });

    if (response.error) {
      return { sent: false, error: response.error.message };
    }
    return { sent: true };
  } catch (error) {
    return {
      sent: false,
      error: error instanceof Error ? error.message : 'Failed to send email',
    };
  }
}

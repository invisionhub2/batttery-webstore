import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { contactSchema } from '@/schemas/contactSchema';
import { sendEnquiryEmail } from '@/lib/email/email.service';
import { getBusinessContactConfig } from '@/lib/config/business-contact';

const enquiryRequestSchema = contactSchema.extend({
  productName: z.string().trim().max(200).optional(),
  productSku: z.string().trim().max(100).optional(),
  productPrice: z.string().trim().max(60).optional(),
  productUrl: z.string().trim().max(500).optional(),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON request body.' }, { status: 400 });
  }

  const parsed = enquiryRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message || 'Validation failed.',
        issues: parsed.error.issues,
      },
      { status: 400 }
    );
  }

  const data = parsed.data;
  const result = await sendEnquiryEmail({
    customerName: data.name,
    customerEmail: data.email,
    customerPhone: data.phone,
    subject: data.subject,
    message: data.message,
    productName: data.productName,
    productSku: data.productSku,
    productPrice: data.productPrice,
    productUrl: data.productUrl,
  });

  if (!result.sent) {
    const contact = getBusinessContactConfig();
    const emailSubject = data.productName
      ? `Product Enquiry: ${data.productName}`
      : `Catalogue Enquiry: ${data.subject}`;
    const emailBody = [
      data.productName ? `Product: ${data.productName}` : null,
      data.productSku ? `SKU: ${data.productSku}` : null,
      data.productUrl ? `URL: ${data.productUrl}` : null,
      `Name: ${data.name}`,
      `Email: ${data.email}`,
      `Phone: ${data.phone}`,
      '',
      data.message,
    ]
      .filter((line): line is string => line !== null)
      .join('\n');

    const fallbackMailto = contact.email
      ? `mailto:${encodeURIComponent(contact.email)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
      : null;

    return NextResponse.json(
      {
        sent: false,
        error: result.error || 'Automated email relay is not configured.',
        fallbackMailto,
      },
      { status: 503 }
    );
  }

  return NextResponse.json({ sent: true, message: 'Enquiry sent successfully.' });
}

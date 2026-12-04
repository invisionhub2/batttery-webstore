import { NextRequest, NextResponse } from 'next/server';
import { requireAdminAuth } from '@/lib/auth/admin-auth';
import { checkDatabaseConnection } from '@/database/client';
import { isCloudinaryConfigured } from '@/lib/cloudinary/cloudinary.service';
import { getBusinessContactConfig } from '@/lib/config/business-contact';

export async function GET(request: NextRequest) {
  const authError = requireAdminAuth(request);
  if (authError) return authError;

  const dbStatus = await checkDatabaseConnection();
  const cloudinaryConfigured = isCloudinaryConfigured();
  const serpApiConfigured = Boolean(
    process.env.SERPAPI_API_KEY?.trim() ||
      process.env.SERP_API_KEY?.trim() ||
      process.env.SERPER_API_KEY?.trim()
  );
  const resendConfigured = Boolean(process.env.RESEND_API_KEY?.trim());
  const contact = getBusinessContactConfig();

  return NextResponse.json({
    database: dbStatus,
    cloudinary: {
      configured: cloudinaryConfigured,
      cloudName: process.env.CLOUDINARY_CLOUD_NAME?.trim() || null,
    },
    serpApi: {
      configured: serpApiConfigured,
    },
    emailRelay: {
      configured: resendConfigured,
    },
    contactChannels: {
      email: Boolean(contact.email),
      phone: Boolean(contact.phone),
      whatsapp: Boolean(contact.whatsapp),
      telegram: Boolean(contact.telegram),
    },
  });
}

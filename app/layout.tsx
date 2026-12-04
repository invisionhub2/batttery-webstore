import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Header from '@/components/layout/header';
import Footer from '@/components/layout/Footer';
import QueryProvider from '@/components/providers/QueryProvider';
import MotionProvider from '@/components/providers/MotionProvider';
import { BusinessContactProvider } from '@/components/providers/BusinessContactProvider';
import { FloatingWhatsAppButton } from '@/components/contact/FloatingWhatsAppButton';
import { getBusinessContactConfig } from '@/lib/config/business-contact';

export const dynamic = 'force-dynamic';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'JavaL — Electrical, Lighting & Power Systems Catalogue',
  description:
    'Certified electrical accessories, switches, sockets, circuit protection, batteries, and power systems. Browse specifications, check availability, and enquire directly.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const contactConfig = getBusinessContactConfig();

  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable}`}>
      <body className="min-h-screen bg-[#FAF8F8] text-[#111827] antialiased font-sans selection:bg-[#DC2626]/30 selection:text-[#111827]">
        <QueryProvider>
          <MotionProvider>
            <BusinessContactProvider config={contactConfig}>
              <div className="flex min-h-screen flex-col">
                <Header />
                <main className="flex-1">{children}</main>
                <Footer />
              </div>
              <FloatingWhatsAppButton />
            </BusinessContactProvider>
          </MotionProvider>
        </QueryProvider>
      </body>
    </html>
  );
}

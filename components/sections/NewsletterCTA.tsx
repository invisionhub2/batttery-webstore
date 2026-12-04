'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import { SectionReveal } from '@/components/motion/MotionPrimitives';
import { WhatsAppButton } from '@/components/contact/WhatsAppButton';
import { CallButton } from '@/components/contact/CallButton';
import { buildTelLink } from '@/lib/config/business-contact';

const NewsletterCTA: React.FC = () => {
  const contact = useBusinessContact();
  const hasWhatsApp = Boolean(contact.whatsapp);
  const hasPhone = Boolean(buildTelLink(contact.phone));
  const hasDirectChannels = hasWhatsApp || hasPhone;

  return (
    <section
      id="enquire"
      aria-labelledby="contact-cta-heading"
      className="bg-[#25A85D] py-20 text-white sm:py-28 scroll-mt-24"
      style={{
        backgroundImage:
          'radial-gradient(ellipse 80% 90% at 50% 0%, #2ECC71 0%, #25A85D 62%, #1E9150 100%)',
      }}
    >
      <div className="mx-auto max-w-4xl px-5 text-center sm:px-6 lg:px-8">
        <SectionReveal>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-white/85">
            Direct Product Enquiry
          </p>
          <h2
            id="contact-cta-heading"
            className="mt-3 text-balance text-3xl font-bold tracking-[-0.025em] text-white sm:text-5xl"
          >
            Looking for the Right Battery?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-white/90 sm:text-lg">
            Chat with us on WhatsApp or call directly. Our team will confirm availability, pricing,
            warranty, and delivery options.
          </p>
        </SectionReveal>

        <SectionReveal delay={0.1}>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4">
            {hasWhatsApp && (
              <WhatsAppButton
                label="WhatsApp Us"
                size="lg"
                variant="dark"
                className="h-12 sm:h-[52px] px-7"
              />
            )}

            {hasPhone && (
              <CallButton
                label="Call Now"
                size="lg"
                variant="surface"
                className="h-12 sm:h-[52px] px-7"
              />
            )}

            {!hasDirectChannels && (
              <Link
                href="/contact"
                className="group inline-flex h-12 sm:h-[52px] items-center justify-center gap-2 rounded-lg bg-[#1E293B] px-7 text-sm font-semibold text-white transition-all duration-150 ease-out hover:bg-[#0F172A] active:scale-[0.975]"
              >
                <span>Talk to Our Team</span>
                <ArrowRight className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-1" />
              </Link>
            )}
          </div>

          {hasDirectChannels && (
            <div className="mt-7">
              <Link
                href="/contact"
                className="group inline-flex items-center gap-1.5 text-sm font-medium text-white/90 underline decoration-white/40 underline-offset-4 transition-colors duration-150 hover:text-white hover:decoration-white active:opacity-80"
              >
                <span>Visit our contact page</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
              </Link>
            </div>
          )}
        </SectionReveal>
      </div>
    </section>
  );
};

export default NewsletterCTA;

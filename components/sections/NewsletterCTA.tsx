'use client';

import React from 'react';
import Link from 'next/link';
import { ArrowRight, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import { SectionReveal } from '@/components/motion/MotionPrimitives';

const NewsletterCTA: React.FC = () => {
  const contact = useBusinessContact();

  const hasDirectChannels = Boolean(
    contact.whatsapp || contact.phone || contact.email || contact.telegram
  );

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
            Tell us what you need. Our team can help you find a suitable power solution.
          </p>
        </SectionReveal>

        <SectionReveal delay={0.1}>
          <div className="mt-10 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4">
            {contact.whatsapp && (
              <a
                href={`https://wa.me/${contact.whatsapp}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-12 sm:h-[52px] items-center justify-center gap-2.5 rounded-lg bg-[#1E293B] px-6 text-sm font-semibold text-white transition-all duration-150 ease-out hover:bg-[#0F172A] active:scale-[0.975]"
              >
                <MessageCircle className="h-4 w-4 text-[#2ECC71] transition-transform duration-150 group-hover:scale-110" />
                <span>WhatsApp</span>
                <ArrowRight className="h-3.5 w-3.5 text-slate-400 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-white" />
              </a>
            )}

            {contact.phone && (
              <a
                href={`tel:${contact.phone.replace(/[^0-9+]/g, '')}`}
                className="group inline-flex h-12 sm:h-[52px] items-center justify-center gap-2.5 rounded-lg bg-white px-6 text-sm font-semibold text-[#1E293B] transition-all duration-150 ease-out hover:bg-[#F7FBF7] active:scale-[0.975]"
              >
                <Phone className="h-4 w-4 text-[#25A85D] transition-transform duration-150 group-hover:-rotate-6" />
                <span>Call Us</span>
              </a>
            )}

            {contact.email && (
              <a
                href={`mailto:${contact.email}`}
                className="group inline-flex h-12 sm:h-[52px] items-center justify-center gap-2.5 rounded-lg bg-white/15 px-6 text-sm font-semibold text-white transition-all duration-150 ease-out hover:bg-white/25 active:scale-[0.975]"
              >
                <Mail className="h-4 w-4 transition-transform duration-150 group-hover:-translate-y-0.5" />
                <span>Send an Email</span>
              </a>
            )}

            {contact.telegram && (
              <a
                href={`https://t.me/${contact.telegram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group inline-flex h-12 sm:h-[52px] items-center justify-center gap-2.5 rounded-lg bg-white/15 px-6 text-sm font-semibold text-white transition-all duration-150 ease-out hover:bg-white/25 active:scale-[0.975]"
              >
                <Send className="h-4 w-4 transition-transform duration-150 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                <span>Telegram</span>
              </a>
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
                <span>Or open our full enquiry form</span>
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

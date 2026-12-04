'use client';

import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2 } from 'lucide-react';
import {
  contactSchema,
  contactDefaultValues,
  type ContactFormData,
} from '@/schemas/contactSchema';

const subjects = [
  { value: 'product', label: 'Product Enquiry & Quotation' },
  { value: 'general', label: 'General Inquiry' },
  { value: 'installation', label: 'Installation / Technical Support' },
  { value: 'warranty', label: 'Warranty Support' },
  { value: 'partnership', label: 'Partnership / Trade Account' },
];

const Field = ({
  label,
  error,
  required,
  children,
}: {
  label: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
}) => (
  <div>
    <label className="mb-1.5 block text-xs font-semibold text-[#111827]">
      {label}
      {required && <span className="ml-1 text-[#B91C1C]">*</span>}
    </label>
    {children}
    {error && <p className="mt-1 text-xs text-red-600">{error}</p>}
  </div>
);

const ContactForm: React.FC = () => {
  const searchParams = useSearchParams();
  const productParam = searchParams?.get('product') || '';
  const skuParam = searchParams?.get('sku') || '';
  const urlParam = searchParams?.get('url') || '';

  const [status, setStatus] = useState<{
    type: 'idle' | 'success' | 'error';
    message?: string;
    fallbackMailto?: string | null;
  }>({ type: 'idle' });

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaultValues,
    mode: 'onBlur',
  });

  useEffect(() => {
    if (productParam) {
      setValue('subject', 'product');
      const lines = [
        `Product Enquiry: ${productParam}`,
        skuParam ? `SKU: ${skuParam}` : null,
        urlParam ? `Product URL: ${urlParam}` : null,
        'Please provide availability, pricing, and ordering options.',
      ].filter(Boolean);
      setValue('message', lines.join('\n'), { shouldValidate: true });
    }
  }, [productParam, skuParam, urlParam, setValue]);

  const onSubmit = handleSubmit(async (data) => {
    setStatus({ type: 'idle' });
    try {
      const response = await fetch('/api/enquiry', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...data,
          productName: productParam || undefined,
          productSku: skuParam || undefined,
          productUrl: urlParam || undefined,
        }),
      });

      const result = (await response.json()) as {
        sent?: boolean;
        error?: string;
        fallbackMailto?: string | null;
      };

      if (!response.ok || !result.sent) {
        setStatus({
          type: 'error',
          message:
            result.error ||
            'Could not send enquiry automatically. Please use direct contact channels.',
          fallbackMailto: result.fallbackMailto ?? null,
        });
        return;
      }

      setStatus({
        type: 'success',
        message: 'Enquiry sent successfully. Our sales desk will respond shortly.',
      });
      reset(contactDefaultValues);
    } catch (err) {
      setStatus({
        type: 'error',
        message: err instanceof Error ? err.message : 'Network error submitting enquiry.',
      });
    }
  });

  const inputClass = (hasError: boolean) =>
    `w-full rounded-lg border px-3.5 py-2.5 text-sm text-[#111827] bg-[#FAF8F8] placeholder:text-[#6B7280] transition-colors focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#DC2626]/20 ${
      hasError ? 'border-red-500' : 'border-[#E7DCDC] focus:border-[#B91C1C]'
    }`;

  return (
    <div className="rounded-xl border border-[#E7DCDC] bg-white p-6 sm:p-7">
      <h2 className="text-lg font-bold tracking-tight text-[#111827]">Send Us a Product Enquiry</h2>
      <p className="mt-1 mb-6 text-sm text-[#6B7280]">
        Ask about pricing, technical specs, availability, or bulk orders without creating an account.
      </p>

      {status.type === 'success' && (
        <div className="mb-5 flex items-center gap-2.5 rounded-lg border border-[#FECACA] bg-[#FEF2F2] p-3.5 text-sm font-medium text-[#991B1B]">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{status.message}</span>
        </div>
      )}

      {status.type === 'error' && (
        <div className="mb-5 space-y-2 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">{status.message}</p>
          {status.fallbackMailto && (
            <a
              href={status.fallbackMailto}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#B91C1C] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#991B1B]"
            >
              Open in Your Email App Instead →
            </a>
          )}
        </div>
      )}

      <form onSubmit={onSubmit} className="flex flex-col gap-4">
        <Field label="Full Name" error={errors.name?.message} required>
          <input
            {...register('name')}
            type="text"
            placeholder="Your full name"
            className={inputClass(!!errors.name)}
          />
        </Field>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Email Address" error={errors.email?.message} required>
            <input
              {...register('email')}
              type="email"
              placeholder="you@example.com"
              className={inputClass(!!errors.email)}
            />
          </Field>
          <Field label="Phone Number" error={errors.phone?.message} required>
            <input
              {...register('phone')}
              type="tel"
              placeholder="+234 800 000 0000"
              className={inputClass(!!errors.phone)}
            />
          </Field>
        </div>

        <Field label="Subject" error={errors.subject?.message} required>
          <select {...register('subject')} className={inputClass(!!errors.subject)}>
            {subjects.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Enquiry Message" error={errors.message?.message} required>
          <textarea
            {...register('message')}
            placeholder="Include product name, SKU, required quantity, or technical question..."
            rows={5}
            className={`${inputClass(!!errors.message)} min-h-[124px] resize-y`}
          />
        </Field>

        <button
          type="submit"
          disabled={isSubmitting}
          className="mt-1 h-12 w-full rounded-lg bg-[#B91C1C] text-sm font-semibold text-white transition-colors hover:bg-[#991B1B] disabled:bg-slate-400 disabled:cursor-not-allowed cursor-pointer active:scale-[0.99]"
        >
          {isSubmitting ? 'Sending Enquiry...' : 'Submit Enquiry'}
        </button>
      </form>
    </div>
  );
};

export default ContactForm;

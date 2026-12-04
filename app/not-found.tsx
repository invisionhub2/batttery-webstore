import Link from 'next/link';
import { ArrowLeft, Search } from 'lucide-react';

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] items-center justify-center bg-[#F7FBF7] px-4 py-16">
      <div className="w-full max-w-md rounded-2xl border border-[#E7F0E7] bg-white p-8 text-center sm:p-10">
        <p className="font-mono text-xs font-semibold text-[#25A85D]">404 · Page Not Found</p>
        <h1 className="mt-2 text-balance text-2xl font-bold tracking-tight text-[#111827]">
          We couldn&apos;t locate that page
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#6B7280]">
          The product or route you requested may have moved. Browse our full electrical catalogue
          or return to the homepage.
        </p>

        <div className="mt-7 flex flex-col gap-2.5 sm:flex-row sm:justify-center">
          <Link
            href="/products"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#25A85D] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#1B8247]"
          >
            <Search className="h-4 w-4" />
            <span>Browse Catalogue</span>
          </Link>
          <Link
            href="/"
            className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#E7F0E7] bg-[#F7FBF7] px-5 text-sm font-semibold text-[#111827] transition-colors hover:border-[#25A85D]"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Homepage</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

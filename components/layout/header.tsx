'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, ChevronDown, Menu, Search, X } from 'lucide-react';
import { useBusinessContact } from '@/components/providers/BusinessContactProvider';
import { EASE_OUT_EXPO, TRANSITION_DRAWER } from '@/components/motion/MotionPrimitives';
import { LandingScrollRoadmap } from '@/components/motion/LandingScrollRoadmap';
import { CallButton } from '@/components/contact/CallButton';
import { WhatsAppButton } from '@/components/contact/WhatsAppButton';

interface SearchSuggestion {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  brand: string | null;
  stockStatus: string;
  image: string | null;
}

export interface HeaderCategoryItem {
  name: string;
  count: number;
}

const DEFAULT_CATEGORIES: HeaderCategoryItem[] = [
  { name: 'Switches', count: 0 },
  { name: 'Distribution Boards', count: 0 },
  { name: 'MCCB & Protection', count: 0 },
  { name: 'Sockets', count: 0 },
  { name: 'Data Accessories', count: 0 },
  { name: 'Accessories', count: 0 },
  { name: 'Floor Sockets', count: 0 },
  { name: 'Isolators', count: 0 },
];

const navLinks = [
  { label: 'Brands', href: '/#brands' },
  { label: 'Battery Guide', href: '/#power-solutions' },
  { label: 'About Us', href: '/about' },
  { label: 'Contact', href: '/contact' },
];

export const Header: React.FC<{ categories?: HeaderCategoryItem[] }> = ({ categories }) => {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [search, setSearch] = useState('');
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [totalMatches, setTotalMatches] = useState(0);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const categoriesRef = useRef<HTMLDivElement>(null);

  const router = useRouter();
  const pathname = usePathname();
  const contact = useBusinessContact();

  const realCategories = categories && categories.length > 0 ? categories : DEFAULT_CATEGORIES;

  // Compact translucent header on scroll
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 18);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close menus on outside click / Escape
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setSearchOpen(false);
        setCategoriesOpen(false);
        setMobileOpen(false);
      }
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        searchContainerRef.current &&
        !searchContainerRef.current.contains(e.target as Node)
      ) {
        setSearchOpen(false);
      }
      if (categoriesRef.current && !categoriesRef.current.contains(e.target as Node)) {
        setCategoriesOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onPointerDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onPointerDown);
    };
  }, []);

  // Lock body scroll when mobile drawer is open
  useEffect(() => {
    if (!mobileOpen) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, [mobileOpen]);

  // Focus search input when expanded
  useEffect(() => {
    if (searchOpen) {
      const id = setTimeout(() => searchInputRef.current?.focus(), 60);
      return () => clearTimeout(id);
    }
  }, [searchOpen]);

  // Debounced live PostgreSQL product suggestions
  useEffect(() => {
    const trimmed = search.trim();
    if (!searchOpen || trimmed.length < 2) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoadingSuggestions(true);
      try {
        const res = await fetch(
          `/api/products/suggest?q=${encodeURIComponent(trimmed)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = await res.json();
        setSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
        setTotalMatches(typeof data.total === 'number' ? data.total : 0);
      } catch (err) {
        if ((err as Error).name !== 'AbortError') {
          setSuggestions([]);
          setTotalMatches(0);
        }
      } finally {
        setLoadingSuggestions(false);
      }
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search, searchOpen]);

  const handleSearchChange = (val: string) => {
    setSearch(val);
    if (val.trim().length < 2) {
      setSuggestions([]);
      setTotalMatches(0);
      setLoadingSuggestions(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = search.trim();
    setSearchOpen(false);
    setMobileOpen(false);
    router.push(q ? `/products?search=${encodeURIComponent(q)}` : '/products');
  };

  return (
    <>
      <header
        className={`sticky top-0 z-40 w-full transition-all duration-300 ${
          scrolled
            ? 'bg-white/95 backdrop-blur-md shadow-[0_8px_30px_-14px_rgba(15,23,42,0.12)]'
            : 'bg-white'
        }`}
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div
            className={`flex items-center justify-between gap-4 transition-[height] duration-300 ${
              scrolled ? 'h-16' : 'h-20'
            }`}
          >
            {/* Left: Mobile Trigger + Brand Logo */}
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                className="inline-flex h-10 w-10 -ml-2 items-center justify-center rounded-lg text-[#1E293B] transition-colors hover:bg-[#F4FAF3] lg:hidden cursor-pointer"
                aria-label="Open navigation menu"
                aria-expanded={mobileOpen}
              >
                <Menu className="h-5 w-5" strokeWidth={1.8} />
              </button>

              <Link
                href="/"
                className="flex items-center shrink-0 whitespace-nowrap focus-visible:rounded-md"
                aria-label={`${contact.businessName} home`}
              >
                <Image
                  src="/images/logo.png"
                  alt={contact.businessName}
                  width={136}
                  height={40}
                  className={`w-auto object-contain transition-all duration-300 ${
                    scrolled ? 'h-8' : 'h-9'
                  }`}
                  priority
                />
              </Link>
            </div>

            {/* Center: Clean Editorial Navigation */}
            <nav
              aria-label="Primary navigation"
              className="hidden lg:flex items-center gap-6 xl:gap-7 text-[14px] font-medium text-[#1E293B]/80"
            >
              <Link
                href="/"
                className={`relative py-2 transition-colors whitespace-nowrap hover:text-[#111827] ${
                  pathname === '/' ? 'text-[#111827] font-semibold' : ''
                }`}
              >
                Home
                {pathname === '/' && (
                  <motion.span
                    layoutId="header-nav-indicator"
                    transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                    className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#2ECC71]"
                  />
                )}
              </Link>

              {/* Shop Batteries Dropdown (Real DB Categories) */}
              <div
                ref={categoriesRef}
                className="relative"
                onMouseEnter={() => setCategoriesOpen(true)}
                onMouseLeave={() => setCategoriesOpen(false)}
              >
                <button
                  type="button"
                  onClick={() => setCategoriesOpen((prev) => !prev)}
                  aria-expanded={categoriesOpen}
                  aria-haspopup="true"
                  className={`relative inline-flex items-center gap-1 py-2 transition-colors whitespace-nowrap cursor-pointer hover:text-[#111827] ${
                    pathname?.startsWith('/products') ? 'text-[#111827] font-semibold' : ''
                  }`}
                >
                  <span>Shop Batteries</span>
                  <ChevronDown
                    className={`h-3.5 w-3.5 text-[#6B7280] transition-transform duration-200 ${
                      categoriesOpen ? 'rotate-180 text-[#25A85D]' : ''
                    }`}
                  />
                  {pathname?.startsWith('/products') && (
                    <motion.span
                      layoutId="header-nav-indicator"
                      transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                      className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#2ECC71]"
                    />
                  )}
                </button>

                <AnimatePresence>
                  {categoriesOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                      className="absolute left-1/2 top-full pt-3 -translate-x-1/2 w-[520px] z-50"
                    >
                      <div className="rounded-xl bg-white p-6 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.18)] ring-1 ring-[#1E293B]/6">
                        <div className="mb-4 flex items-center justify-between">
                          <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B7280]">
                            Product Categories
                          </span>
                          <Link
                            href="/products"
                            onClick={() => setCategoriesOpen(false)}
                            className="inline-flex items-center gap-1 text-xs font-semibold text-[#25A85D] hover:text-[#1B8247] transition-colors"
                          >
                            <span>View all products</span>
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>

                        <div className="grid grid-cols-2 gap-x-6 gap-y-1">
                          {realCategories.map((cat) => (
                            <Link
                              key={cat.name}
                              href={`/products?category=${encodeURIComponent(cat.name)}`}
                              onClick={() => setCategoriesOpen(false)}
                              className="group flex items-center justify-between rounded-lg px-3 py-2.5 transition-colors hover:bg-[#F7FBF7]"
                            >
                              <span className="text-sm font-medium text-[#111827] transition-colors group-hover:text-[#25A85D]">
                                {cat.name}
                              </span>
                              {cat.count > 0 && (
                                <span className="font-mono text-[11px] text-[#6B7280] tabular-nums">
                                  {cat.count.toLocaleString()}
                                </span>
                              )}
                            </Link>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {navLinks.map((link) => {
                const active =
                  link.href === '/about'
                    ? pathname === '/about'
                    : link.href === '/contact'
                      ? pathname === '/contact'
                      : false;
                return (
                  <Link
                    key={link.label}
                    href={link.href}
                    className={`relative py-2 transition-colors whitespace-nowrap hover:text-[#111827] ${
                      active ? 'text-[#111827] font-semibold' : ''
                    }`}
                  >
                    {link.label}
                    {active && (
                      <motion.span
                        layoutId="header-nav-indicator"
                        transition={{ type: 'spring', stiffness: 420, damping: 36 }}
                        className="absolute inset-x-0 -bottom-0.5 h-[2px] rounded-full bg-[#2ECC71]"
                      />
                    )}
                  </Link>
                );
              })}
            </nav>

            {/* Right: Search + Talk to Us CTA (Zero Cart / Checkout) */}
            <div className="flex items-center gap-2 sm:gap-3 shrink-0">
              <div ref={searchContainerRef} className="relative">
                <button
                  type="button"
                  onClick={() => setSearchOpen((prev) => !prev)}
                  aria-label="Search products"
                  aria-expanded={searchOpen}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#1E293B] transition-colors hover:bg-[#F4FAF3] hover:text-[#25A85D] cursor-pointer"
                >
                  {searchOpen ? <X className="h-[18px] w-[18px]" /> : <Search className="h-[18px] w-[18px]" />}
                </button>

                <AnimatePresence>
                  {searchOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 6 }}
                      transition={{ duration: 0.2, ease: EASE_OUT_EXPO }}
                      className="fixed inset-x-4 top-[72px] sm:absolute sm:inset-x-auto sm:right-0 sm:top-full sm:mt-3 sm:w-[400px] z-50 rounded-xl bg-white p-4 shadow-[0_24px_60px_-18px_rgba(15,23,42,0.2)] ring-1 ring-[#1E293B]/8"
                    >
                      <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
                        <div className="relative flex-1">
                          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                          <input
                            ref={searchInputRef}
                            type="text"
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            placeholder="Search by product, SKU, or brand..."
                            aria-label="Search catalogue"
                            className="h-10 w-full rounded-lg bg-[#F7FBF7] pl-9 pr-3 text-sm text-[#111827] placeholder:text-[#6B7280] ring-1 ring-[#D8EAD8] focus:bg-white focus:ring-[#2ECC71] focus:outline-none"
                          />
                        </div>
                        <button
                          type="submit"
                          className="h-10 rounded-lg bg-[#1E293B] px-4 text-xs font-semibold text-white transition-colors hover:bg-[#0F172A] cursor-pointer"
                        >
                          Search
                        </button>
                      </form>

                      {search.trim().length >= 2 && (
                        <div className="mt-3 pt-3 border-t border-[#F1F5F9]">
                          {loadingSuggestions ? (
                            <p className="py-3 text-center text-xs text-[#6B7280]">
                              Searching live catalogue...
                            </p>
                          ) : suggestions.length > 0 ? (
                            <>
                              <ul className="space-y-1 max-h-64 overflow-y-auto">
                                {suggestions.map((item) => (
                                  <li key={item.id}>
                                    <Link
                                      href={`/products/${item.id}`}
                                      onClick={() => setSearchOpen(false)}
                                      className="flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 transition-colors hover:bg-[#F7FBF7]"
                                    >
                                      <div className="min-w-0">
                                        <p className="truncate text-xs font-medium text-[#111827]">
                                          {item.name}
                                        </p>
                                        <p className="mt-0.5 truncate text-[11px] text-[#6B7280]">
                                          {[item.category, item.sku].filter(Boolean).join(' · ')}
                                        </p>
                                      </div>
                                      <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[#94A3B8]" />
                                    </Link>
                                  </li>
                                ))}
                              </ul>
                              {totalMatches > suggestions.length && (
                                <button
                                  type="button"
                                  onClick={handleSearchSubmit}
                                  className="mt-2 w-full rounded-lg bg-[#F4FAF3] py-2 text-xs font-semibold text-[#25A85D] hover:bg-[#EAF8EF] transition-colors cursor-pointer"
                                >
                                  View all {totalMatches.toLocaleString()} results
                                </button>
                              )}
                            </>
                          ) : (
                            <p className="py-3 text-center text-xs text-[#6B7280]">
                              No matching products found.
                            </p>
                          )}
                        </div>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              <CallButton
                size="icon"
                variant="outline"
                className="border-transparent bg-transparent hover:border-[#D8EAD8] hover:bg-[#F4FAF3]"
              />

              <Link
                href="/contact"
                className="inline-flex h-10 items-center justify-center rounded-lg bg-[#2ECC71] px-4 sm:px-5 text-xs sm:text-sm font-semibold text-[#0F172A] transition-all duration-150 hover:bg-[#25A85D] hover:text-white whitespace-nowrap active:scale-[0.975]"
              >
                Talk to Us
              </Link>
            </div>
          </div>
        </div>

        <LandingScrollRoadmap active={pathname === '/'} scrolled={scrolled} />
      </header>

      {/* Slide-in Mobile Navigation Panel */}
      <AnimatePresence>
        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden"
            role="dialog"
            aria-modal="true"
            aria-label="Mobile navigation"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 bg-[#0F172A]/50 backdrop-blur-xs"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />

            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={TRANSITION_DRAWER}
              className="relative z-10 flex h-full w-full max-w-sm flex-col bg-white shadow-2xl"
            >
              <div className="flex items-center justify-between px-6 py-5">
                <Link
                  href="/"
                  onClick={() => setMobileOpen(false)}
                  className="flex items-center"
                >
                  <Image
                    src="/images/logo.png"
                    alt={contact.businessName}
                    width={120}
                    height={36}
                    className="h-8 w-auto object-contain"
                  />
                </Link>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-[#6B7280] hover:bg-[#F7FBF7] hover:text-[#111827] cursor-pointer"
                  aria-label="Close navigation menu"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>

              {/* Prominent Mobile Search */}
              <div className="px-6 pb-5">
                <form onSubmit={handleSearchSubmit} className="relative">
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    placeholder="Search products or SKU..."
                    aria-label="Search products"
                    className="h-12 w-full rounded-lg bg-[#F7FBF7] pl-10 pr-4 text-sm text-[#111827] placeholder:text-[#6B7280] ring-1 ring-[#D8EAD8] focus:bg-white focus:ring-[#2ECC71] focus:outline-none"
                  />
                </form>
              </div>

              <nav className="flex-1 overflow-y-auto px-6 pb-6 space-y-6">
                <div className="flex flex-col space-y-1">
                  {[
                    { label: 'Home', href: '/' },
                    { label: 'Shop Batteries', href: '/products' },
                    { label: 'Brands', href: '/#brands' },
                    { label: 'Battery Guide', href: '/#power-solutions' },
                    { label: 'About Us', href: '/about' },
                    { label: 'Contact', href: '/contact' },
                  ].map((item) => (
                    <Link
                      key={item.label}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      className="rounded-lg px-2 py-3 text-lg font-semibold text-[#111827] transition-colors hover:bg-[#F7FBF7] hover:text-[#25A85D]"
                    >
                      {item.label}
                    </Link>
                  ))}
                </div>

                <div>
                  <p className="px-2 mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-[#6B7280]">
                    Categories
                  </p>
                  <div className="flex flex-col space-y-0.5">
                    {realCategories.map((cat) => (
                      <Link
                        key={cat.name}
                        href={`/products?category=${encodeURIComponent(cat.name)}`}
                        onClick={() => setMobileOpen(false)}
                        className="flex items-center justify-between rounded-lg px-2 py-2.5 text-sm font-medium text-[#334155] transition-colors hover:bg-[#F7FBF7] hover:text-[#25A85D]"
                      >
                        <span>{cat.name}</span>
                        {cat.count > 0 && (
                          <span className="font-mono text-xs text-[#6B7280] tabular-nums">
                            {cat.count.toLocaleString()}
                          </span>
                        )}
                      </Link>
                    ))}
                  </div>
                </div>
              </nav>

              <div className="bg-[#F7FBF7] p-6 space-y-2.5">
                {contact.whatsapp ? (
                  <WhatsAppButton
                    label="WhatsApp Us"
                    size="md"
                    variant="primary"
                    fullWidth
                    onClick={() => setMobileOpen(false)}
                  />
                ) : (
                  <Link
                    href="/contact"
                    onClick={() => setMobileOpen(false)}
                    className="flex h-12 w-full items-center justify-center rounded-lg bg-[#2ECC71] text-sm font-semibold text-[#0F172A] transition-colors hover:bg-[#25A85D] hover:text-white"
                  >
                    Talk to Us
                  </Link>
                )}
                <CallButton
                  label="Call Now"
                  showNumber
                  size="md"
                  variant="outline"
                  fullWidth
                  onClick={() => setMobileOpen(false)}
                />
                <div className="pt-1 text-center">
                  <Link
                    href="/admin?tab=excel"
                    onClick={() => setMobileOpen(false)}
                    className="text-xs font-medium text-[#6B7280] hover:text-[#111827] transition-colors"
                  >
                    Admin Portal
                  </Link>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};

export default Header;

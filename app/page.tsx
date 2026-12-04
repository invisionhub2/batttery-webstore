import { fetchProducts } from '@/features/products/actions/get-products';
import {
  HeroSection,
  CategoryGrid,
  FeaturedProducts,
  PowerSolutionsSection,
  FeaturedBrands,
  TrustSection,
  NewsletterCTA,
} from '@/components/sections';

export const dynamic = 'force-dynamic';

const BATTERY_POWER_PATTERN =
  /\b(battery|batteries|inverter|ups|solar|backup|charger|power\s*supply)\b/i;

const CATEGORY_ORDER = [
  'Switches',
  'Batteries',
  'Solar Batteries',
  'Lithium Batteries',
  'Distribution Boards',
  'MCCB & Protection',
  'Sockets',
  'Data Accessories',
  'Accessories',
  'Floor Sockets',
  'Isolators',
];

function extractFirstImageUrl(images: unknown): string | null {
  if (!images) return null;
  if (Array.isArray(images)) {
    const first = images[0];
    return typeof first === 'string' && first.trim().startsWith('http') ? first.trim() : null;
  }
  if (typeof images === 'string') {
    try {
      const parsed = JSON.parse(images);
      if (Array.isArray(parsed) && typeof parsed[0] === 'string' && parsed[0].startsWith('http')) {
        return parsed[0].trim();
      }
    } catch {
      const trimmed = images.trim();
      if (trimmed.startsWith('http')) return trimmed;
    }
  }
  return null;
}

/** Prefer crisp high-resolution manufacturer PIM & Cloudinary images over low-res external links */
function imageQualityScore(images: unknown): number {
  const url = extractFirstImageUrl(images);
  if (!url) return 0;
  if (url.includes('assets.legrand.com') && url.includes('-1000.')) return 5;
  if (url.includes('assets.legrand.com') && (url.includes('-WEB-R.') || url.includes('-WEB-F.'))) {
    return 4;
  }
  if (url.includes('assets.legrand.com')) return 3;
  if (url.includes('res.cloudinary.com')) return 3;
  return 1;
}

export default async function HomePage() {
  const { product: products = [], error } = await fetchProducts();

  const categoryCounts = new Map<string, number>();
  const brandCounts = new Map<string, number>();

  for (const item of products) {
    if (item.category?.trim()) {
      const cat = item.category.trim();
      categoryCounts.set(cat, (categoryCounts.get(cat) ?? 0) + 1);
    }
    if (item.brand?.trim()) {
      const brand = item.brand.trim();
      brandCounts.set(brand, (brandCounts.get(brand) ?? 0) + 1);
    }
  }

  const realCategorySummary = Array.from(categoryCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => {
      const ia = CATEGORY_ORDER.findIndex((c) => c.toLowerCase() === a.name.toLowerCase());
      const ib = CATEGORY_ORDER.findIndex((c) => c.toLowerCase() === b.name.toLowerCase());
      const rankA = ia === -1 ? 999 : ia;
      const rankB = ib === -1 ? 999 : ib;
      if (rankA !== rankB) return rankA - rankB;
      return b.count - a.count;
    });

  const realBrandSummary = Array.from(brandCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const prioritized = [...products].sort(
    (a, b) => imageQualityScore(b.images) - imageQualityScore(a.images)
  );

  const isSwitch = (p: (typeof products)[number]) =>
    (p.category || '').toLowerCase().includes('switch');
  const isBatteryDirect = (p: (typeof products)[number]) =>
    BATTERY_POWER_PATTERN.test(p.category || '') || BATTERY_POWER_PATTERN.test(p.name || '');
  const isPowerSystem = (p: (typeof products)[number]) => {
    const cat = (p.category || '').toLowerCase();
    return (
      isBatteryDirect(p) ||
      cat.includes('mccb') ||
      cat.includes('protection') ||
      cat.includes('board') ||
      cat.includes('isolator')
    );
  };
  const isAccessory = (p: (typeof products)[number]) =>
    (p.category || '').trim().toLowerCase() === 'accessories';

  // Preserve exact insertion order so the first 8 items ("Featured" tab) are:
  // 4 Switches -> 2 Batteries / Chargers / Power Protection -> 2 Accessories
  const featuredMap = new Map<string, (typeof products)[number]>();
  const addUpTo = (predicate: (p: (typeof products)[number]) => boolean, count: number) => {
    let added = 0;
    for (const item of prioritized) {
      if (added >= count) break;
      if (!featuredMap.has(item.id) && predicate(item)) {
        featuredMap.set(item.id, item);
        added++;
      }
    }
  };

  // Curated default 8-item mix seen immediately in Featured Products
  addUpTo(isSwitch, 4);
  addUpTo(isBatteryDirect, 2);
  // Fill remaining battery/power slots (up to 6 total) with MCCB / Distribution power items
  if (featuredMap.size < 6) {
    addUpTo(isPowerSystem, 6 - featuredMap.size);
  }
  addUpTo(isAccessory, 2);

  // Additional high-resolution records so individual category tabs each show 8 crisp items
  addUpTo(isSwitch, 8);
  addUpTo(isBatteryDirect, 8);
  addUpTo(isPowerSystem, 8);
  addUpTo(isAccessory, 8);

  const featuredProducts = Array.from(featuredMap.values());

  return (
    <div className="flex flex-col min-h-screen bg-white">
      {/* SECTION 1 — HERO */}
      <HeroSection />

      {/* SECTION 2 — SHOP BY CATEGORY */}
      <CategoryGrid categorySummary={realCategorySummary} />

      {/* SECTION 3 — FEATURED PRODUCTS */}
      <FeaturedProducts
        products={featuredProducts}
        totalProducts={products.length}
        error={error}
      />

      {/* SECTION 4 — POWER SOLUTIONS */}
      <PowerSolutionsSection />

      {/* SECTION 5 — BRANDS */}
      <FeaturedBrands brands={realBrandSummary} />

      {/* SECTION 6 — PRODUCT GUIDANCE & WHY CHOOSE US */}
      <TrustSection
        totalProducts={products.length}
        totalCategories={realCategorySummary.length}
        totalBrands={realBrandSummary.length}
        categories={realCategorySummary}
      />

      {/* SECTION 7 — CONTACT CALL TO ACTION */}
      <NewsletterCTA />
    </div>
  );
}

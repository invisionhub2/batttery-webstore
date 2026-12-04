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
    .sort((a, b) => b.count - a.count);

  const realBrandSummary = Array.from(brandCounts.entries())
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  const hasImage = (item: (typeof products)[number]) => {
    if (!item.images) return false;
    if (Array.isArray(item.images)) return item.images.length > 0 && Boolean(item.images[0]);
    return typeof item.images === 'string' && item.images.trim().length > 2;
  };

  // Serialize only the up-to-8 featured records needed per tab so the homepage stays fast
  const prioritized = [...products].sort((a, b) => Number(hasImage(b)) - Number(hasImage(a)));
  const featuredMap = new Map<string, (typeof products)[number]>();
  const addSlice = (predicate: (p: (typeof products)[number]) => boolean) => {
    let added = 0;
    for (const item of prioritized) {
      if (predicate(item)) {
        featuredMap.set(item.id, item);
        added++;
        if (added >= 8) break;
      }
    }
  };

  addSlice(() => true);
  addSlice((p) => (p.category || '').toLowerCase().includes('accessories'));
  addSlice((p) => {
    const cat = (p.category || '').toLowerCase();
    return cat.includes('switch') || cat.includes('socket');
  });
  addSlice((p) => {
    const cat = (p.category || '').toLowerCase();
    return (
      cat.includes('mccb') ||
      cat.includes('protection') ||
      cat.includes('isolator') ||
      cat.includes('board')
    );
  });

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

import ProductGallery from '@/components/product/ProductGallery';
import ProductDetails from '@/components/product/ProductDetails';
import SpecificationsTable from '@/components/product/SpecificationsTable';
import { ProductBreadcrumbs } from '@/features/products/components/detail/ProductBreadcrumbs';
import { RelatedProductsSection } from '@/features/products/components/detail/RelatedProductsSection';
import { WhatsAppButton } from '@/components/contact/WhatsAppButton';
import { CallButton } from '@/components/contact/CallButton';
import { Product } from '@/database/types';

type ProductDetailViewProps = {
  product: Product;
  relatedProducts: Product[];
};

export function ProductDetailView({ product, relatedProducts }: ProductDetailViewProps) {
  const galleryImages: string[] = (() => {
    if (!product.images) return [];
    try {
      const parsed = JSON.parse(product.images);
      return Array.isArray(parsed) ? parsed : [product.images];
    } catch {
      return [product.images];
    }
  })();

  const isOutOfStock = product.stockStatus === 'Out of Stock';

  return (
    <div className="min-h-screen bg-[#F7FBF7] pb-24 lg:pb-16">
      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6 lg:px-8">
        <ProductBreadcrumbs product={product} />

        {/* Main split product panel: sticky gallery left, contiguous enquiry details right */}
        <section className="mb-8 rounded-2xl border border-[#E7F0E7] bg-white p-5 sm:p-8">
          <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:gap-12">
            <div className="lg:col-span-6 lg:sticky lg:top-24 lg:self-start">
              <ProductGallery productName={product.name ?? 'Product'} images={galleryImages} />
            </div>
            <div className="lg:col-span-6">
              <ProductDetails product={product} />
            </div>
          </div>
        </section>

        {/* Specifications & Overview */}
        <section className="mb-12 rounded-2xl border border-[#E7F0E7] bg-white p-5 sm:p-8">
          <SpecificationsTable product={product} />
        </section>

        {/* Related Products */}
        <RelatedProductsSection products={relatedProducts} />
      </div>

      {/* Subtle, non-obstructive mobile WhatsApp + Call action bar */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-[#E7F0E7] bg-white/95 backdrop-blur-md px-4 py-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))] shadow-[0_-6px_20px_-8px_rgba(15,23,42,0.12)] lg:hidden">
        <div className="mx-auto flex max-w-xl items-center justify-between gap-2.5">
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-[#111827]">{product.name}</p>
            <p
              className={`truncate text-[11px] font-medium ${
                isOutOfStock ? 'text-slate-500' : 'text-emerald-700'
              }`}
            >
              {product.stockStatus ?? 'In Stock'}
              {product.sku ? ` · ${product.sku}` : ''}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <CallButton size="icon" variant="outline" />
            <WhatsAppButton
              product={{
                id: product.id,
                name: product.name ?? 'Product',
                sku: product.sku,
                slug: product.slug,
              }}
              label="WhatsApp"
              size="sm"
              variant="primary"
            />
          </div>
        </div>
      </div>
    </div>
  );
}

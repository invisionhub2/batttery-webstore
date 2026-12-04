import { FilterState } from '@/components/product/FilterSidebar';
import { Product } from './product.type';

export type ProductList = Product[];

export type ProductFilter = FilterState;

export type SortOption =
    | 'popular'
    | 'rating'
    | 'newest'
    | 'name-asc';

export type ViewMode = 'grid' | 'list';
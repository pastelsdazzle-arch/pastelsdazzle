export type BagCategorySlug = string;

export interface ProductVariant {
  id: string;
  productId: string;
  colorName: string;
  colorHex: string;
  sku: string;
  stock: number;
}

export interface ProductImage {
  id: string;
  productId: string;
  url: string;
  alt: string;
  isPrimary: boolean;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  description: string;
  priceCents: number;
  compareAtPriceCents: number;
  badge?: string | null;
  categorySlug: string;
  categoryName: string;
  material: string;
  dimensions: string;
  weight: string;
  /** Packed weight for the shipping charge; 0 = not filled in. */
  weightGrams: number;
  careInstructions: string[];
  highlights: string[];
  rating: number;
  reviewCount: number;
  featured: boolean;
  images: ProductImage[];
  variants: ProductVariant[];
}

export interface CategoryOption {
  slug: BagCategorySlug;
  label: string;
}

export interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

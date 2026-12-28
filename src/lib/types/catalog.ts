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
  /** The colour this photo shows; empty = every colour. */
  variantId?: string | null;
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
  /** Photo chosen in the admin. */
  imageUrl?: string | null;
}

export interface CartItem {
  product: Product;
  variant: ProductVariant;
  quantity: number;
}

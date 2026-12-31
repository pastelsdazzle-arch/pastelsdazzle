'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Heart,
  Minus,
  Plus,
  ShieldCheck,
  Sparkles,
  Star,
  Truck,
} from 'lucide-react';
import { useCart } from '@/components/CartProvider';
import { SiteFooter } from '@/components/SiteFooter';
import { SiteHeader } from '@/components/SiteHeader';
import { SHIPPING_TIMES } from '@/lib/business';
import { formatPrice, getDiscountPercent } from '@/lib/format';
import { shippingCharge } from '@/lib/shipping';
import { defaultVariant, maxQtyFor, photosFor, primaryImage, storeApi } from '@/lib/storefront';
import type { Product } from '@/lib/types/catalog';

/** Shipping for one of this bag, once the shopper has checked a pincode. */
const shippingNote = (product: Product, pincode: string) =>
  `Shipping for one bag is ${formatPrice(shippingCharge(pincode, [{ weightGrams: product.weightGrams, quantity: 1 }]))}.`;

interface ProductDetailClientProps {
  product: Product;
  relatedProducts: Product[];
}

export function ProductDetailClient({
  product,
  relatedProducts,
}: ProductDetailClientProps) {
  const router = useRouter();
  const {
    wishlist,
    addToCart,
    toggleWishlist,
    openCart,
    cart,
    syncCatalog,
  } = useCart();

  const [selectedVariantId, setSelectedVariantId] = useState(
    defaultVariant(product)?.id ?? ''
  );
  const [photoIdx, setPhotoIdx] = useState(0);
  const [quantity, setQuantity] = useState(1);
  const [pincodeOpen, setPincodeOpen] = useState(false);
  const [pincode, setPincode] = useState('');
  const [pincodeBusy, setPincodeBusy] = useState(false);
  const [pincodeError, setPincodeError] = useState<string | null>(null);
  const [checkedPincode, setCheckedPincode] = useState<{ pincode: string; minDays: number; maxDays: number } | null>(null);

  // Fresh product data from the server: refresh any saved bag lines for it.
  useEffect(() => {
    syncCatalog([product, ...relatedProducts]);
  }, [product, relatedProducts, syncCatalog]);

  const selectedVariant =
    product.variants.find((v) => v.id === selectedVariantId) ??
    product.variants[0];
  const maxQty = selectedVariant ? maxQtyFor(selectedVariant) : 0;
  const soldOut = maxQty === 0;
  const photos = photosFor(product, selectedVariant?.id);
  const mainImage = photos[photoIdx] ?? photos[0]!;

  // Keep the chosen quantity within what this colourway has in stock.
  useEffect(() => {
    setQuantity((q) => Math.max(1, Math.min(q, maxQty || 1)));
  }, [maxQty]);

  const checkPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    const pin = pincode.trim();
    if (!/^[1-9]\d{5}$/.test(pin)) {
      setPincodeError('Enter a valid 6-digit pincode');
      return;
    }
    setPincodeBusy(true);
    setPincodeError(null);
    try {
      const r = await storeApi<{ pincode: string; serviceable: boolean; minDays: number; maxDays: number }>(
        `/api/pincode/${pin}`
      );
      if (!r.serviceable) {
        setPincodeError(`Sorry, we don't deliver to ${pin} yet.`);
        setCheckedPincode(null);
      } else {
        setCheckedPincode({ pincode: r.pincode, minDays: r.minDays, maxDays: r.maxDays });
        setPincodeOpen(false);
      }
    } catch (err) {
      setPincodeError((err as Error).message);
    } finally {
      setPincodeBusy(false);
    }
  };

  const handleAdd = () => {
    if (!selectedVariant || soldOut) return;
    if (addToCart(product, selectedVariant, quantity)) openCart();
  };
  /** Straight to checkout. Also works when the bag already holds all that is available of this colour. */
  const handleBuyNow = () => {
    if (!selectedVariant || soldOut) return;
    if (addToCart(product, selectedVariant, quantity) || cart.some((c) => c.variant.id === selectedVariant.id)) {
      router.push('/checkout');
    }
  };
  const discountPercent = getDiscountPercent(
    product.priceCents,
    product.compareAtPriceCents
  );
  const isSaved = wishlist.includes(product.id);

  return (
    <div>
      {/* Announcement Bar */}
      <div className="announcement-bar">
        Pan-India Delivery &nbsp;•&nbsp; Festive &amp; Wedding Edit
      </div>

      <SiteHeader />

      <main className="container" style={{ paddingTop: 32, paddingBottom: 72 }}>
        {/* Breadcrumb */}
        <div className="pdp-breadcrumb">
          <Link href="/" className="pdp-back-link">
            <ArrowLeft size={15} /> Back to Storefront
          </Link>
          <span>/</span>
          <span>{product.categoryName}</span>
          <span>/</span>
          <span style={{ color: 'var(--color-ink-espresso)', fontWeight: 500 }}>
            {product.name}
          </span>
        </div>

        {/* Product Detail Grid */}
        <div className="pdp-grid">
          {/* Left: Studio Photography + Color Options */}
          <div className="pdp-gallery">
            <div className="pdp-main-image">
              {product.badge && (
                <span className="product-badge">{product.badge}</span>
              )}
              <Image
                src={mainImage.url}
                alt={mainImage.alt}
                fill
                loading="eager"
                fetchPriority="high"
                sizes="(max-width: 960px) 100vw, 50vw"
                style={{ objectFit: 'cover' }}
              />
            </div>

            {photos.length > 1 && (
              <div className="pdp-photos" role="group" aria-label="More photos">
                {photos.map((photo, i) => (
                  <button
                    key={photo.url}
                    type="button"
                    className={photo === mainImage ? 'active' : ''}
                    aria-label={`Photo ${i + 1} of ${photos.length}`}
                    aria-pressed={photo === mainImage}
                    onClick={() => setPhotoIdx(i)}
                  >
                    <Image src={photo.url} alt="" fill sizes="76px" style={{ objectFit: 'cover' }} />
                  </button>
                ))}
              </div>
            )}

            {/* Colorway Thumbnail Cards directly below the product image */}
            <div style={{ marginTop: 16 }}>
              <div className="pdp-label">
                Colorway: <strong>{selectedVariant?.colorName}</strong>
              </div>
              <div className="pdp-variant-cards">
                {product.variants.map((variant) => {
                  const active = variant.id === selectedVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setPhotoIdx(0);
                      }}
                      className={`pdp-variant-card ${active ? 'active' : ''}`}
                    >
                      <div className="pdp-variant-thumb">
                        <Image
                          src={photosFor(product, variant.id)[0]!.url}
                          alt={variant.colorName}
                          fill
                          sizes="120px"
                          style={{ objectFit: 'cover' }}
                        />
                        <span
                          className="swatch-dot"
                          style={{
                            position: 'absolute',
                            bottom: 6,
                            right: 6,
                            backgroundColor: variant.colorHex,
                          }}
                        />
                      </div>
                      <span className="pdp-variant-name">{variant.colorName}</span>
                      <span className="pdp-variant-price">
                        {variant.stock > 0 ? formatPrice(product.priceCents) : 'Sold out'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Right: Pricing, Pincode, Sharp CTAs, Delivery Range & Details */}
          <div className="pdp-info-card">
            <div className="product-category" style={{ marginBottom: 8 }}>
              {product.categoryName} &nbsp;•&nbsp; SKU {selectedVariant?.sku}
            </div>

            <h1 className="pdp-title">{product.name}</h1>

            <div className="pdp-rating-row">
              <span className="pdp-stars">
                <Star size={15} fill="currentColor" /> {product.rating}
              </span>
              <span style={{ color: 'var(--color-ink-cocoa)', fontSize: '0.86rem' }}>
                ({product.reviewCount} verified client reviews)
              </span>
            </div>

            {/* Original & Sale Price */}
            <div className="pdp-price-block">
              <span className="pdp-sale-price">
                {formatPrice(product.priceCents)}
              </span>
              {product.compareAtPriceCents > product.priceCents && (
                <>
                  <span className="pdp-original-price">
                    {formatPrice(product.compareAtPriceCents)}
                  </span>
                  <span className="pdp-save-badge">{discountPercent}% OFF</span>
                </>
              )}
            </div>

            {/* Pincode Delivery Checker */}
            <div className="pdp-pincode-box">
              <div className="pdp-pincode-top">
                <div className="pdp-pincode-title">
                  Want to check the exact delivery date?
                </div>
                <button
                  type="button"
                  className="pdp-pincode-btn"
                  onClick={() => setPincodeOpen((prev) => !prev)}
                >
                  {pincodeOpen ? 'CLOSE' : 'ADD PINCODE'}
                </button>
              </div>
              <div className="pdp-pincode-sub">
                <Truck size={16} />
                <span>
                  {checkedPincode
                    ? `Delivers to ${checkedPincode.pincode} in ${checkedPincode.minDays}–${checkedPincode.maxDays} business days after dispatch. ${shippingNote(product, checkedPincode.pincode)}`
                    : `Delivered in ${SHIPPING_TIMES.standard} business days after dispatch to most of India.`}
                </span>
              </div>
              {pincodeOpen && (
                <form className="pdp-pincode-form" onSubmit={checkPincode}>
                  <input
                    type="text"
                    inputMode="numeric"
                    placeholder="Enter 6-digit pincode"
                    maxLength={6}
                    value={pincode}
                    onChange={(e) => {
                      setPincode(e.target.value.replace(/\D/g, ''));
                      setPincodeError(null);
                    }}
                  />
                  <button type="submit" disabled={pincodeBusy}>
                    {pincodeBusy ? '…' : 'Check'}
                  </button>
                </form>
              )}
              {pincodeError && <p className="form-error" style={{ marginTop: 8 }}>{pincodeError}</p>}
            </div>

            {/* Quantity + Wishlist */}
            <div className="pdp-qty-wishlist-row">
              <div className="pdp-qty-box">
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                >
                  <Minus size={15} />
                </button>
                <span>{quantity}</span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  disabled={quantity >= maxQty}
                  style={{ opacity: quantity >= maxQty ? 0.35 : 1 }}
                  onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                >
                  <Plus size={15} />
                </button>
              </div>

              <button
                type="button"
                className={`icon-btn ${isSaved ? 'saved' : ''}`}
                aria-label="Save to wishlist"
                onClick={() => toggleWishlist(product.id, product.name)}
                style={{
                  width: 44,
                  height: 44,
                  color: isSaved ? 'var(--color-accent-terracotta)' : undefined,
                }}
              >
                <Heart size={18} fill={isSaved ? 'currentColor' : 'none'} />
              </button>
            </div>

            {/* Sharp Rectangular ADD TO CART & BUY IT NOW Buttons */}
            <div className="pdp-cta-stack">
              <button
                type="button"
                className="pdp-btn-outline"
                disabled={soldOut}
                onClick={handleAdd}
              >
                {soldOut ? 'SOLD OUT' : `ADD TO CART - ${formatPrice(product.priceCents * quantity)}`}
              </button>
              <button
                type="button"
                className="pdp-btn-solid"
                disabled={soldOut}
                onClick={handleBuyNow}
              >
                BUY IT NOW
              </button>
            </div>

            {/* Estimated Delivery Time Range */}
            <div className="pdp-delivery-box">
              <span className="pdp-delivery-legend">
                ESTIMATED DELIVERY TIME RANGE
              </span>
              <div className="pdp-delivery-row">
                <strong>Metro cities:</strong> {SHIPPING_TIMES.metro} Business Days
              </div>
              <div className="pdp-delivery-row">
                <strong>Rest of India:</strong> {SHIPPING_TIMES.standard} Business Days
              </div>
              <div className="pdp-delivery-row">
                <strong>Remote areas:</strong> {SHIPPING_TIMES.remote} Business Days
              </div>
              <div className="pdp-delivery-note">
                Counted from dispatch. Orders are usually dispatched in {SHIPPING_TIMES.processing} business days.
              </div>
              <div className="pdp-delivery-urgent">
                Kindly reach out to us for urgent orders.
              </div>
            </div>

            <p className="pdp-description">{product.description}</p>

            {/* Specifications */}
            <div className="pdp-specs-grid">
              <div>
                <div className="pdp-spec-label">Material</div>
                <div className="pdp-spec-value">{product.material}</div>
              </div>
              <div>
                <div className="pdp-spec-label">Dimensions</div>
                <div className="pdp-spec-value">{product.dimensions}</div>
              </div>
              <div>
                <div className="pdp-spec-label">Weight</div>
                <div className="pdp-spec-value">{product.weight}</div>
              </div>
              <div>
                <div className="pdp-spec-label">Availability</div>
                <div className="pdp-spec-value">
                  {soldOut
                    ? 'Sold out in this colourway'
                    : selectedVariant.stock <= 5
                      ? `Only ${selectedVariant.stock} left`
                      : 'In Stock'}
                </div>
              </div>
            </div>

            {/* Highlights */}
            {product.highlights.length > 0 && (
              <div className="pdp-detail-box">
                <h3>Product Highlights</h3>
                <ul>
                  {product.highlights.map((item) => (
                    <li key={item}>
                      <Check size={15} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Care Instructions */}
            {product.careInstructions.length > 0 && (
              <div className="pdp-detail-box">
                <h3>Care Instructions</h3>
                <ul>
                  {product.careInstructions.map((step) => (
                    <li key={step}>
                      <Sparkles size={14} />
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {/* Delivery and guarantees */}
            <div className="pdp-trust-row" style={{ marginTop: 22 }}>
              <div className="pdp-trust-pill">
                <Truck size={16} /> Pan-India Delivery
              </div>
              <div className="pdp-trust-pill">
                <ShieldCheck size={16} /> 2-Year Atelier Warranty
              </div>
              <div className="pdp-trust-pill">
                <Sparkles size={16} /> Cotton Dust Bag Included
              </div>
            </div>
          </div>
        </div>

        {/* Related Silhouettes */}
        <section style={{ marginTop: 72 }}>
          <div className="section-header">
            <div>
              <div className="section-kicker">Complete the Wardrobe</div>
              <h2 className="section-title">You May Also Love</h2>
            </div>
            <Link href="/#collection" className="btn-secondary">
              View All Bags
            </Link>
          </div>

          <div className="product-grid">
            {relatedProducts.map((rel) => (
              <Link
                key={rel.id}
                href={`/products/${rel.slug}`}
                className="product-card"
                style={{ textDecoration: 'none', color: 'inherit' }}
              >
                <div className="product-media">
                  {rel.badge && <span className="product-badge">{rel.badge}</span>}
                  <Image
                    src={primaryImage(rel).url}
                    alt={primaryImage(rel).alt}
                    fill
                    sizes="(max-width: 680px) 100vw, 25vw"
                    style={{ objectFit: 'cover' }}
                  />
                </div>
                <div className="product-body">
                  <div className="product-category">
                    {rel.categoryName} • ★ {rel.rating}
                  </div>
                  <div className="product-name">{rel.name}</div>
                  <div className="product-bottom">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="product-price">
                        {formatPrice(rel.priceCents)}
                      </span>
                      {rel.compareAtPriceCents > rel.priceCents && (
                        <span className="card-compare-price">
                          {formatPrice(rel.compareAtPriceCents)}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}

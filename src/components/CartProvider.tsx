'use client';

import Image from 'next/image';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Minus, Plus, ShoppingBag, Sparkles, Trash2, X } from 'lucide-react';
import { Checkout, type PlacedOrder } from '@/components/Checkout';
import { TrackOrderModal } from '@/components/TrackOrder';
import { ORDER_TRACKING_ENABLED } from '@/lib/public-config';
import { publicConfig } from '@/lib/public-config';
import { formatPrice } from '@/lib/format';
import { defaultVariant, maxQtyFor, primaryImage } from '@/lib/storefront';
import type { CartItem, Product, ProductVariant } from '@/lib/types/catalog';

interface CartContextValue {
  cart: CartItem[];
  wishlist: string[];
  totalBagCount: number;
  addToCart: (product: Product, variant?: ProductVariant, quantity?: number) => boolean;
  toggleWishlist: (productId: string, name: string) => void;
  openCart: () => void;
  openTrackOrder: () => void;
  showToast: (msg: string) => void;
  /** Refresh cart snapshots (price/stock) from fresh catalogue data; `complete` also drops items no longer sold. */
  syncCatalog: (products: Product[], complete?: boolean) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

const CART_KEY = 'pd-cart-v1';
const WISHLIST_KEY = 'pd-wishlist-v1';

function readStored<T>(key: string, valid: (v: unknown) => v is T): T | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as unknown;
    return valid(v) ? v : null;
  } catch {
    return null;
  }
}

const isCart = (v: unknown): v is CartItem[] =>
  Array.isArray(v) &&
  v.every(
    (c) =>
      c &&
      typeof c === 'object' &&
      typeof (c as CartItem).quantity === 'number' &&
      typeof (c as CartItem).product?.id === 'string' &&
      Array.isArray((c as CartItem).product?.images) &&
      typeof (c as CartItem).variant?.id === 'string'
  );

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

type DrawerView = 'bag' | 'checkout' | 'done';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [view, setView] = useState<DrawerView>('bag');
  const [placed, setPlaced] = useState<PlacedOrder | null>(null);
  const [trackOpen, setTrackOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Restore the bag + wishlist saved on this device (after mount, so SSR markup matches).
  useEffect(() => {
    const storedCart = readStored(CART_KEY, isCart);
    const storedWishlist = readStored(WISHLIST_KEY, isStringArray);
    if (storedCart) setCart(storedCart);
    if (storedWishlist) setWishlist(storedWishlist);
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch {
      /* storage full / disabled */
    }
  }, [cart, hydrated]);

  useEffect(() => {
    if (!hydrated) return;
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(wishlist));
    } catch {
      /* ignore */
    }
  }, [wishlist, hydrated]);

  useEffect(() => () => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
  }, []);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToastMessage(null), 2800);
  }, []);

  const addToCart = useCallback(
    (product: Product, variant?: ProductVariant, quantity = 1) => {
      const chosen = variant ?? defaultVariant(product);
      if (!chosen) {
        showToast(`${product.name} is not available right now`);
        return false;
      }
      const max = maxQtyFor(chosen);
      if (max === 0) {
        showToast(`${product.name} (${chosen.colorName}) is sold out`);
        return false;
      }
      const existing = cart.find((c) => c.variant.id === chosen.id);
      const current = existing?.quantity ?? 0;
      const next = Math.min(max, current + Math.max(1, Math.floor(quantity)));
      if (next === current) {
        showToast(`You already have the maximum available (${max}) of ${product.name} in your bag`);
        return false;
      }
      setCart((prev) =>
        prev.some((c) => c.variant.id === chosen.id)
          ? prev.map((c) => (c.variant.id === chosen.id ? { product, variant: chosen, quantity: next } : c))
          : [...prev, { product, variant: chosen, quantity: next }]
      );
      if (view === 'done') setView('bag');
      showToast(
        next < current + quantity
          ? `Only ${max} of ${product.name} (${chosen.colorName}) available. Bag updated.`
          : `Added ${product.name} (${chosen.colorName}) to bag`
      );
      return true;
    },
    [cart, showToast, view]
  );

  const toggleWishlist = useCallback(
    (productId: string, name: string) => {
      const exists = wishlist.includes(productId);
      setWishlist((prev) => (exists ? prev.filter((id) => id !== productId) : [...prev, productId]));
      showToast(exists ? `Removed ${name} from saved` : `Saved ${name} to wishlist`);
    },
    [wishlist, showToast]
  );

  const updateQuantity = (variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.variant.id !== variantId) return c;
          const q = Math.min(maxQtyFor(c.variant), c.quantity + delta);
          return { ...c, quantity: q };
        })
        .filter((c) => c.quantity > 0)
    );
  };

  const removeFromCart = (variantId: string) => {
    setCart((prev) => prev.filter((c) => c.variant.id !== variantId));
  };

  const syncCatalog = useCallback((products: Product[], complete = false) => {
    const byVariant = new Map<string, { product: Product; variant: ProductVariant }>();
    for (const p of products) for (const v of p.variants) byVariant.set(v.id, { product: p, variant: v });
    setCart((prev) => {
      let changed = false;
      const next: CartItem[] = [];
      for (const c of prev) {
        const fresh = byVariant.get(c.variant.id);
        if (!fresh) {
          if (complete) {
            changed = true;
            continue;
          }
          next.push(c);
          continue;
        }
        const quantity = Math.min(c.quantity, maxQtyFor(fresh.variant));
        if (quantity <= 0) {
          changed = true;
          continue;
        }
        if (quantity !== c.quantity || fresh.product !== c.product || fresh.variant !== c.variant) changed = true;
        next.push({ product: fresh.product, variant: fresh.variant, quantity });
      }
      return changed ? next : prev;
    });
    if (complete) {
      const ids = new Set(products.map((p) => p.id));
      setWishlist((prev) => (prev.every((id) => ids.has(id)) ? prev : prev.filter((id) => ids.has(id))));
    }
  }, []);

  const totalBagCount = useMemo(() => cart.reduce((sum, item) => sum + item.quantity, 0), [cart]);
  const subtotalCents = useMemo(() => cart.reduce((sum, item) => sum + item.product.priceCents * item.quantity, 0), [cart]);
  const remainingForFreeShipping = Math.max(0, publicConfig.freeShippingThreshold - subtotalCents);

  const openCart = useCallback(() => {
    setCartOpen(true);
    setView((v) => (v === 'done' ? 'bag' : v));
  }, []);
  const closeCart = () => {
    setCartOpen(false);
    if (view === 'done') setView('bag');
  };
  const openTrackOrder = useCallback(() => setTrackOpen(true), []);

  const onOrderPlaced = (order: PlacedOrder) => {
    setPlaced(order);
    setCart([]);
    setView('done');
  };

  const value = useMemo<CartContextValue>(
    () => ({ cart, wishlist, totalBagCount, addToCart, toggleWishlist, openCart, openTrackOrder, showToast, syncCatalog }),
    [cart, wishlist, totalBagCount, addToCart, toggleWishlist, openCart, openTrackOrder, showToast, syncCatalog]
  );

  return (
    <CartContext.Provider value={value}>
      {children}

      {/* Shared Slide-Over Shopping Bag Drawer */}
      {cartOpen && (
        <div className="backdrop" role="dialog" aria-modal="true" aria-label="Shopping Bag" onClick={closeCart}>
          <aside className="drawer-panel" onClick={(e) => e.stopPropagation()}>
            <div
              style={{
                padding: '20px 24px',
                borderBottom: '1px solid var(--color-border-warm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div>
                <h3 className="font-serif" style={{ fontSize: '1.55rem' }}>
                  {view === 'checkout' ? 'Checkout' : view === 'done' ? 'Thank you' : `Your Bag (${totalBagCount})`}
                </h3>
                {view !== 'done' && cart.length > 0 && (
                  <p style={{ fontSize: '0.78rem', color: 'var(--color-ink-cocoa)' }}>
                    {remainingForFreeShipping === 0
                      ? 'You unlocked complimentary shipping!'
                      : `Add ${formatPrice(remainingForFreeShipping)} more for free shipping`}
                  </p>
                )}
              </div>
              <button type="button" className="icon-btn" aria-label="Close bag" onClick={closeCart}>
                <X size={18} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px' }}>
              {view === 'done' && placed ? (
                <div style={{ textAlign: 'center', padding: '44px 16px' }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: '50%',
                      background: 'var(--color-peach-primary)',
                      color: 'var(--color-accent-terracotta)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      marginBottom: 14,
                    }}
                  >
                    <Check size={24} />
                  </div>
                  <h4 className="font-serif" style={{ fontSize: '1.6rem', marginBottom: 8 }}>
                    Order {placed.orderNumber} confirmed
                  </h4>
                  <p style={{ fontSize: '0.88rem', color: 'var(--color-ink-cocoa)', marginBottom: 20 }}>
                    {placed.paymentMethod === 'cod'
                      ? `Please keep ${formatPrice(placed.total)} ready for Cash on Delivery.`
                      : `We have received your payment of ${formatPrice(placed.total)}.`}{' '}
                    {placed.email ? `We will send order updates to ${placed.email}. ` : ''}
                    {ORDER_TRACKING_ENABLED
                      ? 'Keep your order number to track your delivery.'
                      : placed.email
                        ? 'Please keep your order number in case you need to contact us.'
                        : ''}
                  </p>
                  {!placed.email && (
                    <p className="checkout-guest" style={{ marginBottom: 20 }}>
                      You did not add an email, so you will not get order updates.{' '}
                      <strong>Take a screenshot or note down {placed.orderNumber}.</strong> To check on your order,{' '}
                      <a href="/contact">contact us</a> with this number. The courier may call you on {placed.phone}.
                    </p>
                  )}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {ORDER_TRACKING_ENABLED && (
                      <button type="button" className="btn-primary" onClick={() => setTrackOpen(true)}>
                        Track this order
                      </button>
                    )}
                    <button
                      type="button"
                      className={ORDER_TRACKING_ENABLED ? 'btn-secondary' : 'btn-primary'}
                      onClick={closeCart}
                    >
                      Continue Browsing
                    </button>
                  </div>
                </div>
              ) : cart.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '56px 12px', color: 'var(--color-ink-cocoa)' }}>
                  <ShoppingBag size={36} style={{ margin: '0 auto 12px', opacity: 0.45 }} />
                  <p style={{ marginBottom: 16 }}>Your shopping bag is empty.</p>
                  <button type="button" className="btn-primary" onClick={closeCart}>
                    Explore Handbags
                  </button>
                </div>
              ) : view === 'checkout' ? (
                <Checkout cart={cart} onBack={() => setView('bag')} onComplete={onOrderPlaced} />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {cart.map(({ product, variant, quantity }) => {
                    const img = primaryImage(product);
                    const atMax = quantity >= maxQtyFor(variant);
                    return (
                      <div
                        key={variant.id}
                        style={{ display: 'flex', gap: 14, paddingBottom: 16, borderBottom: '1px solid var(--color-border-warm)' }}
                      >
                        <div
                          style={{
                            position: 'relative',
                            width: 82,
                            height: 82,
                            borderRadius: 'var(--radius-sm)',
                            overflow: 'hidden',
                            flexShrink: 0,
                            background: 'var(--color-ivory-card)',
                          }}
                        >
                          <Image src={img.url} alt={product.name} fill sizes="82px" style={{ objectFit: 'cover' }} />
                        </div>

                        <div style={{ flex: 1 }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                            <div>
                              <div className="font-serif" style={{ fontSize: '1.12rem', fontWeight: 600 }}>
                                {product.name}
                              </div>
                              <div style={{ fontSize: '0.78rem', color: 'var(--color-ink-cocoa)' }}>{variant.colorName}</div>
                            </div>
                            <button
                              type="button"
                              aria-label={`Remove ${product.name}`}
                              onClick={() => removeFromCart(variant.id)}
                              style={{ color: 'var(--color-ink-muted)' }}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 10,
                                border: '1px solid var(--color-border-warm)',
                                borderRadius: 'var(--radius-pill)',
                                padding: '3px 10px',
                                background: '#ffffff',
                              }}
                            >
                              <button type="button" aria-label="Decrease quantity" onClick={() => updateQuantity(variant.id, -1)}>
                                <Minus size={13} />
                              </button>
                              <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>{quantity}</span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                disabled={atMax}
                                style={{ opacity: atMax ? 0.35 : 1 }}
                                onClick={() => updateQuantity(variant.id, 1)}
                              >
                                <Plus size={13} />
                              </button>
                            </div>

                            <span style={{ fontWeight: 700, fontSize: '0.94rem' }}>
                              {formatPrice(product.priceCents * quantity)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {cart.length > 0 && view === 'bag' && (
              <div
                style={{
                  padding: '20px 24px 26px',
                  borderTop: '1px solid var(--color-border-warm)',
                  background: 'var(--color-peach-soft)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6, fontSize: '0.9rem' }}>
                  <span style={{ color: 'var(--color-ink-cocoa)' }}>Subtotal</span>
                  <span style={{ fontWeight: 700 }}>{formatPrice(subtotalCents)}</span>
                </div>
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 16,
                    fontSize: '0.82rem',
                    color: 'var(--color-ink-cocoa)',
                  }}
                >
                  <span>Shipping</span>
                  <span>{remainingForFreeShipping === 0 ? 'Complimentary' : formatPrice(publicConfig.shippingFee)}</span>
                </div>
                <button type="button" className="btn-primary" style={{ width: '100%' }} onClick={() => setView('checkout')}>
                  Proceed to Checkout
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {ORDER_TRACKING_ENABLED && trackOpen && (
        <TrackOrderModal
          initial={placed ? { number: placed.orderNumber, contact: placed.email || placed.phone } : undefined}
          onClose={() => setTrackOpen(false)}
        />
      )}

      {/* Shared Toast Notification */}
      {toastMessage && (
        <div className="toast-banner" role="status">
          <Sparkles size={15} />
          <span>{toastMessage}</span>
        </div>
      )}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}

'use client';

import Image from 'next/image';
import { createContext, useContext, useMemo, useState } from 'react';
import {
  Check,
  LogOut,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  User,
  X,
} from 'lucide-react';
import { BAG_FIXTURES } from '@/lib/fixtures/bags';
import { publicConfig } from '@/lib/public-config';
import { formatPrice } from '@/lib/format';
import type { CartItem, Product, ProductVariant } from '@/lib/types/catalog';

interface UserAccount {
  name: string;
  email: string;
}

interface CartContextValue {
  cart: CartItem[];
  wishlist: string[];
  totalBagCount: number;
  user: UserAccount | null;
  addToCart: (product: Product, variant?: ProductVariant, quantity?: number) => void;
  toggleWishlist: (productId: string, name: string) => void;
  openCart: () => void;
  openSignIn: () => void;
  signOut: () => void;
  showToast: (msg: string) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([
    {
      product: BAG_FIXTURES[0],
      variant: BAG_FIXTURES[0].variants[0],
      quantity: 1,
    },
  ]);
  const [wishlist, setWishlist] = useState<string[]>([
    'prod_aurelia_tote',
    'prod_paloma_baguette',
  ]);
  const [cartOpen, setCartOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [user, setUser] = useState<UserAccount | null>(null);
  const [authName, setAuthName] = useState('');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [checkoutDone, setCheckoutDone] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 2800);
  };

  const addToCart = (
    product: Product,
    variant?: ProductVariant,
    quantity = 1
  ) => {
    const chosenVariant = variant ?? product.variants[0];
    setCart((prev) => {
      const existing = prev.find(
        (c) =>
          c.product.id === product.id && c.variant.id === chosenVariant.id
      );
      if (existing) {
        return prev.map((c) =>
          c.product.id === product.id && c.variant.id === chosenVariant.id
            ? { ...c, quantity: c.quantity + quantity }
            : c
        );
      }
      return [...prev, { product, variant: chosenVariant, quantity }];
    });
    setCheckoutDone(false);
    showToast(`Added ${product.name} (${chosenVariant.colorName}) to bag`);
  };

  const toggleWishlist = (productId: string, name: string) => {
    setWishlist((prev) => {
      const exists = prev.includes(productId);
      showToast(
        exists ? `Removed ${name} from saved` : `Saved ${name} to wishlist`
      );
      return exists ? prev.filter((id) => id !== productId) : [...prev, productId];
    });
  };

  const updateQuantity = (productId: string, variantId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) =>
          c.product.id === productId && c.variant.id === variantId
            ? { ...c, quantity: c.quantity + delta }
            : c
        )
        .filter((c) => c.quantity > 0)
    );
  };

  const removeFromCart = (productId: string, variantId: string) => {
    setCart((prev) =>
      prev.filter(
        (c) => !(c.product.id === productId && c.variant.id === variantId)
      )
    );
  };

  const totalBagCount = useMemo(
    () => cart.reduce((sum, item) => sum + item.quantity, 0),
    [cart]
  );

  const subtotalCents = useMemo(
    () =>
      cart.reduce(
        (sum, item) => sum + item.product.priceCents * item.quantity,
        0
      ),
    [cart]
  );

  const freeShippingThreshold = publicConfig.freeShippingThreshold;
  const remainingForFreeShipping = Math.max(
    0,
    freeShippingThreshold - subtotalCents
  );

  const signOut = () => {
    setUser(null);
    setAuthOpen(false);
    showToast('Signed out of your Pastels Dazzle account');
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        wishlist,
        totalBagCount,
        user,
        addToCart,
        toggleWishlist,
        openCart: () => setCartOpen(true),
        openSignIn: () => setAuthOpen(true),
        signOut,
        showToast,
      }}
    >
      {children}

      {/* Shared Slide-Over Shopping Bag Drawer */}
      {cartOpen && (
        <div
          className="backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Shopping Bag"
          onClick={() => setCartOpen(false)}
        >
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
                  Your Bag ({totalBagCount})
                </h3>
                <p
                  style={{
                    fontSize: '0.78rem',
                    color: 'var(--color-ink-cocoa)',
                  }}
                >
                  {remainingForFreeShipping === 0
                    ? 'You unlocked complimentary express shipping!'
                    : `Add ${formatPrice(remainingForFreeShipping)} more for free express shipping`}
                </p>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close bag"
                onClick={() => setCartOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ flex: 1, overflowY: 'auto', padding: '18px 24px' }}>
              {checkoutDone ? (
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
                  <h4
                    className="font-serif"
                    style={{ fontSize: '1.6rem', marginBottom: 8 }}
                  >
                    Order Preview Confirmed
                  </h4>
                  <p
                    style={{
                      fontSize: '0.88rem',
                      color: 'var(--color-ink-cocoa)',
                      marginBottom: 20,
                    }}
                  >
                    Stage A UI Preview complete. Your Pastels Dazzle carryalls
                    are ready for checkout integration in Stage B.
                  </p>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={() => {
                      setCheckoutDone(false);
                      setCartOpen(false);
                    }}
                  >
                    Continue Browsing
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <div
                  style={{
                    textAlign: 'center',
                    padding: '56px 12px',
                    color: 'var(--color-ink-cocoa)',
                  }}
                >
                  <ShoppingBag
                    size={36}
                    style={{ margin: '0 auto 12px', opacity: 0.45 }}
                  />
                  <p style={{ marginBottom: 16 }}>Your shopping bag is empty.</p>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => setCartOpen(false)}
                  >
                    Explore Handbags
                  </button>
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                  {cart.map(({ product, variant, quantity }) => (
                    <div
                      key={`${product.id}-${variant.id}`}
                      style={{
                        display: 'flex',
                        gap: 14,
                        paddingBottom: 16,
                        borderBottom: '1px solid var(--color-border-warm)',
                      }}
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
                        <Image
                          src={product.images[0].url}
                          alt={product.name}
                          fill
                          sizes="82px"
                          style={{ objectFit: 'cover' }}
                        />
                      </div>

                      <div style={{ flex: 1 }}>
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'flex-start',
                            gap: 8,
                          }}
                        >
                          <div>
                            <div
                              className="font-serif"
                              style={{ fontSize: '1.12rem', fontWeight: 600 }}
                            >
                              {product.name}
                            </div>
                            <div
                              style={{
                                fontSize: '0.78rem',
                                color: 'var(--color-ink-cocoa)',
                              }}
                            >
                              {variant.colorName}
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label="Remove item"
                            onClick={() => removeFromCart(product.id, variant.id)}
                            style={{ color: 'var(--color-ink-muted)' }}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            marginTop: 12,
                          }}
                        >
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
                            <button
                              type="button"
                              aria-label="Decrease quantity"
                              onClick={() =>
                                updateQuantity(product.id, variant.id, -1)
                              }
                            >
                              <Minus size={13} />
                            </button>
                            <span style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                              {quantity}
                            </span>
                            <button
                              type="button"
                              aria-label="Increase quantity"
                              onClick={() =>
                                updateQuantity(product.id, variant.id, 1)
                              }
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
                  ))}
                </div>
              )}
            </div>

            {cart.length > 0 && !checkoutDone && (
              <div
                style={{
                  padding: '20px 24px 26px',
                  borderTop: '1px solid var(--color-border-warm)',
                  background: 'var(--color-peach-soft)',
                }}
              >
                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    marginBottom: 6,
                    fontSize: '0.9rem',
                  }}
                >
                  <span style={{ color: 'var(--color-ink-cocoa)' }}>Subtotal</span>
                  <span style={{ fontWeight: 700 }}>
                    {formatPrice(subtotalCents)}
                  </span>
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
                  <span>
                    {remainingForFreeShipping === 0 ? 'Complimentary' : formatPrice(publicConfig.shippingFee)}
                  </span>
                </div>
                <button
                  type="button"
                  className="btn-primary"
                  style={{ width: '100%' }}
                  onClick={() => {
                    setCheckoutDone(true);
                    setCart([]);
                  }}
                >
                  Proceed to Checkout
                </button>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Sign In & Account Management Modal */}
      {authOpen && (
        <div
          className="modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Account Sign In"
          onClick={() => setAuthOpen(false)}
        >
          <div
            className="modal-card"
            style={{
              maxWidth: 440,
              gridTemplateColumns: '1fr',
              padding: '28px 26px',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Close sign in"
              onClick={() => setAuthOpen(false)}
              style={{
                position: 'absolute',
                top: 14,
                right: 14,
                width: 34,
                height: 34,
                borderRadius: '50%',
                background: 'var(--color-peach-soft)',
                border: '1px solid var(--color-border-warm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <X size={17} />
            </button>

            {user ? (
              <div>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    borderRadius: '50%',
                    background: 'var(--color-peach-primary)',
                    border: '1px solid var(--color-border-warm)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: 'var(--color-accent-terracotta)',
                    marginBottom: 14,
                  }}
                >
                  <User size={22} />
                </div>
                <div className="section-kicker" style={{ marginBottom: 4 }}>
                  Signed In
                </div>
                <h3 className="font-serif" style={{ fontSize: '1.7rem', marginBottom: 4 }}>
                  {user.name}
                </h3>
                <p
                  style={{
                    fontSize: '0.86rem',
                    color: 'var(--color-ink-cocoa)',
                    marginBottom: 20,
                  }}
                >
                  {user.email}
                </p>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '1fr 1fr',
                    gap: 10,
                    marginBottom: 20,
                  }}
                >
                  <div className="craft-box" style={{ padding: 14 }}>
                    <div className="pdp-spec-label">Saved Wishlist</div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                      {wishlist.length} bags
                    </div>
                  </div>
                  <div className="craft-box" style={{ padding: 14 }}>
                    <div className="pdp-spec-label">Shopping Bag</div>
                    <div style={{ fontWeight: 700, fontSize: '1.1rem' }}>
                      {totalBagCount} items
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      setAuthOpen(false);
                      setCartOpen(true);
                    }}
                  >
                    Manage Bag &amp; Checkout
                  </button>
                  <button
                    type="button"
                    className="btn-secondary"
                    onClick={signOut}
                  >
                    <LogOut size={15} /> Sign Out
                  </button>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!authEmail.trim()) return;
                  const displayName =
                    authName.trim() || authEmail.split('@')[0];
                  setUser({ name: displayName, email: authEmail.trim() });
                  setAuthPassword('');
                  setAuthOpen(false);
                  showToast(`Welcome, ${displayName}`);
                }}
              >
                <div className="section-kicker" style={{ marginBottom: 4 }}>
                  Client Account
                </div>
                <h3
                  className="font-serif"
                  style={{ fontSize: '1.8rem', marginBottom: 6 }}
                >
                  Sign In to Pastels Dazzle
                </h3>
                <p
                  style={{
                    fontSize: '0.86rem',
                    color: 'var(--color-ink-cocoa)',
                    marginBottom: 20,
                  }}
                >
                  Manage your saved silhouettes, orders, and shopping bag.
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <input
                    type="text"
                    placeholder="Full Name"
                    value={authName}
                    onChange={(e) => setAuthName(e.target.value)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border-warm)',
                      background: '#ffffff',
                      fontSize: '0.9rem',
                    }}
                  />
                  <input
                    type="email"
                    required
                    placeholder="Email Address"
                    value={authEmail}
                    onChange={(e) => setAuthEmail(e.target.value)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border-warm)',
                      background: '#ffffff',
                      fontSize: '0.9rem',
                    }}
                  />
                  <input
                    type="password"
                    required
                    placeholder="Password"
                    value={authPassword}
                    onChange={(e) => setAuthPassword(e.target.value)}
                    style={{
                      padding: '12px 14px',
                      borderRadius: 'var(--radius-sm)',
                      border: '1px solid var(--color-border-warm)',
                      background: '#ffffff',
                      fontSize: '0.9rem',
                    }}
                  />
                  <button
                    type="submit"
                    className="btn-primary"
                    style={{ marginTop: 6, width: '100%' }}
                  >
                    Sign In
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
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

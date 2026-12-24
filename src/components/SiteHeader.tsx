'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { ArrowRight, Heart, Menu, Package, Search, ShoppingBag, X } from 'lucide-react';
import { useCart } from '@/components/CartProvider';
import { ProductSearch } from '@/components/ProductSearch';
import { WhatsAppButton } from '@/components/WhatsAppButton';
import { ORDER_TRACKING_ENABLED } from '@/lib/public-config';
import type { Product } from '@/lib/types/catalog';

const NAV = [
  { label: 'Categories', hash: '#categories' },
  { label: 'Best Sellers', hash: '#best-sellers' },
  { label: 'New Collection', hash: '#new-arrivals' },
  { label: 'Reels', hash: '#reels' },
  { label: 'All Bags', hash: '#collection' },
];

const MENU = [
  { label: 'New Collection', hash: '#new-arrivals' },
  { label: 'Shop by Category', hash: '#categories' },
  { label: 'Best Sellers', hash: '#best-sellers' },
  { label: 'The Carryall Collection', hash: '#collection' },
  { label: 'Our Story', hash: '#know-our-brand' },
  { label: 'Bag Reels & Styling', hash: '#reels' },
  { label: 'Client Testimonials', hash: '#testimonials' },
];

/**
 * Shop header. Phones and portrait tablets: menu, centred logo, search and bag icons.
 * Wider screens: logo, links and (from 1200px) an always-visible search box.
 */
export function SiteHeader({
  home = false,
  chat = true,
  products,
}: {
  home?: boolean;
  /** Floating contact button; off at checkout, where it would sit over the pay button. */
  chat?: boolean;
  products?: Product[];
}) {
  const { wishlist, totalBagCount, openCart, openTrackOrder, showToast } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchRef = useRef<HTMLDivElement>(null);
  const to = (hash: string) => (home ? hash : `/${hash}`);
  const showWishlist = () => showToast(`${wishlist.length} silhouettes saved in your wishlist`);

  const toggleSearch = () => {
    // Rendered synchronously so the focus happens inside the tap: iPhones only open the keyboard then.
    flushSync(() => setSearchOpen(!searchOpen));
    if (!searchOpen) searchRef.current?.querySelector('input')?.focus();
  };

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <button type="button" className="icon-btn mobile-menu-btn" aria-label="Open Menu" onClick={() => setMenuOpen(true)}>
            <Menu size={18} />
          </button>

          <Link href={home ? '#top' : '/'} className="brand-wordmark">
            Pastels <span>Dazzle</span>
          </Link>

          <nav className="nav-links" aria-label="Primary Navigation">
            {NAV.map((n) => (
              <Link key={n.hash} href={to(n.hash)} className="nav-link">
                {n.label}
              </Link>
            ))}
          </nav>

          <div id="header-search" ref={searchRef} className={`header-search ${searchOpen ? 'is-open' : ''}`}>
            <ProductSearch products={products} />
          </div>

          <div className="header-actions">
            <button
              type="button"
              className="icon-btn search-toggle"
              aria-label={searchOpen ? 'Close search' : 'Search'}
              aria-expanded={searchOpen}
              aria-controls="header-search"
              onClick={toggleSearch}
            >
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>
            {ORDER_TRACKING_ENABLED && (
              <button
                type="button"
                className="icon-btn"
                aria-label="Track your order"
                title="Track your order"
                onClick={openTrackOrder}
              >
                <Package size={18} />
              </button>
            )}
            <button type="button" className="icon-btn header-wishlist" aria-label="Wishlist" onClick={showWishlist}>
              <Heart size={18} />
              {wishlist.length > 0 && <span className="cart-badge">{wishlist.length}</span>}
            </button>
            <button type="button" className="icon-btn" aria-label="Open Shopping Bag" onClick={openCart}>
              <ShoppingBag size={18} />
              {totalBagCount > 0 && <span className="cart-badge">{totalBagCount}</span>}
            </button>
          </div>
        </div>
      </header>

      {menuOpen && (
        <div
          className="backdrop menu-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          onClick={() => setMenuOpen(false)}
        >
          <aside className="drawer-panel" style={{ maxWidth: 320 }} onClick={(e) => e.stopPropagation()}>
            <div className="menu-head">
              <div className="brand-wordmark" style={{ fontSize: '1.45rem' }}>
                Pastels <span>Dazzle</span>
              </div>
              <button type="button" className="icon-btn" aria-label="Close Menu" onClick={() => setMenuOpen(false)}>
                <X size={18} />
              </button>
            </div>

            <nav className="menu-nav">
              {MENU.map((item) => (
                <Link key={item.hash} href={to(item.hash)} className="mobile-menu-link" onClick={() => setMenuOpen(false)}>
                  <span>{item.label}</span>
                  <ArrowRight size={15} />
                </Link>
              ))}
              <button
                type="button"
                className="mobile-menu-link"
                onClick={() => {
                  setMenuOpen(false);
                  showWishlist();
                }}
              >
                <span>Wishlist{wishlist.length > 0 ? ` (${wishlist.length})` : ''}</span>
                <Heart size={15} />
              </button>
              {ORDER_TRACKING_ENABLED && (
                <button
                  type="button"
                  className="mobile-menu-link"
                  onClick={() => {
                    setMenuOpen(false);
                    openTrackOrder();
                  }}
                >
                  <span>Track Your Order</span>
                  <ArrowRight size={15} />
                </button>
              )}
            </nav>
          </aside>
        </div>
      )}

      {chat && <WhatsAppButton />}
    </>
  );
}

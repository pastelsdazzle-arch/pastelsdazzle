'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Menu,
  Package,
  Play,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import { useCart } from '@/components/CartProvider';
import { POLICY_LINKS } from '@/lib/business';
import { formatPrice } from '@/lib/format';
import { freeShippingLabel, isSoldOut, primaryImage } from '@/lib/storefront';
import type { PublicReel, PublicTestimonial } from '@/lib/services/content';
import type {
  BagCategorySlug,
  CategoryOption,
  Product,
} from '@/lib/types/catalog';

interface StorefrontClientProps {
  initialProducts: Product[];
  categories: CategoryOption[];
  /** Admin-managed content; when omitted the built-in demo content is shown. */
  testimonials?: PublicTestimonial[];
  reels?: PublicReel[];
}

interface BagReel {
  id: string;
  title: string;
  handle: string;
  duration: string;
  views: string;
  image: string;
  product?: Product;
  videoUrl?: string | null;
  linkUrl?: string | null;
}

interface ClientTestimonial {
  id: string;
  name: string;
  location: string;
  bagPurchased: string;
  image: string | null;
  quote: string;
  rating: number;
  verified: boolean;
}

const HERO_BANNERS = [
  {
    id: 'banner-1',
    src: '/images/banner-1.jpg',
    alt: 'Pastels And Dazzle bridal gold pearl-fringed embellished potli bag',
  },
  {
    id: 'banner-2',
    src: '/images/banner-2.jpg',
    alt: 'Flora Moon Bags by Pastels And Dazzle in pearl ivory and blush pink',
  },
  {
    id: 'banner-3',
    src: '/images/banner-3.jpg',
    alt: 'Festive handcrafted mirror-drop embellished bag by Pastels And Dazzle',
  },
];

const CLIENT_TESTIMONIALS: ClientTestimonial[] = [
  {
    id: 't1',
    name: 'Ananya Sharma',
    location: 'Mumbai',
    bagPurchased: 'Aurelia Structured Tote',
    image: '/images/banner-embellished-1.jpg',
    rating: 5,
    verified: true,
    quote:
      'The beadwork and pastel peach finish are even more luminous in person. Every pearl and crystal feels securely hand-stitched.',
  },
  {
    id: 't2',
    name: 'Claire Moreau',
    location: 'Paris',
    bagPurchased: 'Lumière Pleated Clutch',
    image: '/images/banner-embellished-2.jpg',
    rating: 5,
    verified: true,
    quote:
      'I carried my embellished evening clutch to three weddings this season—the champagne gold threadwork catches every light.',
  },
  {
    id: 't3',
    name: 'Meera Kapoor',
    location: 'New Delhi',
    bagPurchased: 'Paloma Woven Baguette',
    image: '/images/banner-embellished-3.jpg',
    rating: 5,
    verified: true,
    quote:
      'Arrived in a keepsake box with a soft cotton dust bag. Truly heirloom-level craftsmanship and effortless to style.',
  },
];

type SortKey = 'featured' | 'price-asc' | 'price-desc' | 'rating';

/** Decorative fallbacks for category tiles whose products have no photo yet. */
const CATEGORY_FALLBACK_IMAGES = [
  '/images/bag-tote-peach.jpg',
  '/images/bag-crossbody-clay.jpg',
  '/images/bag-clutch-pearl.jpg',
  '/images/bag-satchel-espresso.jpg',
  '/images/bag-weekender-sand.jpg',
  '/images/bag-bucket-rose.jpg',
  '/images/bag-baguette-apricot.jpg',
  '/images/hero-editorial.jpg',
];

export function StorefrontClient({
  initialProducts,
  categories,
  testimonials,
  reels,
}: StorefrontClientProps) {
  const {
    wishlist,
    totalBagCount,
    addToCart,
    toggleWishlist,
    openCart,
    openTrackOrder,
    showToast,
    syncCatalog,
  } = useCart();

  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<BagCategorySlug>('all');
  const [sort, setSort] = useState<SortKey>('featured');

  // The homepage receives the full live catalogue: refresh saved bag items (price/stock) against it.
  useEffect(() => {
    syncCatalog(initialProducts, true);
  }, [initialProducts, syncCatalog]);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % HERO_BANNERS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const revealEls = Array.from(
      document.querySelectorAll<HTMLElement>('[data-reveal]')
    );
    const glideSections = Array.from(
      document.querySelectorAll<HTMLElement>('section:has([data-scroll-glide])')
    );
    const targets = Array.from(new Set([...revealEls, ...glideSections]));
    if (targets.length === 0) return;

    let lastScrollY = window.scrollY;
    let isScrollingDown = true;

    const handleScrollDir = () => {
      const currentY = window.scrollY;
      isScrollingDown = currentY >= lastScrollY;
      lastScrollY = currentY;
    };

    window.addEventListener('scroll', handleScrollDir, { passive: true });

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const target = entry.target as HTMLElement;
          if (!entry.isIntersecting) return;

          // Only animate when moving top-to-bottom; if scrolling backward, snap to exact position immediately
          if (!isScrollingDown || entry.boundingClientRect.top < 0) {
            const glideChild = target.querySelector<HTMLElement>('[data-scroll-glide]');
            if (glideChild) glideChild.style.transition = 'none';
            target.style.transition = 'none';
            target.classList.add('is-visible');
            observer.unobserve(target);
            return;
          }

          target.classList.add('is-visible');
          observer.unobserve(target);
        });
      },
      { threshold: 0.05, rootMargin: '0px 0px -10px 0px' }
    );

    targets.forEach((el) => observer.observe(el));
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScrollDir);
    };
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeReel, setActiveReel] = useState<BagReel | null>(null);

  const demoReels: BagReel[] = [
    {
      id: 'reel-1',
      title: 'What Fits Inside the Aurelia Tote',
      handle: '@pastelsdazzle',
      duration: '0:18',
      views: '24.8K',
      image: '/images/bag-tote-peach.jpg',
      product: initialProducts[0],
    },
    {
      id: 'reel-2',
      title: 'Styling Rose Clay for Golden Hour',
      handle: '@atelier.edit',
      duration: '0:15',
      views: '18.2K',
      image: '/images/bag-crossbody-clay.jpg',
      product: initialProducts[1],
    },
    {
      id: 'reel-3',
      title: 'Hand-Braided Apricot Nappa Close-Up',
      handle: '@pastelsdazzle',
      duration: '0:22',
      views: '31.5K',
      image: '/images/bag-baguette-apricot.jpg',
      product: initialProducts[5],
    },
    {
      id: 'reel-4',
      title: 'Packing Light with the Sienna Weekender',
      handle: '@travel.in.pastels',
      duration: '0:24',
      views: '15.9K',
      image: '/images/bag-weekender-sand.jpg',
      product: initialProducts[6],
    },
  ];

  const bagReels: BagReel[] = reels
    ? reels.map((r) => ({
        id: r.id,
        title: r.title,
        handle: r.handle,
        duration: r.durationLabel,
        views: r.viewsLabel,
        image: r.posterUrl,
        videoUrl: r.videoUrl,
        linkUrl: r.linkUrl,
        product: initialProducts.find((p) => p.slug === r.productSlug),
      }))
    : demoReels;
  const clientTestimonials: ClientTestimonial[] = testimonials
    ? testimonials.map((t) => ({
        id: t.id,
        name: t.name,
        location: t.location,
        bagPurchased: t.productName,
        image: t.imageUrl,
        quote: t.quote,
        rating: t.rating,
        verified: t.isVerified,
      }))
    : CLIENT_TESTIMONIALS;

  // One tile per live category (admin-managed), pictured by one of its own products.
  const categoryShowcase = useMemo(
    () =>
      categories
        .filter((c) => c.slug !== 'all')
        .map((c, i) => {
          const sample = initialProducts.find((p) => p.categorySlug === c.slug && p.images.length > 0);
          return {
            label: c.label,
            category: c.slug,
            image: sample ? primaryImage(sample).url : CATEGORY_FALLBACK_IMAGES[i % CATEGORY_FALLBACK_IMAGES.length],
          };
        }),
    [categories, initialProducts]
  );

  const collection = useMemo(() => {
    const filtered = initialProducts.filter((p) => selectedCategory === 'all' || p.categorySlug === selectedCategory);
    return [...filtered].sort((a, b) => {
      if (sort === 'price-asc') return a.priceCents - b.priceCents;
      if (sort === 'price-desc') return b.priceCents - a.priceCents;
      if (sort === 'rating') return b.rating - a.rating;
      return Number(b.featured) - Number(a.featured);
    });
  }, [initialProducts, selectedCategory, sort]);

  // Merchandising rows are derived from live product data (works for admin-created products too).
  const bestSellers = useMemo(() => {
    const ranked = [...initialProducts].sort(
      (a, b) => Number(b.featured) - Number(a.featured) || b.rating - a.rating
    );
    return ranked.slice(0, 4);
  }, [initialProducts]);

  // The catalogue is ordered oldest → newest, so the last items are the newest.
  const newArrivals = useMemo(
    () => [...initialProducts].reverse().slice(0, 4),
    [initialProducts]
  );

  const exclusivePicks = useMemo(
    () =>
      [...initialProducts]
        .sort((a, b) => b.priceCents - a.priceCents)
        .slice(0, 4),
    [initialProducts]
  );

  const handleCategorySelect = (category: BagCategorySlug) => {
    setSelectedCategory(category);
    const el = document.getElementById('collection');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const renderProductCard = (product: Product) => {
    const image = primaryImage(product);
    const soldOut = isSoldOut(product);
    const isSaved = wishlist.includes(product.id);
    const productHref = `/products/${product.slug}`;

    return (
      <article key={product.id} className="product-card">
        <div className="product-media">
          {(soldOut || product.badge) && (
            <span className="product-badge">{soldOut ? 'Sold Out' : product.badge}</span>
          )}
          <button
            type="button"
            className={`wishlist-btn ${isSaved ? 'saved' : ''}`}
            aria-label={`Save ${product.name}`}
            onClick={() => toggleWishlist(product.id, product.name)}
          >
            <Heart size={16} fill={isSaved ? 'currentColor' : 'none'} />
          </button>

          <Link
            href={productHref}
            aria-label={`View ${product.name}`}
            style={{ display: 'block', width: '100%', height: '100%' }}
          >
            <Image
              src={image.url}
              alt={image.alt}
              fill
              sizes="(max-width: 680px) 100vw, (max-width: 1080px) 50vw, 25vw"
              style={{ objectFit: 'cover' }}
            />
          </Link>

          <div className="quick-add-overlay">
            <button
              type="button"
              className="quick-btn"
              disabled={soldOut}
              onClick={() => addToCart(product)}
            >
              {soldOut ? 'Sold Out' : '+ Add to Bag'}
            </button>
            <Link
              href={productHref}
              className="quick-btn ghost"
              style={{ textDecoration: 'none', textAlign: 'center' }}
            >
              View Bag
            </Link>
          </div>
        </div>

        <div className="product-body">
          <div className="product-category">
            {product.categoryName} • ★ {product.rating}
          </div>
          <Link
            href={productHref}
            className="product-name"
            style={{ textDecoration: 'none', display: 'block' }}
          >
            {product.name}
          </Link>
          <p
            style={{
              fontSize: '0.82rem',
              color: 'var(--color-ink-cocoa)',
              marginBottom: 8,
            }}
          >
            {product.subtitle}
          </p>

          <div className="product-bottom">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="product-price">
                {formatPrice(product.priceCents)}
              </span>
              {product.compareAtPriceCents > product.priceCents && (
                <span className="card-compare-price">
                  {formatPrice(product.compareAtPriceCents)}
                </span>
              )}
            </div>
            <div className="swatch-row" aria-label="Available colors">
              {product.variants.map((v) => (
                <span
                  key={v.id}
                  className="swatch-dot"
                  title={v.colorName}
                  style={{ backgroundColor: v.colorHex }}
                />
              ))}
            </div>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div>
      {/* Top Announcement Bar */}
      <div className="announcement-bar">
        Complimentary Shipping on Orders Over {freeShippingLabel()} &nbsp;•&nbsp; Festive &amp; Wedding Edit
      </div>

      {/* Sticky Header */}
      <header className="site-header">
        <div className="header-inner">
          <a href="#top" className="brand-wordmark">
            Pastels <span>Dazzle</span>
          </a>

          <nav className="nav-links" aria-label="Primary Navigation">
            <a href="#categories" className="nav-link">
              Categories
            </a>
            <a href="#best-sellers" className="nav-link">
              Best Sellers
            </a>
            <a href="#new-arrivals" className="nav-link">
              New Arrivals
            </a>
            <a href="#reels" className="nav-link">
              Reels
            </a>
            <a href="#collection" className="nav-link">
              All Bags
            </a>
          </nav>

          <div className="header-actions">
            <button
              type="button"
              className="icon-btn"
              aria-label="Track your order"
              title="Track your order"
              onClick={openTrackOrder}
            >
              <Package size={18} />
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Wishlist"
              onClick={() =>
                showToast(`${wishlist.length} silhouettes saved in your wishlist`)
              }
            >
              <Heart size={18} />
              {wishlist.length > 0 && (
                <span className="cart-badge">{wishlist.length}</span>
              )}
            </button>
            <button
              type="button"
              className="icon-btn"
              aria-label="Open Shopping Bag"
              onClick={openCart}
            >
              <ShoppingBag size={18} />
              {totalBagCount > 0 && (
                <span className="cart-badge">{totalBagCount}</span>
              )}
            </button>
            <button
              type="button"
              className="icon-btn mobile-menu-btn"
              aria-label="Open Menu"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={18} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Hamburger Slide-Over Menu */}
      {mobileMenuOpen && (
        <div
          className="backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile Navigation"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="drawer-panel"
            style={{ maxWidth: 320 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div
              style={{
                padding: '18px 22px',
                borderBottom: '1px solid var(--color-border-warm)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <div className="brand-wordmark" style={{ fontSize: '1.45rem' }}>
                Pastels <span>Dazzle</span>
              </div>
              <button
                type="button"
                className="icon-btn"
                aria-label="Close Menu"
                onClick={() => setMobileMenuOpen(false)}
              >
                <X size={18} />
              </button>
            </div>

            <nav
              style={{
                padding: '20px 22px',
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              {[
                { label: 'Shop by Category', href: '#categories' },
                { label: 'Best Sellers', href: '#best-sellers' },
                { label: 'New Arrivals', href: '#new-arrivals' },
                { label: 'The Carryall Collection', href: '#collection' },
                { label: 'Our Story', href: '#know-our-brand' },
                { label: 'Bag Reels & Styling', href: '#reels' },
                { label: 'Client Testimonials', href: '#testimonials' },
              ].map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  className="mobile-menu-link"
                  onClick={() => setMobileMenuOpen(false)}
                >
                  <span>{item.label}</span>
                  <ArrowRight size={15} />
                </a>
              ))}
              <button
                type="button"
                className="mobile-menu-link"
                onClick={() => {
                  setMobileMenuOpen(false);
                  openTrackOrder();
                }}
              >
                <span>Track Your Order</span>
                <ArrowRight size={15} />
              </button>
            </nav>
          </aside>
        </div>
      )}

      {/* Pure Image-Only Rotating Homepage Banner */}
      <main id="top">
        <section className="hero-banner-section" aria-label="Featured Embellished Bags">
          <div className="banner-carousel-wrap">
            <div className="banner-track">
              {HERO_BANNERS.map((banner, idx) => (
                // Position in the rotation; CSS decides how many are visible per screen size.
                <div
                  key={banner.id}
                  className={`banner-slide ${banner.id}`}
                  data-offset={(idx - activeBannerIdx + HERO_BANNERS.length) % HERO_BANNERS.length}
                >
                  <Image
                    src={banner.src}
                    alt={banner.alt}
                    fill
                    priority
                    sizes="(max-width: 480px) 100vw, (max-width: 899px) 55vw, 38vw"
                  />
                </div>
              ))}
            </div>

            <div className="banner-controls">
              <button
                type="button"
                className="banner-arrow-btn"
                aria-label="Previous banner"
                onClick={() =>
                  setActiveBannerIdx(
                    (prev) => (prev - 1 + HERO_BANNERS.length) % HERO_BANNERS.length
                  )
                }
              >
                <ChevronLeft size={17} />
              </button>

              <div className="banner-dots" role="tablist" aria-label="Banner slides">
                {HERO_BANNERS.map((b, idx) => (
                  <button
                    key={b.id}
                    type="button"
                    role="tab"
                    aria-selected={activeBannerIdx === idx}
                    aria-label={`Slide ${idx + 1}`}
                    className={`banner-dot ${activeBannerIdx === idx ? 'active' : ''}`}
                    onClick={() => setActiveBannerIdx(idx)}
                  />
                ))}
              </div>

              <button
                type="button"
                className="banner-arrow-btn"
                aria-label="Next banner"
                onClick={() =>
                  setActiveBannerIdx((prev) => (prev + 1) % HERO_BANNERS.length)
                }
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        </section>

        {/* Shop by Category (Circular Showcase) */}
        <section id="categories" className="shop-category-section">
          <div className="container">
            <div className="category-showcase-header" data-reveal="up">
              <span className="category-sparkle" aria-hidden="true">
                ✦
              </span>
              <h2 className="section-title">Shop by Category</h2>
            </div>

            <div data-scroll-glide>
              <div className="category-circle-grid">
                {categoryShowcase.map((cat) => (
                  <button
                    key={cat.category}
                    type="button"
                    className={`category-circle-card ${
                      selectedCategory === cat.category ? 'active' : ''
                    }`}
                    onClick={() => handleCategorySelect(cat.category)}
                  >
                    <div className="category-circle-frame">
                      <div className="category-circle-inner">
                        <Image
                          src={cat.image}
                          alt={cat.label}
                          fill
                          sizes="196px"
                          style={{ objectFit: 'cover' }}
                        />
                      </div>
                    </div>
                    <span className="category-circle-label">{cat.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Best Sellers Section */}
        <section
          id="best-sellers"
          className="section-pad"
          style={{ paddingBottom: 32 }}
        >
          <div className="container">
            <div className="section-header" data-reveal="up">
              <div>
                <div className="section-kicker">Client Favorites</div>
                <h2 className="section-title">Best Sellers</h2>
              </div>
            </div>
            <div data-scroll-glide>
              <div className="product-grid">
                {bestSellers.map((product) => renderProductCard(product))}
              </div>
            </div>
          </div>
        </section>

        {/* New Arrivals Section */}
        <section
          id="new-arrivals"
          className="section-pad"
          style={{ paddingTop: 32, paddingBottom: 32 }}
        >
          <div className="container">
            <div className="section-header" data-reveal="up">
              <div>
                <div className="section-kicker">Just Landed</div>
                <h2 className="section-title">New Arrivals</h2>
              </div>
            </div>
            <div data-scroll-glide>
              <div className="product-grid">
                {newArrivals.map((product) => renderProductCard(product))}
              </div>
            </div>
          </div>
        </section>

        {/* Exclusive Picks Section */}
        <section
          id="exclusive-picks"
          className="section-pad"
          style={{ paddingTop: 32, paddingBottom: 48 }}
        >
          <div className="container">
            <div className="section-header" data-reveal="up">
              <div>
                <div className="section-kicker">Limited Atelier Edit</div>
                <h2 className="section-title">Exclusive Picks</h2>
              </div>
            </div>
            <div data-scroll-glide>
              <div className="product-grid">
                {exclusivePicks.map((product) => renderProductCard(product))}
              </div>
            </div>
          </div>
        </section>
        {/* The Carryall Collection: every live bag, filterable by category */}
        <section id="collection" className="section-pad" style={{ paddingTop: 32, paddingBottom: 48 }}>
          <div className="container">
            <div className="section-header" data-reveal="up">
              <div>
                <div className="section-kicker">The Carryall Collection</div>
                <h2 className="section-title">All Bags</h2>
              </div>
            </div>
            <div className="filter-bar">
              <div className="category-pills" role="tablist" aria-label="Filter by category">
                {categories.map((c) => (
                  <button
                    key={c.slug}
                    type="button"
                    role="tab"
                    aria-selected={selectedCategory === c.slug}
                    className={`pill-btn ${selectedCategory === c.slug ? 'active' : ''}`}
                    onClick={() => setSelectedCategory(c.slug)}
                  >
                    {c.label}
                  </button>
                ))}
              </div>
              <select
                className="sort-select"
                aria-label="Sort bags"
                value={sort}
                onChange={(e) => setSort(e.target.value as SortKey)}
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
                <option value="rating">Top Rated</option>
              </select>
            </div>
            {collection.length > 0 ? (
              <div className="product-grid">{collection.map((product) => renderProductCard(product))}</div>
            ) : (
              <p style={{ textAlign: 'center', color: 'var(--color-ink-cocoa)', padding: '32px 0' }}>
                No bags in this category yet.{' '}
                <button type="button" className="pdp-back-link" onClick={() => setSelectedCategory('all')}>
                  View all bags
                </button>
              </p>
            )}
          </div>
        </section>

        {/* Know Our Brand Section */}
        <section
          id="know-our-brand"
          className="section-pad"
          style={{ paddingTop: 12, paddingBottom: 48 }}
        >
          <div className="container">
            <div className="brand-story-card" data-reveal="up">
              <div className="brand-story-grid">
                <div className="brand-story-visual">
                  <div className="brand-story-visual-inner">
                    <Image
                      src="/images/banner-embellished-2.jpg"
                      alt="Pastels And Dazzle handcrafted festive and wedding bags"
                      fill
                      sizes="(max-width: 1080px) 100vw, 42vw"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                  <span className="brand-story-badge">
                    ✦ Festive &amp; Wedding Edit
                  </span>
                </div>

                <div className="brand-story-content">
                  <div className="section-kicker" style={{ marginBottom: 8 }}>
                    ✦ Our Story
                  </div>
                  <h2 className="section-title">Know Our Brand</h2>

                  <div className="brand-story-copy">
                    <p>
                      At Pastels And Dazzle, we bring you an exclusive
                      collection of luxury handcrafted festive and wedding Bags,
                      beautifully blending timeless craftsmanship with the
                      latest fashion trends. Designed to add elegance, charm,
                      and glamour to every celebration, our Bags make the
                      perfect statement for every occasion.
                    </p>
                    <p>
                      Whether it&apos;s gifting your loved ones, choosing
                      elegant wedding giveaways, or finding the perfect Bag to
                      complete your party look, Pastels And Dazzle has it all
                      under one roof.
                    </p>
                    <p className="brand-story-closing">
                      Handcrafted with love, inspired by fashion, and designed
                      to make every celebration dazzle.
                    </p>
                  </div>

                  <div className="brand-pillar-row">
                    <span className="brand-pillar-chip">
                      <Sparkles size={13} /> Handcrafted Detailing
                    </span>
                    <span className="brand-pillar-chip">
                      <Heart size={13} /> Wedding Giveaways
                    </span>
                    <span className="brand-pillar-chip">
                      <Star size={13} /> Festive Gifting
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Bag Reels Section */}
        {bagReels.length > 0 && (
        <section id="reels" className="section-pad" style={{ paddingTop: 12 }}>
          <div className="container">
            <div className="section-header">
              <div>
                <div className="section-kicker">In Motion</div>
                <h2 className="section-title">Bag Reels &amp; Styling</h2>
              </div>
              <div
                style={{
                  fontSize: '0.88rem',
                  color: 'var(--color-ink-cocoa)',
                }}
              >
                Tap any reel to watch
              </div>
            </div>

            <div className="reels-grid">
              {bagReels.map((reel) => (
                <button
                  key={reel.id}
                  type="button"
                  className="reel-card"
                  onClick={() => setActiveReel(reel)}
                >
                  <Image
                    src={reel.image}
                    alt={reel.title}
                    fill
                    sizes="(max-width: 1080px) 50vw, 25vw"
                    style={{ objectFit: 'cover' }}
                  />
                  <div className="reel-gradient" />

                  <div className="reel-top-bar">
                    <span className="reel-duration">
                      {reel.duration} • {reel.views} views
                    </span>
                    <span className="reel-play-pill" aria-hidden="true">
                      <Play size={16} fill="currentColor" />
                    </span>
                  </div>

                  <div className="reel-bottom-info">
                    <div className="reel-handle">{reel.handle}</div>
                    <div className="reel-title">{reel.title}</div>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* Client Testimonials Section */}
        {clientTestimonials.length > 0 && (
        <section
          id="testimonials"
          className="section-pad"
          style={{ paddingTop: 12 }}
        >
          <div className="container">
            <div className="section-header">
              <div>
                <div className="section-kicker">Loved Worldwide</div>
                <h2 className="section-title">Client Testimonials</h2>
              </div>
              <div
                style={{
                  fontSize: '0.88rem',
                  color: 'var(--color-ink-cocoa)',
                }}
              >
                4.9 / 5.0 average across 680+ verified reviews
              </div>
            </div>

            <div className="testimonials-grid">
              {clientTestimonials.map((item) => (
                <article key={item.id} className="testimonial-card">
                  <div>
                    {item.image && (
                      <div className="testimonial-image-wrap">
                        <Image
                          src={item.image}
                          alt={`${item.name} review of ${item.bagPurchased}`}
                          fill
                          sizes="(max-width: 1080px) 100vw, 33vw"
                          style={{ objectFit: 'cover' }}
                        />
                      </div>
                    )}
                    <div
                      className="testimonial-stars"
                      aria-label={`${item.rating} out of 5 stars`}
                    >
                      {Array.from({ length: item.rating }).map((_, idx) => (
                        <Star key={idx} size={15} fill="currentColor" />
                      ))}
                    </div>
                    <p className="testimonial-quote">&ldquo;{item.quote}&rdquo;</p>
                  </div>

                  <div className="testimonial-author">
                    <div>
                      <div className="testimonial-name">{item.name}</div>
                      <div className="testimonial-meta">
                        {[item.location, item.bagPurchased].filter(Boolean).join(' • ')}
                      </div>
                    </div>
                    {item.verified && <span className="testimonial-verified">Verified</span>}
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
        )}

        {/* Reel Preview Modal (Watch Only) */}
        {activeReel && (
          <div
            className="modal-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label={activeReel.title}
            onClick={() => setActiveReel(null)}
          >
            <div
              className="modal-card"
              style={{ maxWidth: 400, gridTemplateColumns: '1fr' }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                aria-label="Close reel"
                onClick={() => setActiveReel(null)}
                style={{
                  position: 'absolute',
                  top: 14,
                  right: 14,
                  zIndex: 5,
                  width: 34,
                  height: 34,
                  borderRadius: '50%',
                  background: 'var(--color-cream-surface)',
                  border: '1px solid var(--color-border-warm)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={17} />
              </button>

              <div
                style={{
                  position: 'relative',
                  aspectRatio: '9 / 14',
                  background: 'var(--color-ink-espresso)',
                }}
              >
                {activeReel.videoUrl ? (
                  // Loaded only when the modal opens, so page views never download reel video.
                  <video
                    src={activeReel.videoUrl}
                    poster={activeReel.image}
                    controls
                    autoPlay
                    playsInline
                    preload="metadata"
                    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                ) : (
                  <>
                    <Image
                      src={activeReel.image}
                      alt={activeReel.title}
                      fill
                      sizes="400px"
                      style={{ objectFit: 'cover' }}
                    />
                    <div className="reel-gradient" />
                    {activeReel.linkUrl && (
                      <a
                        href={activeReel.linkUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Watch ${activeReel.title}`}
                        style={{
                          position: 'absolute',
                          inset: 0,
                          zIndex: 2,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                        }}
                      >
                        <div className="reel-play-pill" style={{ width: 60, height: 60 }}>
                          <Play size={22} fill="currentColor" />
                        </div>
                      </a>
                    )}
                  </>
                )}
                <div className="reel-bottom-info" style={{ padding: '4px 6px' }}>
                  <div className="reel-handle">
                    {activeReel.handle} • {activeReel.duration} • {activeReel.views} views
                  </div>
                  <div className="reel-title" style={{ fontSize: '1.35rem', marginBottom: 0 }}>
                    {activeReel.title}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="site-footer">
        <div className="container">
          <div className="footer-grid">
            <div>
              <div className="brand-wordmark" style={{ marginBottom: 12 }}>
                Pastels <span>Dazzle</span>
              </div>
              <p
                style={{
                  fontSize: '0.88rem',
                  color: 'var(--color-ink-cocoa)',
                  maxWidth: 300,
                }}
              >
                Modern leather carryalls sculpted in warm pastel tones for
                considered everyday living.
              </p>
            </div>
            <div>
              <div className="footer-heading">Shop</div>
              <ul className="footer-list">
                {categories
                  .filter((c) => c.slug !== 'all')
                  .slice(0, 5)
                  .map((c) => (
                    <li key={c.slug}>
                      <a href="#collection" onClick={() => setSelectedCategory(c.slug)}>
                        {c.label}
                      </a>
                    </li>
                  ))}
              </ul>
            </div>
            <div>
              <div className="footer-heading">Atelier</div>
              <ul className="footer-list">
                <li>
                  <a href="#know-our-brand">Our Story</a>
                </li>
                <li>
                  <a href="#reels">Bag Reels</a>
                </li>
                <li>
                  <a href="#testimonials">Client Reviews</a>
                </li>
              </ul>
            </div>
            <div>
              <div className="footer-heading">Client Care</div>
              <ul className="footer-list">
                <li>
                  <button type="button" className="footer-link-btn" onClick={openTrackOrder}>
                    Track Your Order
                  </button>
                </li>
                {POLICY_LINKS.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href}>{l.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© 2026 Pastels Dazzle. All rights reserved.</span>
            <span>Handcrafted festive &amp; wedding bags</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

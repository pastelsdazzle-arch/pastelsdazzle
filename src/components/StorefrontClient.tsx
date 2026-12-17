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
  Play,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Truck,
  User,
  X,
} from 'lucide-react';
import { useCart } from '@/components/CartProvider';
import { formatPrice } from '@/lib/services/catalogService';
import type {
  BagCategorySlug,
  CategoryOption,
  Product,
} from '@/lib/types/catalog';

interface StorefrontClientProps {
  initialProducts: Product[];
  categories: CategoryOption[];
}

interface BagReel {
  id: string;
  title: string;
  handle: string;
  duration: string;
  views: string;
  image: string;
  product: Product;
}

interface ClientTestimonial {
  id: string;
  name: string;
  location: string;
  bagPurchased: string;
  image: string;
  quote: string;
}

const HERO_BANNERS = [
  {
    id: 'banner-1',
    src: '/images/banner-embellished-1.jpg',
    alt: 'Hand-embellished pastel peach and champagne gold beaded clutch bag',
  },
  {
    id: 'banner-2',
    src: '/images/banner-embellished-2.jpg',
    alt: 'Artisan pearl and gold-thread embellished evening bags on silk drapery',
  },
  {
    id: 'banner-3',
    src: '/images/banner-embellished-3.jpg',
    alt: 'Embellished pastel rose-peach potli and crystal-beaded top-handle bag',
  },
];

const CLIENT_TESTIMONIALS: ClientTestimonial[] = [
  {
    id: 't1',
    name: 'Ananya Sharma',
    location: 'Mumbai',
    bagPurchased: 'Aurelia Structured Tote',
    image: '/images/banner-embellished-1.jpg',
    quote:
      'The beadwork and pastel peach finish are even more luminous in person. Every pearl and crystal feels securely hand-stitched.',
  },
  {
    id: 't2',
    name: 'Claire Moreau',
    location: 'Paris',
    bagPurchased: 'Lumière Pleated Clutch',
    image: '/images/banner-embellished-2.jpg',
    quote:
      'I carried my embellished evening clutch to three weddings this season—the champagne gold threadwork catches every light.',
  },
  {
    id: 't3',
    name: 'Meera Kapoor',
    location: 'New Delhi',
    bagPurchased: 'Paloma Woven Baguette',
    image: '/images/banner-embellished-3.jpg',
    quote:
      'Arrived in a keepsake box with a soft cotton dust bag. Truly heirloom-level craftsmanship and effortless to style.',
  },
];

export function StorefrontClient({
  initialProducts,
}: StorefrontClientProps) {
  const {
    wishlist,
    totalBagCount,
    user,
    addToCart,
    toggleWishlist,
    openCart,
    openSignIn,
    showToast,
  } = useCart();

  const [activeBannerIdx, setActiveBannerIdx] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<BagCategorySlug>('all');

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveBannerIdx((prev) => (prev + 1) % HERO_BANNERS.length);
    }, 4500);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-reveal]'));
    if (els.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-visible');
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.04, rootMargin: '0px 0px 40px 0px' }
    );

    els.forEach((el) => observer.observe(el));

    const glideEls = Array.from(
      document.querySelectorAll<HTMLElement>('[data-scroll-glide]')
    );

    const updateGlide = () => {
      const vh = window.innerHeight || 800;
      glideEls.forEach((el) => {
        if (el.dataset.glideDone === 'true') return;
        const rect = el.getBoundingClientRect();
        const raw = (vh * 0.94 - rect.top) / (vh * 0.28);
        const p = Math.min(1, Math.max(0, raw));
        if (p >= 1) {
          el.dataset.glideDone = 'true';
          el.style.transform = 'translate3d(0, 0, 0)';
          el.style.opacity = '1';
          el.style.willChange = 'auto';
          return;
        }
        const tx = (1 - p) * 100;
        el.style.transform = `translate3d(${tx.toFixed(2)}%, 0, 0)`;
        el.style.opacity = p <= 0.02 ? '0' : String(Math.min(1, p * 1.4));
      });
    };

    let rafId = 0;
    const onScroll = () => {
      if (rafId) return;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        updateGlide();
      });
    };

    updateGlide();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeReel, setActiveReel] = useState<BagReel | null>(null);

  const bagReels: BagReel[] = [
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

  const categoryShowcase: {
    label: string;
    category: BagCategorySlug;
    image: string;
  }[] = [
    {
      label: 'Totes & Carryalls',
      category: 'totes',
      image: '/images/bag-tote-peach.jpg',
    },
    {
      label: 'Crossbody Bags',
      category: 'crossbody',
      image: '/images/bag-crossbody-clay.jpg',
    },
    {
      label: 'Evening Clutches',
      category: 'clutches',
      image: '/images/bag-clutch-pearl.jpg',
    },
    {
      label: 'Top-Handle Satchels',
      category: 'satchels',
      image: '/images/bag-satchel-espresso.jpg',
    },
    {
      label: 'Bucket Bags',
      category: 'crossbody',
      image: '/images/bag-bucket-rose.jpg',
    },
    {
      label: 'Woven Baguettes',
      category: 'clutches',
      image: '/images/bag-baguette-apricot.jpg',
    },
    {
      label: 'Travel Weekenders',
      category: 'travel',
      image: '/images/bag-weekender-sand.jpg',
    },
    {
      label: 'Atelier Signatures',
      category: 'totes',
      image: '/images/hero-editorial.jpg',
    },
  ];

  const bestSellers = useMemo(
    () =>
      initialProducts.filter((p) =>
        [
          'prod_aurelia_tote',
          'prod_verona_satchel',
          'prod_lumiere_clutch',
          'prod_celeste_carryall',
        ].includes(p.id)
      ),
    [initialProducts]
  );

  const newArrivals = useMemo(
    () =>
      initialProducts.filter((p) =>
        [
          'prod_solenne_crossbody',
          'prod_paloma_baguette',
          'prod_camille_bucket',
          'prod_sienna_weekender',
        ].includes(p.id)
      ),
    [initialProducts]
  );

  const exclusivePicks = useMemo(
    () =>
      initialProducts.filter((p) =>
        [
          'prod_celeste_carryall',
          'prod_paloma_baguette',
          'prod_verona_satchel',
          'prod_sienna_weekender',
        ].includes(p.id)
      ),
    [initialProducts]
  );

  const handleCategorySelect = (category: BagCategorySlug) => {
    setSelectedCategory(category);
    const el = document.getElementById('best-sellers');
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  const renderProductCard = (product: Product) => {
    const primaryImage = product.images[0];
    const isSaved = wishlist.includes(product.id);
    const productHref = `/products/${product.slug}`;

    return (
      <article key={product.id} className="product-card">
        <div className="product-media">
          {product.badge && (
            <span className="product-badge">{product.badge}</span>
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
              src={primaryImage.url}
              alt={primaryImage.alt}
              fill
              sizes="(max-width: 680px) 100vw, (max-width: 1080px) 50vw, 25vw"
              style={{ objectFit: 'cover' }}
            />
          </Link>

          <div className="quick-add-overlay">
            <button
              type="button"
              className="quick-btn"
              onClick={() => addToCart(product)}
            >
              + Add to Bag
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
        Complimentary Express Shipping on Orders Over $200 &nbsp;•&nbsp; Autumn Pastel Edit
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
              aria-label={user ? `Account (${user.name})` : 'Sign In'}
              onClick={openSignIn}
            >
              <User size={18} />
              {user && <span className="cart-badge">✓</span>}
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
                { label: 'Material Integrity', href: '#atelier' },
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
            </nav>
          </aside>
        </div>
      )}

      {/* Pure Image-Only Rotating Homepage Banner */}
      <main id="top">
        <section className="hero-banner-section" aria-label="Featured Embellished Bags">
          <div className="banner-carousel-wrap">
            <div className="banner-track">
              {HERO_BANNERS.map((_, offset) => {
                const banner =
                  HERO_BANNERS[(activeBannerIdx + offset) % HERO_BANNERS.length];
                return (
                  <div
                    key={banner.id}
                    className={`banner-slide ${offset === 1 ? 'is-active' : ''}`}
                  >
                    <Image
                      src={banner.src}
                      alt={banner.alt}
                      fill
                      priority
                      sizes="(max-width: 680px) 100vw, (max-width: 1080px) 50vw, 33vw"
                      style={{ objectFit: 'cover' }}
                    />
                  </div>
                );
              })}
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

        {/* Value Strip */}
        <section className="value-strip" aria-label="Brand Guarantees">
          <div className="container">
            <div className="value-strip-grid">
              <div className="value-item">
                <Truck size={18} />
                <span>Free Express Shipping $200+</span>
              </div>
              <div className="value-item">
                <ShieldCheck size={18} />
                <span>2-Year Hardware &amp; Stitch Warranty</span>
              </div>
              <div className="value-item">
                <Sparkles size={18} />
                <span>Dust Bag &amp; Gift Box Included</span>
              </div>
              <div className="value-item">
                <Star size={18} />
                <span>30-Day Complimentary Returns</span>
              </div>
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
                    key={cat.label}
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

        {/* Atelier Craftsmanship Section */}
        <section id="atelier" className="section-pad" style={{ paddingTop: 12 }}>
          <div className="container">
            <div className="craft-banner" data-reveal="up">
              <div>
                <div className="section-kicker">Material Integrity</div>
                <h2 className="section-title" style={{ marginBottom: 16 }}>
                  Crafted for longevity, tinted in soft peach.
                </h2>
                <p
                  style={{
                    color: 'var(--color-ink-cocoa)',
                    fontSize: '0.96rem',
                  }}
                >
                  Every Pastels Dazzle piece is cut from LWG-certified Italian
                  hides, edge-painted by hand in three coats, and fitted with
                  custom-milled solid brass hardware that patinates gracefully.
                </p>

                <div className="craft-features">
                  <div className="craft-box">
                    <h4>Hand-Painted Edges</h4>
                    <p>Triple-sealed seams resist cracking through daily wear.</p>
                  </div>
                  <div className="craft-box">
                    <h4>Brushed Brass</h4>
                    <p>Nickel-free clasps tested for 20,000+ smooth turns.</p>
                  </div>
                  <div className="craft-box">
                    <h4>Suede-Lined</h4>
                    <p>Soft micro-suede interiors protect phones and sunglasses.</p>
                  </div>
                  <div className="craft-box">
                    <h4>Small-Batch</h4>
                    <p>Numbered seasonal runs to eliminate overproduction.</p>
                  </div>
                </div>
              </div>

              <div
                style={{
                  position: 'relative',
                  aspectRatio: '4 / 3',
                  borderRadius: 'var(--radius-md)',
                  overflow: 'hidden',
                  border: '1px solid var(--color-border-warm)',
                }}
              >
                <Image
                  src="/images/bag-baguette-apricot.jpg"
                  alt="Hand-braided Paloma Woven Baguette in Apricot Blush"
                  fill
                  sizes="(max-width: 1080px) 100vw, 45vw"
                  style={{ objectFit: 'cover' }}
                />
              </div>
            </div>
          </div>
        </section>

        {/* Bag Reels Section */}
        <section id="reels" className="section-pad" style={{ paddingTop: 12 }}>
          <div className="container">
            <div className="section-header" data-reveal="up">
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
                Tap any reel to preview &amp; shop the silhouette
              </div>
            </div>

            <div className="reels-grid">
              {bagReels.map((reel, idx) => (
                <button
                  key={reel.id}
                  type="button"
                  className="reel-card"
                  data-reveal="right"
                  style={{ '--reveal-delay': `${idx * 90}ms` } as React.CSSProperties}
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
                    <span className="reel-product-chip">
                      <ShoppingBag size={12} />
                      {reel.product.name} • {formatPrice(reel.product.priceCents)}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Client Testimonials Section */}
        <section
          id="testimonials"
          className="section-pad"
          style={{ paddingTop: 12 }}
        >
          <div className="container">
            <div className="section-header" data-reveal="up">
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
              {CLIENT_TESTIMONIALS.map((item, idx) => (
                <article
                  key={item.id}
                  className="testimonial-card"
                  data-reveal="right"
                  style={{ '--reveal-delay': `${idx * 100}ms` } as React.CSSProperties}
                >
                  <div>
                    <div className="testimonial-image-wrap">
                      <Image
                        src={item.image}
                        alt={`${item.name} review of ${item.bagPurchased}`}
                        fill
                        sizes="(max-width: 1080px) 100vw, 33vw"
                        style={{ objectFit: 'cover' }}
                      />
                    </div>
                    <div
                      className="testimonial-stars"
                      aria-label="5 out of 5 stars"
                    >
                      {Array.from({ length: 5 }).map((_, idx) => (
                        <Star key={idx} size={15} fill="currentColor" />
                      ))}
                    </div>
                    <p className="testimonial-quote">&ldquo;{item.quote}&rdquo;</p>
                  </div>

                  <div className="testimonial-author">
                    <div>
                      <div className="testimonial-name">{item.name}</div>
                      <div className="testimonial-meta">
                        {item.location} • {item.bagPurchased}
                      </div>
                    </div>
                    <span className="testimonial-verified">Verified</span>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Reel Preview Modal */}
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
              style={{ maxWidth: 680 }}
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
                  minHeight: 420,
                  background: 'var(--color-ink-espresso)',
                }}
              >
                <Image
                  src={activeReel.image}
                  alt={activeReel.title}
                  fill
                  sizes="340px"
                  style={{ objectFit: 'cover' }}
                />
                <div className="reel-gradient" />
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 2,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <div
                    className="reel-play-pill"
                    style={{ width: 58, height: 58 }}
                  >
                    <Play size={22} fill="currentColor" />
                  </div>
                </div>
              </div>

              <div
                style={{
                  padding: '28px 26px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                }}
              >
                <div className="product-category">
                  {activeReel.handle} • {activeReel.views} views
                </div>
                <h3
                  className="font-serif"
                  style={{ fontSize: '1.75rem', lineHeight: 1.15, marginBottom: 12 }}
                >
                  {activeReel.title}
                </h3>
                <p
                  style={{
                    fontSize: '0.9rem',
                    color: 'var(--color-ink-cocoa)',
                    marginBottom: 20,
                  }}
                >
                  Featured silhouette:{' '}
                  <strong>{activeReel.product.name}</strong> in{' '}
                  {activeReel.product.material.toLowerCase()}.
                </p>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      addToCart(activeReel.product);
                      setActiveReel(null);
                      openCart();
                    }}
                  >
                    Add Featured Bag — {formatPrice(activeReel.product.priceCents)}
                  </button>
                  <Link
                    href={`/products/${activeReel.product.slug}`}
                    className="btn-secondary"
                    style={{ textAlign: 'center' }}
                    onClick={() => setActiveReel(null)}
                  >
                    Open Product Page
                  </Link>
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
                <li>
                  <a href="#collection" onClick={() => setSelectedCategory('totes')}>
                    Totes &amp; Carryalls
                  </a>
                </li>
                <li>
                  <a
                    href="#collection"
                    onClick={() => setSelectedCategory('crossbody')}
                  >
                    Crossbody Bags
                  </a>
                </li>
                <li>
                  <a
                    href="#collection"
                    onClick={() => setSelectedCategory('clutches')}
                  >
                    Evening Clutches
                  </a>
                </li>
                <li>
                  <a href="#collection" onClick={() => setSelectedCategory('travel')}>
                    Travel Weekenders
                  </a>
                </li>
              </ul>
            </div>
            <div>
              <div className="footer-heading">Atelier</div>
              <ul className="footer-list">
                <li>
                  <a href="#atelier">Italian Leather</a>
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
                  <a href="#collection">Shipping &amp; Returns</a>
                </li>
                <li>
                  <a href="#collection">2-Year Warranty</a>
                </li>
                <li>
                  <a href="#collection">Contact Concierge</a>
                </li>
              </ul>
            </div>
          </div>

          <div className="footer-bottom">
            <span>© 2026 Pastels Dazzle. All rights reserved.</span>
            <span>Stage A Preview • #F7DECE Signature Palette</span>
          </div>
        </div>
      </footer>
    </div>
  );
}

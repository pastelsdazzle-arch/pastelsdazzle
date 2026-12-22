'use client';

import Image from 'next/image';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { type KeyboardEvent, useEffect, useId, useMemo, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { formatPrice } from '@/lib/format';
import { isSoldOut, primaryImage, searchProducts, storeApi } from '@/lib/storefront';
import type { Product } from '@/lib/types/catalog';

const PAGE = 60;
let catalogRequest: Promise<Product[]> | null = null;

/** Whole catalogue from the CDN-cached public API; requested at most once per visit. */
function loadCatalog(): Promise<Product[]> {
  catalogRequest ??= (async () => {
    const all: Product[] = [];
    for (;;) {
      const r = await storeApi<{ total: number; products: Product[] }>(`/api/products?limit=${PAGE}&offset=${all.length}`);
      all.push(...r.products);
      if (r.products.length === 0 || all.length >= r.total) return all;
    }
  })().catch((e) => {
    catalogRequest = null; // allow a retry on the next focus
    throw e;
  });
  return catalogRequest;
}

/** Header search with instant results. Pass `products` where the page already has the full catalogue. */
export function ProductSearch({ products }: { products?: Product[] }) {
  const router = useRouter();
  const listId = useId();
  const formRef = useRef<HTMLFormElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loaded, setLoaded] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);

  const catalog = products ?? loaded;
  const results = useMemo(() => (catalog ? searchProducts(catalog, query) : []), [catalog, query]);
  const showPanel = open && query.trim().length > 0;

  const ensureCatalog = () => {
    if (catalog) return;
    setFailed(false);
    loadCatalog().then(setLoaded, () => setFailed(true));
  };

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  // iPhones don't blur the input when empty space is tapped, so watch for outside taps too.
  useEffect(() => {
    if (!showPanel) return;
    const onDown = (e: PointerEvent) => {
      if (!formRef.current?.contains(e.target as Node)) {
        setOpen(false);
        setActive(-1);
      }
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [showPanel]);

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      close();
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && results.length > 0) {
      e.preventDefault();
      setOpen(true);
      const next = e.key === 'ArrowDown' ? (active + 1) % results.length : (active <= 0 ? results.length : active) - 1;
      setActive(next);
      document.getElementById(`${listId}-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <form
      ref={formRef}
      role="search"
      className="product-search"
      onSubmit={(e) => {
        e.preventDefault();
        const hit = results[Math.max(active, 0)];
        if (!hit) return;
        close();
        inputRef.current?.blur();
        router.push(`/products/${hit.slug}`);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      <div className="search-input-box">
        <Search size={16} aria-hidden="true" />
        <input
          ref={inputRef}
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          maxLength={80}
          placeholder="Search bags"
          aria-label="Search bags"
          role="combobox"
          aria-expanded={showPanel}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={showPanel && active >= 0 ? `${listId}-${active}` : undefined}
          value={query}
          onFocus={() => {
            ensureCatalog();
            setOpen(true);
          }}
          onChange={(e) => {
            ensureCatalog();
            setQuery(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={onKeyDown}
        />
        {query && (
          <button
            type="button"
            className="search-clear"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setActive(-1);
              inputRef.current?.focus();
            }}
          >
            <X size={15} />
          </button>
        )}
      </div>

      {showPanel && (
        // Keep focus in the input while tapping a result, so the panel doesn't close before the click lands.
        <div className="search-panel" onMouseDown={(e) => e.preventDefault()}>
          {results.length > 0 ? (
            <ul id={listId} role="listbox" aria-label="Matching bags">
              {results.map((p, i) => (
                <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
                  <Link
                    href={`/products/${p.slug}`}
                    prefetch={false}
                    tabIndex={-1}
                    className={`search-result ${i === active ? 'active' : ''}`}
                    onClick={close}
                  >
                    <Image src={primaryImage(p).url} alt="" width={48} height={48} />
                    <span className="search-result-text">
                      <span className="search-result-name">{p.name}</span>
                      <span className="search-result-meta">{isSoldOut(p) ? 'Sold out' : p.categoryName}</span>
                    </span>
                    <span className="search-result-price">{formatPrice(p.priceCents)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="search-empty" role="status">
              {failed
                ? 'Search is unavailable right now. Please try again.'
                : catalog
                  ? `No bags found for “${query.trim()}”`
                  : 'Searching…'}
            </p>
          )}
        </div>
      )}
    </form>
  );
}

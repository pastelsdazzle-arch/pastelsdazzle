import { revalidateTag } from 'next/cache';

export const CATALOG_TAG = 'catalog';

/**
 * Expires a cache tag immediately, so the next storefront visit sees the change (Next 16:
 * `{ expire: 0 }` = no stale copy is served). Safe outside a Next request (scripts).
 */
export function expireTag(tag: string) {
  try {
    revalidateTag(tag, { expire: 0 });
  } catch {
    /* not in a Next runtime */
  }
}

/** Invalidate the cached storefront catalogue after any admin change or stock movement. */
export const bustCatalog = () => expireTag(CATALOG_TAG);

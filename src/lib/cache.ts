import { revalidateTag } from 'next/cache';

export const CATALOG_TAG = 'catalog';

/** Invalidate the cached storefront catalogue after any admin change. Safe outside a Next request. */
export function bustCatalog() {
  try {
    revalidateTag(CATALOG_TAG);
  } catch {
    /* not in a Next runtime (tests/scripts) */
  }
}

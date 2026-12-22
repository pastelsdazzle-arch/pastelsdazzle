'use client';
import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { confirmDo } from './ui';

export const LEAVE = { title: 'Leave without saving?', body: 'Your changes on this page will be lost.', yes: 'Leave page', danger: true };

/** Warns before unsaved changes are lost: on closing the tab, and on following any link in the admin. */
export function useUnsaved(dirty: boolean) {
  const router = useRouter();
  useEffect(() => {
    if (!dirty) return;
    const unload = (e: BeforeUnloadEvent) => e.preventDefault();
    const click = (e: MouseEvent) => {
      const a = (e.target as Element | null)?.closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || a.target === '_blank' || e.defaultPrevented || e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey) return;
      if (a.origin !== window.location.origin || a.pathname === window.location.pathname) return;
      e.preventDefault();
      e.stopPropagation();
      void confirmDo(LEAVE).then((yes) => yes && router.push(a.pathname + a.search));
    };
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', click, true);
    return () => {
      window.removeEventListener('beforeunload', unload);
      document.removeEventListener('click', click, true);
    };
  }, [dirty, router]);
}

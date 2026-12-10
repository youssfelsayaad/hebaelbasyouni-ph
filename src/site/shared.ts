import { useEffect, useMemo, useState } from 'react';
import type { Language, PortfolioSession, SessionCategory } from '../types/portfolio';

export type Theme = 'dark' | 'light';

export const tr = (lang: Language, ar: string, en: string) => (lang === 'ar' ? ar : en);

export const CATEGORY_LABELS: Record<SessionCategory, { ar: string; en: string }> = {
  weddings: { ar: 'أفراح وكتب كتاب', en: 'Weddings' },
  bridal: { ar: 'عرايس', en: 'Bridal' },
  editorial: { ar: 'إيديتوريال وطعام', en: 'Editorial' },
  family: { ar: 'عائلي', en: 'Family' },
  reels: { ar: 'ريلز', en: 'Reels' },
};

export const EASE = [0.16, 1, 0.3, 1] as const;

export function formatSessionDate(value: string, lang: Language) {
  const m = /^(\d{4})-(\d{2})/.exec(value || '');
  if (!m) return value || '';
  const d = new Date(Number(m[1]), Number(m[2]) - 1, 1);
  return d.toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-GB', { month: 'long', year: 'numeric' });
}

export const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * Some sessions point at images that were never uploaded. Probe every image once and keep the
 * answer, so the site only shows frames that actually load (also covers broken Firestore links).
 */
const probeCache = new Map<string, boolean>();
const ratioCache = new Map<string, number>();

/** width / height of an image that has loaded, if known. */
export const imageRatio = (src: string) => ratioCache.get(src);
const probeWaiters = new Map<string, Promise<boolean>>();

function probe(src: string): Promise<boolean> {
  if (probeCache.has(src)) return Promise.resolve(probeCache.get(src)!);
  if (!probeWaiters.has(src)) {
    probeWaiters.set(
      src,
      new Promise<boolean>((resolve) => {
        const img = new Image();
        img.onload = () => {
          if (img.naturalHeight > 0) ratioCache.set(src, img.naturalWidth / img.naturalHeight);
          probeCache.set(src, img.naturalWidth > 0);
          resolve(img.naturalWidth > 0);
        };
        img.onerror = () => {
          probeCache.set(src, false);
          resolve(false);
        };
        img.src = src;
      })
    );
  }
  return probeWaiters.get(src)!;
}

export function useImageStatus(sources: string[]) {
  const key = sources.join('|');
  const [, force] = useState(0);
  useEffect(() => {
    let alive = true;
    sources.forEach((src) => {
      if (!src || probeCache.has(src)) return;
      probe(src).then(() => alive && force((n) => n + 1));
    });
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return (src: string): boolean | undefined => (src ? probeCache.get(src) : false);
}

/** Sessions whose cover loads; `ready` lists only covers already confirmed (for the hero). */
export function useVisibleSessions(sessions: PortfolioSession[]) {
  const status = useImageStatus(sessions.map((s) => s.coverImage));
  return useMemo(() => {
    const visible = sessions.filter((s) => status(s.coverImage) !== false);
    const ready = sessions.filter((s) => status(s.coverImage) === true);
    return { visible, ready };
  }, [sessions, status]);
}

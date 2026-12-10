import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Play } from 'lucide-react';
import type { Language, PortfolioSession, StudioProfile } from '../types/portfolio';
import { EASE, pad2, tr } from './shared';

interface HeroProps {
  lang: Language;
  profile: StudioProfile;
  slides: PortfolioSession[];
  photoCount: number;
  filmCount: number;
  onExplore: () => void;
  onFilms: () => void;
  onOpen: (s: PortfolioSession) => void;
}

const SLIDE_MS = 6000;

export function Hero({ lang, profile, slides, photoCount, filmCount, onExplore, onFilms, onOpen }: HeroProps) {
  const [index, setIndex] = useState(0);
  const count = slides.length;

  useEffect(() => {
    if (count < 2) return;
    const id = window.setTimeout(() => setIndex((i) => (i + 1) % count), SLIDE_MS);
    return () => window.clearTimeout(id);
  }, [index, count]);

  useEffect(() => {
    if (index >= count) setIndex(0);
  }, [count, index]);

  const current = slides[index] ?? null;
  const next = count > 1 ? slides[(index + 1) % count] : null;
  const [first, ...rest] = (lang === 'ar' ? profile.nameAr : profile.nameEn).split(' ');
  const surname = rest.join(' ');
  const ArrowIcon = ArrowRight;

  return (
    <section id="top" className="hero">
      <div className="wrap hero-grid">
        <div className="hero-copy">
          <motion.span
            className="eyebrow"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease: EASE, delay: 0.1 }}
          >
            {tr(lang, 'مصوّرة أفراح وبورتريه', 'Wedding & portrait photographer')}
          </motion.span>

          <h1 className="hero-name">
            <span className="line">
              <motion.span initial={{ y: '105%' }} animate={{ y: 0 }} transition={{ duration: 1.1, ease: EASE, delay: 0.15 }}>
                {first}
              </motion.span>
            </span>
            {surname && (
              <span className="line">
                <motion.span
                  className="italic"
                  initial={{ y: '105%' }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1.1, ease: EASE, delay: 0.28 }}
                >
                  {surname}
                </motion.span>
              </span>
            )}
          </h1>

          <motion.p
            className="hero-tag"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.5 }}
          >
            {tr(lang, profile.bioAr, profile.bioEn)}
          </motion.p>

          <motion.div
            className="flex flex-wrap gap-3 mt-9"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, ease: EASE, delay: 0.62 }}
          >
            <button type="button" onClick={onExplore} className="btn btn-primary">
              {tr(lang, 'شوفي الأعمال', 'View the work')}
              <ArrowIcon className="rtl:-scale-x-100" />
            </button>
            {filmCount > 0 && (
              <button type="button" onClick={onFilms} className="btn btn-ghost">
                <Play className="!w-4 !h-4" />
                {tr(lang, 'الأفلام والريلز', 'Films & reels')}
              </button>
            )}
          </motion.div>

          <motion.div
            className="hero-meta"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 1, delay: 0.85 }}
          >
            <div>
              <strong className="tabular-nums">{pad2(photoCount)}</strong>
              <span>{tr(lang, 'جلسة تصوير', 'Photo stories')}</span>
            </div>
            <div>
              <strong className="tabular-nums">{pad2(filmCount)}</strong>
              <span>{tr(lang, 'فيلم وريل', 'Films & reels')}</span>
            </div>
            <div>
              <strong className="!text-[26px] !leading-[40px]">{tr(lang, profile.studioCityAr.split('·')[0], profile.studioCityEn.split('·')[0])}</strong>
              <span>{tr(lang, 'ومتاحة في كل مصر', 'and across Egypt')}</span>
            </div>
          </motion.div>
        </div>

        <motion.div
          className="hero-stage"
          initial={{ opacity: 0, scale: 0.98 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 1.4, ease: EASE }}
        >
          <button
            type="button"
            className="hero-frame cursor-zoom-in"
            onClick={() => current && onOpen(current)}
            aria-label={current ? tr(lang, current.titleAr, current.titleEn) : ''}
          >
            <AnimatePresence initial={false}>
              {current && (
                <motion.img
                  key={current.id}
                  src={current.coverImage}
                  alt={tr(lang, current.titleAr, current.titleEn)}
                  initial={{ opacity: 0, scale: 1.12 }}
                  animate={{ opacity: 1, scale: 1.02 }}
                  exit={{ opacity: 0 }}
                  transition={{ opacity: { duration: 1.2, ease: EASE }, scale: { duration: SLIDE_MS / 1000 + 1.2, ease: 'linear' } }}
                  style={{ objectPosition: '50% 35%' }}
                  fetchPriority="high"
                />
              )}
            </AnimatePresence>
            {current && (
              <span className="hero-caption">
                <span className="block font-mono-tech text-[10.5px] tracking-[0.2em] opacity-80 uppercase">
                  {tr(lang, current.locationAr, current.locationEn)}
                </span>
                <span className="block font-display text-2xl mt-1">{tr(lang, current.titleAr, current.titleEn)}</span>
              </span>
            )}
          </button>

          {next && (
            <button
              type="button"
              className="hero-frame-sm cursor-pointer"
              onClick={() => setIndex((i) => (i + 1) % count)}
              aria-label={tr(lang, 'الصورة التالية', 'Next frame')}
            >
              <AnimatePresence initial={false}>
                <motion.img
                  key={next.id}
                  src={next.coverImage}
                  alt=""
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 1, ease: EASE }}
                />
              </AnimatePresence>
            </button>
          )}

          {count > 1 && (
            <div className="hero-counter">
              <span className="tabular-nums">
                N° {pad2(index + 1)} <span className="opacity-50">/ {pad2(count)}</span>
              </span>
              <div className="hero-ticks">
                {slides.map((s, i) => (
                  <button key={s.id} type="button" onClick={() => setIndex(i)} aria-label={`${i + 1}`}>
                    {i === index ? (
                      <motion.i
                        key={`t-${index}`}
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        transition={{ duration: SLIDE_MS / 1000, ease: 'linear' }}
                      />
                    ) : (
                      <i style={{ transform: `scaleX(${i < index ? 1 : 0})` }} />
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}
        </motion.div>
      </div>

      <div className="scroll-cue" aria-hidden="true">
        <span>SCROLL</span>
        <i />
      </div>
    </section>
  );
}

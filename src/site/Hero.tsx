import { useEffect, useState } from 'react';
import { AnimatePresence, motion, useScroll, useTransform, type MotionValue } from 'motion/react';
import { ArrowRight, Play } from 'lucide-react';
import type { Language, StudioProfile } from '../types/portfolio';
import { EASE, pad2, tr } from './shared';

interface HeroProps {
  lang: Language;
  profile: StudioProfile;
  /** Photo frames known to load, best first. */
  frames: string[];
  photoCount: number;
  filmCount: number;
  onExplore: () => void;
  onFilms: () => void;
}

const STEP_MS = 2400; // one panel changes every step, so each panel holds ~3 steps

/** One tall panel of the triptych; crossfades to its next frame with a slow push-in. */
function Panel({ src, index, y }: { src?: string; index: number; y: MotionValue<number> }) {
  return (
    <motion.div className="hero-panel" style={{ y }}>
      <AnimatePresence initial={false}>
        {src && (
          <motion.img
            key={src}
            src={src}
            alt=""
            initial={{ opacity: 0, scale: 1.14 }}
            animate={{ opacity: 1, scale: 1.04 }}
            exit={{ opacity: 0 }}
            transition={{ opacity: { duration: 1.4, ease: EASE }, scale: { duration: 9, ease: 'linear' } }}
            fetchPriority={index === 1 ? 'high' : 'auto'}
            draggable={false}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export function Hero({ lang, profile, frames, photoCount, filmCount, onExplore, onFilms }: HeroProps) {
  const [tick, setTick] = useState(0);
  const n = frames.length;
  const { scrollY } = useScroll();
  // gentle parallax: outer panels drift slower than the middle one
  const ySide = useTransform(scrollY, [0, 900], [0, 90]);
  const yMid = useTransform(scrollY, [0, 900], [0, 180]);
  const copyY = useTransform(scrollY, [0, 700], [0, -60]);
  const copyOpacity = useTransform(scrollY, [0, 500], [1, 0]);

  useEffect(() => {
    if (n < 4) return;
    const id = window.setInterval(() => setTick((t) => t + 1), STEP_MS);
    return () => window.clearInterval(id);
  }, [n]);

  // Panel p shows frame p + 3 * (number of times panel p has changed so far); panels change in turn.
  const frameFor = (p: number) => {
    if (!n) return undefined;
    const changes = Math.floor((tick + (2 - p)) / 3);
    return frames[(p + 3 * changes) % n];
  };
  // on phones only the middle panel shows, so let it cycle through everything
  const mobileSrc = n ? frames[tick % n] : undefined;

  const [first, ...rest] = (lang === 'ar' ? profile.nameAr : profile.nameEn).split(' ');
  const surname = rest.join(' ');

  return (
    <section id="top" className="hero">
      <div className="hero-panels" aria-hidden="true">
        <Panel src={frameFor(0)} index={0} y={ySide} />
        <Panel src={frameFor(1)} index={1} y={yMid} />
        <Panel src={frameFor(2)} index={2} y={ySide} />
      </div>
      <div className="hero-mobile-bg" aria-hidden="true">
        <AnimatePresence initial={false}>
          {mobileSrc && (
            <motion.img
              key={mobileSrc}
              src={mobileSrc}
              alt=""
              initial={{ opacity: 0, scale: 1.12 }}
              animate={{ opacity: 1, scale: 1.02 }}
              exit={{ opacity: 0 }}
              transition={{ opacity: { duration: 1.2, ease: EASE }, scale: { duration: 8, ease: 'linear' } }}
            />
          )}
        </AnimatePresence>
      </div>
      <div className="hero-shade" aria-hidden="true" />

      <motion.div className="hero-copy wrap" style={{ y: copyY, opacity: copyOpacity }}>
        {profile.heroImageUrl && (
          <motion.figure
            className="hero-portrait"
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, ease: EASE, delay: 0.35 }}
          >
            <span>
              <img src={profile.heroImageUrl} alt={tr(lang, profile.nameAr, profile.nameEn)} />
            </span>
          </motion.figure>
        )}
        <motion.span
          className="eyebrow"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: EASE, delay: 0.5 }}
        >
          {tr(lang, 'تصوير أفراح · عرايس · أفلام', 'Weddings · Bridal · Films')}
        </motion.span>

        <h1 className="hero-name">
          <span className="line">
            <motion.span initial={{ y: '110%' }} animate={{ y: 0 }} transition={{ duration: 1.2, ease: EASE, delay: 0.6 }}>
              {first}
            </motion.span>
          </span>
          {surname && (
            <span className="line">
              <motion.span
                className="italic"
                initial={{ y: '110%' }}
                animate={{ y: 0 }}
                transition={{ duration: 1.2, ease: EASE, delay: 0.72 }}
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
          transition={{ duration: 0.9, ease: EASE, delay: 0.95 }}
        >
          {/* her own line, kept in English in both languages */}
          <span dir="ltr">We work hard to save your happy moments</span>
        </motion.p>

        <motion.div
          className="flex flex-wrap justify-center gap-3 mt-9"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.9, ease: EASE, delay: 1.05 }}
        >
          <button type="button" onClick={onExplore} className="btn btn-light">
            {tr(lang, 'شوفي الأعمال', 'View the work')}
            <ArrowRight className="rtl:-scale-x-100" />
          </button>
          {filmCount > 0 && (
            <button type="button" onClick={onFilms} className="btn btn-on-image">
              <Play className="!w-4 !h-4" />
              {tr(lang, 'الأفلام والريلز', 'Films & reels')}
            </button>
          )}
        </motion.div>
      </motion.div>

      <motion.div
        className="hero-foot wrap"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 1, delay: 1.3 }}
      >
        <span className="tabular-nums">
          {pad2(photoCount)} {tr(lang, 'جلسة', 'stories')} · {pad2(filmCount)} {tr(lang, 'فيلم', 'films')}
        </span>
        <span className="hero-cue">
          <i />
          {tr(lang, 'انزلي', 'Scroll')}
        </span>
        <span>{tr(lang, profile.studioCityAr, profile.studioCityEn)}</span>
      </motion.div>
    </section>
  );
}

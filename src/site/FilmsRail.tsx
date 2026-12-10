import { useRef } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, ArrowRight, Facebook, Instagram, Play } from 'lucide-react';
import type { Language, PortfolioSession } from '../types/portfolio';
import { EASE, pad2, tr } from './shared';
import { RevealTitle } from './motion';

interface FilmsRailProps {
  lang: Language;
  films: PortfolioSession[];
  instagramUrl: string;
  facebookUrl: string;
  onOpen: (s: PortfolioSession) => void;
}

export function FilmsRail({ lang, films, instagramUrl, facebookUrl, onOpen }: FilmsRailProps) {
  const rail = useRef<HTMLDivElement>(null);
  if (films.length === 0) return null;

  const scrollBy = (dir: 1 | -1) => {
    const el = rail.current;
    if (!el) return;
    const step = Math.min(el.clientWidth * 0.8, 680);
    // in RTL the scroll axis is mirrored
    el.scrollBy({ left: dir * step * (lang === 'ar' ? -1 : 1), behavior: 'smooth' });
  };

  return (
    <section id="films" className="films section">
      <div className="wrap">
        <div className="section-head">
          <div>
            <span className="eyebrow">{tr(lang, '02 — الأفلام والريلز', '02 — Films & reels')}</span>
            <RevealTitle
              lines={[
                lang === 'ar' ? (
                  <>
                    الحكاية <em>بتتحرك</em>
                  </>
                ) : (
                  <>
                    Moments, <em>in motion</em>
                  </>
                ),
              ]}
            />
          </div>
          <div className="flex items-center gap-3">
            <a href={instagramUrl} target="_blank" rel="noopener noreferrer" className="icon-btn" aria-label="Instagram">
              <Instagram />
            </a>
            {facebookUrl && (
              <a href={facebookUrl} target="_blank" rel="noopener noreferrer" className="icon-btn" aria-label="Facebook">
                <Facebook />
              </a>
            )}
            <span className="w-px h-8 bg-[var(--line)] mx-2" />
            <button type="button" className="icon-btn" onClick={() => scrollBy(-1)} aria-label={tr(lang, 'السابق', 'Previous')}>
              <ArrowLeft className="rtl:-scale-x-100" />
            </button>
            <button type="button" className="icon-btn" onClick={() => scrollBy(1)} aria-label={tr(lang, 'التالي', 'Next')}>
              <ArrowRight className="rtl:-scale-x-100" />
            </button>
          </div>
        </div>
      </div>

      <div ref={rail} className="rail">
        {films.map((f, i) => (
          <motion.button
            key={f.id}
            type="button"
            className="film-card"
            data-cursor={tr(lang, 'شغّلي', 'Play')}
            onClick={() => onOpen(f)}
            initial={{ opacity: 0, y: 80, rotate: lang === 'ar' ? -3 : 3 }}
            whileInView={{ opacity: 1, y: 0, rotate: 0 }}
            viewport={{ once: true, margin: '-40px' }}
            transition={{ duration: 1.1, ease: EASE, delay: Math.min(i, 4) * 0.09 }}
          >
            <div className="film-media">
              <img src={f.coverImage} alt={tr(lang, f.titleAr, f.titleEn)} loading="lazy" decoding="async" />
              <span className="film-top">
                <span>REEL {pad2(i + 1)}</span>
                <span>{f.duration}</span>
              </span>
              <span className="film-play">
                <Play className="w-5 h-5 fill-current ms-0.5" />
              </span>
              <span className="film-info">
                <span className="block font-mono-tech text-[10px] tracking-[0.18em] opacity-75 uppercase mb-2">
                  {tr(lang, f.locationAr, f.locationEn)}
                </span>
                <h3>{tr(lang, f.titleAr, f.titleEn)}</h3>
              </span>
            </div>
          </motion.button>
        ))}
      </div>
    </section>
  );
}

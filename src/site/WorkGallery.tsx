import { useMemo } from 'react';
import { motion } from 'motion/react';
import { Maximize2 } from 'lucide-react';
import type { Language, PortfolioSession, SessionCategory } from '../types/portfolio';
import { RevealImage, RevealTitle } from './motion';
import { CATEGORY_LABELS, EASE, formatSessionDate, pad2, tr, useImageStatus } from './shared';

export type WorkFilter = 'all' | SessionCategory;

interface WorkGalleryProps {
  lang: Language;
  sessions: PortfolioSession[];
  filter: WorkFilter;
  onFilter: (f: WorkFilter) => void;
  onOpen: (s: PortfolioSession, frame?: number) => void;
}

const FRAMES_PER_STORY = 4;

function matches(s: PortfolioSession, f: WorkFilter) {
  if (s.mediaType !== 'photo') return false; // films live in their own rail
  return f === 'all' || s.category === f;
}

const framesOf = (s: PortfolioSession) =>
  Array.from(new Set([s.coverImage, ...(s.galleryImages || [])].filter(Boolean)));

export function WorkGallery({ lang, sessions, filter, onFilter, onOpen }: WorkGalleryProps) {
  const filters = useMemo(() => {
    const cats: WorkFilter[] = ['all', 'weddings', 'bridal', 'editorial', 'family'];
    return cats
      .map((f) => ({
        id: f,
        count: sessions.filter((s) => matches(s, f)).length,
        label:
          f === 'all' ? tr(lang, 'الكل', 'All') : tr(lang, CATEGORY_LABELS[f].ar, CATEGORY_LABELS[f].en),
      }))
      .filter((f) => f.id === 'all' || f.count > 0);
  }, [sessions, lang]);

  const list = sessions.filter((s) => matches(s, filter));
  const status = useImageStatus(list.flatMap(framesOf));
  // Imagery first: each story contributes up to four of its frames that actually load.
  const tiles = list.flatMap((s) =>
    framesOf(s)
      .map((src, frame) => ({ s, src, frame }))
      .filter((t) => status(t.src) !== false)
      .slice(0, FRAMES_PER_STORY)
  );

  return (
    <section id="work" className="section">
      <div className="wrap">
        <div className="section-head">
          <div>
            <span className="eyebrow">{tr(lang, '01 — المعرض', '01 — Portfolio')}</span>
            <RevealTitle
              lines={[
                lang === 'ar' ? (
                  <>
                    لحظات <em>بتفضل</em> معاكي
                  </>
                ) : (
                  <>
                    Stories, <em>kept</em> forever
                  </>
                ),
              ]}
            />
          </div>
          <div className="filters" role="tablist">
            {filters.map((f) => (
              <button
                key={f.id}
                type="button"
                role="tab"
                aria-selected={filter === f.id}
                className={`chip ${filter === f.id ? 'is-active' : ''}`}
                onClick={() => onFilter(f.id)}
              >
                {f.label}
                <sup className="tabular-nums">{pad2(f.count)}</sup>
              </button>
            ))}
          </div>
        </div>

        <div className="masonry" key={filter}>
            {tiles.map(({ s, src, frame }, i) => (
              <motion.button
                key={src}
                type="button"
                className="work-card"
                data-cursor={tr(lang, 'شوفي', 'View')}
                onClick={() => onOpen(s, frame)}
                initial={{ opacity: 0, y: 60 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{ duration: 1.1, ease: EASE, delay: (i % 3) * 0.08 }}
              >
                <div className="work-media">
                  <RevealImage src={src} alt={tr(lang, s.titleAr, s.titleEn)} delay={(i % 3) * 0.08} />
                  <span className="work-view">
                    <Maximize2 className="w-3.5 h-3.5" />
                    {tr(lang, 'افتحي الجلسة', 'Open story')}
                  </span>
                </div>
                {frame === 0 && (
                  <div className="work-meta">
                    <div className="min-w-0">
                      <h3 className="work-title">{tr(lang, s.titleAr, s.titleEn)}</h3>
                      <p className="work-sub">
                        {tr(lang, s.locationAr, s.locationEn)}
                        {s.sessionDate && <> · {formatSessionDate(s.sessionDate, lang)}</>}
                      </p>
                    </div>
                    <span className="work-index tabular-nums">
                      {pad2(framesOf(s).filter((x) => status(x) !== false).length)} {tr(lang, 'صور', 'frames')}
                    </span>
                  </div>
                )}
              </motion.button>
            ))}
        </div>

        {tiles.length === 0 && (
          <p className="text-center text-[var(--mute)] py-20">{tr(lang, 'مفيش أعمال هنا لسه.', 'Nothing here yet.')}</p>
        )}
      </div>
    </section>
  );
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { parseSocialEmbedUrl } from '../lib/instagram';
import type { Language, PortfolioSession } from '../types/portfolio';
import { CATEGORY_LABELS, EASE, formatSessionDate, pad2, tr, useImageStatus } from './shared';

interface LightboxProps {
  lang: Language;
  session: PortfolioSession | null;
  /** Index into the story's frames (cover first) to open on. */
  startFrame?: number;
  onClose: () => void;
  onBook: () => void;
}

function videoSource(url: string): { type: 'mp4' | 'iframe' | 'none'; src: string } {
  const clean = (url || '').trim();
  if (!clean) return { type: 'none', src: '' };
  if (/\.(mp4|webm|mov)(\?.*)?$/i.test(clean) || clean.startsWith('data:video/')) return { type: 'mp4', src: clean };
  const yt = clean.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{6,})/);
  if (yt) return { type: 'iframe', src: `https://www.youtube.com/embed/${yt[1]}?autoplay=1` };
  const vimeo = clean.match(/vimeo\.com\/(\d+)/);
  if (vimeo) return { type: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1` };
  const social = parseSocialEmbedUrl(clean);
  if (social && social.platform !== 'facebook-post') return { type: 'iframe', src: social.embedUrl };
  return { type: 'none', src: '' };
}

export function Lightbox({ lang, session, startFrame = 0, onClose, onBook }: LightboxProps) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const touchX = useRef<number | null>(null);

  const all = useMemo(
    () => (session ? Array.from(new Set([session.coverImage, ...(session.galleryImages || [])].filter(Boolean))) : []),
    [session]
  );
  const status = useImageStatus(all);
  const images = all.filter((src) => status(src) !== false);
  const video = useMemo(() => videoSource(session?.videoUrl || ''), [session?.videoUrl]);
  const isVideo = session?.mediaType === 'video';
  const dirSign = lang === 'ar' ? -1 : 1;

  useEffect(() => {
    const target = all[startFrame];
    const pos = target ? images.indexOf(target) : -1;
    setIndex(pos > 0 ? pos : 0);
    setPlaying(false);
    // only when a new story opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.id, startFrame]);

  useEffect(() => {
    if (index >= images.length && images.length) setIndex(0);
  }, [images.length, index]);

  useEffect(() => {
    if (!session) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (images.length > 1 && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        const step = (e.key === 'ArrowRight' ? 1 : -1) * dirSign;
        setIndex((i) => (i + step + images.length) % images.length);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [session, images.length, onClose, dirSign]);

  const go = (step: number) => setIndex((i) => (i + step + images.length) % images.length);
  const sourceLink = session?.instagramPostUrl || session?.videoUrl || '';
  const sourceIsInstagram = /instagram\.com/i.test(sourceLink);

  return (
    <AnimatePresence>
      {session && (
        <motion.div
          className="lightbox"
          role="dialog"
          aria-modal="true"
          aria-label={tr(lang, session.titleAr, session.titleEn)}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.4, ease: EASE }}
        >
          <div
            className="lb-stage"
            onTouchStart={(e) => (touchX.current = e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX.current == null || images.length < 2) return;
              const dx = e.changedTouches[0].clientX - touchX.current;
              if (Math.abs(dx) > 50) go((dx < 0 ? 1 : -1) * dirSign);
              touchX.current = null;
            }}
          >
            <button type="button" className="lb-btn absolute top-5 end-5 z-10 lg:hidden" onClick={onClose} aria-label="Close">
              <X className="w-5 h-5" />
            </button>

            {isVideo && playing && video.type === 'mp4' ? (
              <video src={video.src} controls autoPlay playsInline className="max-h-full max-w-full" />
            ) : isVideo && playing && video.type === 'iframe' ? (
              <iframe
                src={video.src}
                title={tr(lang, session.titleAr, session.titleEn)}
                allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
                className="h-full max-h-[80vh] aspect-[9/16] max-w-full border-0 rounded"
              />
            ) : (
              <AnimatePresence mode="wait" initial={false}>
                {images[index] && (
                  <motion.img
                    key={images[index]}
                    src={images[index]}
                    alt={tr(lang, session.titleAr, session.titleEn)}
                    initial={{ opacity: 0, scale: 0.985 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45, ease: EASE }}
                    draggable={false}
                  />
                )}
              </AnimatePresence>
            )}

            {isVideo && !playing && video.type !== 'none' && (
              <button
                type="button"
                className="film-play !w-20 !h-20 !-mt-10 !-ms-10 cursor-pointer"
                style={{ position: 'absolute' }}
                onClick={() => setPlaying(true)}
                aria-label={tr(lang, 'تشغيل', 'Play')}
              >
                <svg viewBox="0 0 24 24" className="w-7 h-7 fill-current ms-1">
                  <path d="M8 5v14l11-7z" />
                </svg>
              </button>
            )}

            {!playing && images.length > 1 && (
              <>
                <button type="button" className="lb-btn absolute start-5 top-1/2 -translate-y-1/2" onClick={() => go(-1)} aria-label="Previous">
                  <ChevronLeft className="w-5 h-5 rtl:-scale-x-100" />
                </button>
                <button type="button" className="lb-btn absolute end-5 top-1/2 -translate-y-1/2" onClick={() => go(1)} aria-label="Next">
                  <ChevronRight className="w-5 h-5 rtl:-scale-x-100" />
                </button>
                <div className="lb-thumbs">
                  {images.map((src, i) => (
                    <button key={src} type="button" className={i === index ? 'is-active' : ''} onClick={() => setIndex(i)} aria-label={`${i + 1}`}>
                      <img src={src} alt="" />
                    </button>
                  ))}
                </div>
              </>
            )}
          </div>

          <aside className="lb-side">
            <button type="button" className="lb-btn absolute top-5 end-5 hidden lg:grid" onClick={onClose} aria-label="Close">
              <X className="w-5 h-5" />
            </button>
            <span className="font-mono-tech text-[11px] tracking-[0.2em] text-[#cfa96b] uppercase">
              {isVideo ? tr(lang, 'فيلم', 'Film') : tr(lang, CATEGORY_LABELS[session.category]?.ar ?? '', CATEGORY_LABELS[session.category]?.en ?? '')}
              {images.length > 1 && !playing && (
                <span className="text-white/50 ms-3 tabular-nums">
                  {pad2(index + 1)} / {pad2(images.length)}
                </span>
              )}
            </span>
            <h2 className="font-display text-[34px] leading-[1.15] mt-3">{tr(lang, session.titleAr, session.titleEn)}</h2>
            <p className="text-sm text-white/55 mt-2">
              {tr(lang, session.locationAr, session.locationEn)}
              {session.sessionDate && <> · {formatSessionDate(session.sessionDate, lang)}</>}
            </p>
            {(session.storyAr || session.storyEn) && (
              <p className="text-[15px] leading-[1.85] text-white/75 mt-6">{tr(lang, session.storyAr, session.storyEn)}</p>
            )}
            {session.cameraSpecs && <p className="font-mono-tech text-[11px] text-white/40 mt-6">{session.cameraSpecs}</p>}

            <div className="mt-auto pt-8 flex flex-col gap-3">
              <button
                type="button"
                className="btn btn-primary w-full"
                style={{ ['--accent' as string]: '#cfa96b', ['--accent-ink' as string]: '#1a130a', ['--ink' as string]: '#f4ece0', ['--bg' as string]: '#0c0a08' }}
                onClick={() => {
                  onClose();
                  onBook();
                }}
              >
                {tr(lang, 'احجزي جلسة زي دي', 'Book a session like this')}
                <ArrowUpRight />
              </button>
              {sourceLink && (
                <a href={sourceLink} target="_blank" rel="noopener noreferrer" className="btn btn-on-image w-full">
                  {sourceIsInstagram ? tr(lang, 'شوفيها على إنستجرام', 'View on Instagram') : tr(lang, 'شوفيها على فيسبوك', 'View on Facebook')}
                  <ArrowUpRight />
                </a>
              )}
            </div>
          </aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

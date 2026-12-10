import { useRef } from 'react';
import { motion, useScroll, useTransform } from 'motion/react';
import type { Language } from '../types/portfolio';
import { EASE, tr } from './shared';

interface StoryBandProps {
  lang: Language;
  image?: string;
}

/** A full-bleed cinematic pause between the portfolio and the films. */
export function StoryBand({ lang, image }: StoryBandProps) {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const y = useTransform(scrollYProgress, [0, 1], ['-12%', '12%']);
  const scale = useTransform(scrollYProgress, [0, 0.5, 1], [1.18, 1.06, 1.18]);
  if (!image) return null;

  return (
    <section ref={ref} className="story-band" aria-label={tr(lang, 'اقتباس', 'Quote')}>
      <motion.img src={image} alt="" style={{ y, scale }} loading="lazy" />
      <div className="story-band-shade" />
      <div className="wrap story-band-copy">
        <motion.span
          className="eyebrow"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1 }}
        >
          {tr(lang, 'من عدسة هبة', 'Through Heba’s lens')}
        </motion.span>
        <motion.blockquote
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 1.2, ease: EASE }}
        >
          {lang === 'ar' ? (
            <>
              كل صورة فيها <em>حكاية</em>،
              <br />
              وأنا هنا عشان أحفظها.
            </>
          ) : (
            <>
              Every frame holds a <em>story</em>.
              <br />
              I am here to keep it.
            </>
          )}
        </motion.blockquote>
      </div>
    </section>
  );
}

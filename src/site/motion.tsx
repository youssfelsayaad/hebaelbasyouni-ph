import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  animate,
  motion,
  useAnimationFrame,
  useInView,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
  useVelocity,
} from 'motion/react';
import { EASE } from './shared';

/** Heading whose lines slide up from behind a mask when scrolled into view. */
export function RevealTitle({ lines, className = 'section-title mt-5' }: { lines: ReactNode[]; className?: string }) {
  return (
    <h2 className={className}>
      {lines.map((line, i) => (
        <span key={i} className="block overflow-hidden pb-[0.08em]">
          <motion.span
            className="inline-block"
            initial={{ y: '105%', rotate: 2 }}
            whileInView={{ y: 0, rotate: 0 }}
            viewport={{ once: true, margin: '-60px' }}
            transition={{ duration: 1.1, ease: EASE, delay: i * 0.1 }}
          >
            {line}
          </motion.span>
        </span>
      ))}
    </h2>
  );
}

/** Image that unveils with a curtain and settles from a slight zoom; drifts a little on scroll. */
export function RevealImage({ src, alt, delay = 0 }: { src: string; alt: string; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start end', 'end start'] });
  const drift = useTransform(scrollYProgress, [0, 1], ['-6%', '6%']);
  return (
    <motion.div
      ref={ref}
      className="overflow-hidden"
      initial={{ clipPath: 'inset(100% 0% 0% 0%)' }}
      whileInView={{ clipPath: 'inset(0% 0% 0% 0%)' }}
      viewport={{ once: true, margin: '-40px' }}
      transition={{ duration: 1.2, ease: EASE, delay }}
    >
      <motion.div style={{ y: drift }} className="scale-[1.14]">
        <motion.img
          src={src}
          alt={alt}
          loading="lazy"
          decoding="async"
          initial={{ scale: 1.25 }}
          whileInView={{ scale: 1 }}
          viewport={{ once: true, margin: '-40px' }}
          transition={{ duration: 1.8, ease: EASE, delay }}
        />
      </motion.div>
    </motion.div>
  );
}

/** Number that counts up the first time it is seen. */
export function CountUp({ to, pad = 2 }: { to: number; pad?: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-40px' });
  const [value, setValue] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const c = animate(0, to, { duration: 1.6, ease: EASE, onUpdate: (v) => setValue(Math.round(v)) });
    return () => c.stop();
  }, [inView, to]);
  return <span ref={ref}>{String(value).padStart(pad, '0')}</span>;
}

/** Marquee that drifts on its own and speeds up / reverses with the scroll. */
export function VelocityMarquee({ children, rtl, baseSpeed = 2.2 }: { children: ReactNode; rtl: boolean; baseSpeed?: number }) {
  const x = useMotionValue(0);
  const { scrollY } = useScroll();
  const velocity = useSpring(useVelocity(scrollY), { damping: 50, stiffness: 400 });
  const factor = useTransform(velocity, [-2000, 0, 2000], [-5, 0, 5], { clamp: false });
  const skew = useTransform(velocity, [-2500, 0, 2500], [6, 0, -6]);
  const dir = useRef(1);
  const track = useRef<HTMLDivElement>(null);

  useAnimationFrame((_, delta) => {
    const half = (track.current?.scrollWidth ?? 0) / 2;
    if (!half) return;
    const f = factor.get();
    if (f < 0) dir.current = -1;
    else if (f > 0) dir.current = 1;
    const move = dir.current * baseSpeed * (delta / 16) * (1 + Math.abs(f));
    let next = x.get() - move * (rtl ? -1 : 1);
    // wrap within one copy's width so the loop is seamless
    if (rtl) {
      if (next > half) next -= half;
      if (next < 0) next += half;
    } else {
      if (next < -half) next += half;
      if (next > 0) next -= half;
    }
    x.set(next);
  });

  return (
    <motion.div ref={track} className="marquee-track" style={{ x, skewX: skew }}>
      {children}
      {children}
    </motion.div>
  );
}

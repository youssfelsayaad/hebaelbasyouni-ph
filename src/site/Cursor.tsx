import { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';

/**
 * A soft follower dot on desktop that grows into a labelled disc over anything with
 * `data-cursor="…"` (gallery frames, films). Hidden on touch screens.
 */
export function Cursor() {
  const [enabled] = useState(() => typeof window !== 'undefined' && window.matchMedia('(pointer: fine)').matches);
  const [label, setLabel] = useState('');
  const [visible, setVisible] = useState(false);
  const x = useMotionValue(-100);
  const y = useMotionValue(-100);
  const sx = useSpring(x, { stiffness: 500, damping: 40, mass: 0.4 });
  const sy = useSpring(y, { stiffness: 500, damping: 40, mass: 0.4 });

  useEffect(() => {
    if (!enabled) return;
    document.documentElement.classList.add('has-cursor');
    const onMove = (e: PointerEvent) => {
      x.set(e.clientX);
      y.set(e.clientY);
      setVisible(true);
      const el = (e.target as Element | null)?.closest?.('[data-cursor]');
      setLabel(el?.getAttribute('data-cursor') ?? '');
    };
    const onLeave = () => setVisible(false);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    return () => {
      document.documentElement.classList.remove('has-cursor');
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, [enabled, x, y]);

  if (!enabled) return null;
  const active = Boolean(label);
  return (
    <motion.div
      className="cursor"
      aria-hidden="true"
      style={{ x: sx, y: sy }}
      animate={{
        width: active ? 96 : 10,
        height: active ? 96 : 10,
        opacity: visible ? 1 : 0,
      }}
      transition={{ type: 'spring', stiffness: 300, damping: 26 }}
    >
      <motion.span animate={{ opacity: active ? 1 : 0, scale: active ? 1 : 0.6 }} transition={{ duration: 0.2 }}>
        {label}
      </motion.span>
    </motion.div>
  );
}

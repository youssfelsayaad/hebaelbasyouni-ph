import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Menu, Moon, Sun, X } from 'lucide-react';
import type { Language } from '../types/portfolio';
import { EASE, tr, type Theme } from './shared';

interface SiteHeaderProps {
  lang: Language;
  theme: Theme;
  nameAr: string;
  nameEn: string;
  portrait?: string;
  solid?: boolean;
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onNavigate: (id: string) => void;
  onHome: () => void;
}

export function SiteHeader({
  lang,
  theme,
  nameAr,
  nameEn,
  portrait,
  solid,
  onToggleLang,
  onToggleTheme,
  onNavigate,
  onHome,
}: SiteHeaderProps) {
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 40);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [open]);

  const links = [
    { id: 'work', label: tr(lang, 'الأعمال', 'Work') },
    { id: 'films', label: tr(lang, 'الأفلام', 'Films') },
    { id: 'services', label: tr(lang, 'الخدمات', 'Services') },
    { id: 'about', label: tr(lang, 'عن هبة', 'About') },
  ];

  const go = (id: string) => {
    setOpen(false);
    window.setTimeout(() => onNavigate(id), open ? 250 : 0);
  };

  return (
    <>
      <header className={`site-header on-hero ${scrolled || solid ? 'is-solid' : ''}`}>
        <div className="wrap bar">
          <button type="button" onClick={onHome} className="brand cursor-pointer" aria-label={nameEn}>
            {portrait ? (
              <span className="brand-mark brand-photo">
                <img src={portrait} alt="" />
              </span>
            ) : (
              <span className="brand-mark">HE</span>
            )}
            <span className="text-start">
              <span className="brand-name">{tr(lang, nameAr, nameEn)}</span>
              <span className="brand-sub">Photography · Films</span>
            </span>
          </button>

          <nav className="nav-links" aria-label={tr(lang, 'القائمة', 'Primary')}>
            {links.map((l) => (
              <button key={l.id} type="button" onClick={() => go(l.id)} className="link-underline cursor-pointer">
                {l.label}
              </button>
            ))}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              className="icon-btn text-[12px] font-semibold"
              aria-label={tr(lang, 'English', 'العربية')}
            >
              {lang === 'ar' ? 'EN' : 'ع'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              className="icon-btn"
              aria-label={tr(lang, 'تغيير المظهر', 'Toggle theme')}
            >
              {theme === 'dark' ? <Sun /> : <Moon />}
            </button>
            <button type="button" onClick={() => go('contact')} className="btn btn-primary hidden sm:inline-flex !h-[42px] !px-5 ms-2">
              {tr(lang, 'احجزي جلستك', 'Book a session')}
              <ArrowUpRight />
            </button>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="icon-btn lg:hidden"
              aria-label={tr(lang, 'فتح القائمة', 'Open menu')}
            >
              <Menu />
            </button>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {open && (
          <motion.div
            className="mobile-menu"
            initial={{ clipPath: 'inset(0 0 100% 0)' }}
            animate={{ clipPath: 'inset(0 0 0% 0)' }}
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.6, ease: EASE }}
          >
            <div className="wrap bar flex items-center justify-between h-[76px]">
              <span className="brand">
                {portrait ? (
              <span className="brand-mark brand-photo">
                <img src={portrait} alt="" />
              </span>
            ) : (
              <span className="brand-mark">HE</span>
            )}
                <span className="brand-name">{tr(lang, nameAr, nameEn)}</span>
              </span>
              <button type="button" className="icon-btn" onClick={() => setOpen(false)} aria-label="Close">
                <X />
              </button>
            </div>
            <nav className="wrap flex-1 flex flex-col justify-center gap-2">
              {[...links, { id: 'contact', label: tr(lang, 'الحجز', 'Booking') }].map((l, i) => (
                <motion.button
                  key={l.id}
                  type="button"
                  onClick={() => go(l.id)}
                  initial={{ opacity: 0, y: 24 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 + i * 0.06, duration: 0.6, ease: EASE }}
                >
                  <span className="font-mono-tech text-xs text-[var(--accent)] me-4 align-middle">0{i + 1}</span>
                  {l.label}
                </motion.button>
              ))}
            </nav>
            <div className="wrap pb-10 text-sm text-[var(--mute)]">
              {tr(lang, 'تصوير أفراح · عرايس · ريلز سينمائية', 'Weddings · Bridal · Cinema reels')}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

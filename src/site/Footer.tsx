import { ArrowUp } from 'lucide-react';
import type { Language, StudioProfile } from '../types/portfolio';
import { tr } from './shared';

interface FooterProps {
  lang: Language;
  profile: StudioProfile;
  onAdmin: () => void;
  onNavigate: (id: string) => void;
}

export function Footer({ lang, profile, onAdmin, onNavigate }: FooterProps) {
  const [first, ...rest] = (lang === 'ar' ? profile.nameAr : profile.nameEn).split(' ');
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="grid gap-10 md:grid-cols-[1.4fr_1fr_1fr] pb-16">
          <div>
            <p className="font-display text-3xl leading-tight max-w-sm">
              {tr(lang, profile.taglineAr, profile.taglineEn)}
            </p>
          </div>
          <div className="text-sm space-y-3">
            <p className="eyebrow !text-[var(--mute)]">{tr(lang, 'الموقع', 'Index')}</p>
            {[
              ['work', tr(lang, 'الأعمال', 'Work')],
              ['films', tr(lang, 'الأفلام', 'Films')],
              ['services', tr(lang, 'الخدمات', 'Services')],
              ['contact', tr(lang, 'الحجز', 'Booking')],
            ].map(([id, label]) => (
              <button key={id} type="button" onClick={() => onNavigate(id)} className="block link-underline text-[var(--ink-2)] hover:text-[var(--ink)] cursor-pointer">
                {label}
              </button>
            ))}
          </div>
          <div className="text-sm space-y-3">
            <p className="eyebrow !text-[var(--mute)]">{tr(lang, 'تابعيني', 'Follow')}</p>
            <a href={profile.instagramUrl} target="_blank" rel="noopener noreferrer" className="block link-underline text-[var(--ink-2)] hover:text-[var(--ink)] w-fit">
              Instagram
            </a>
            {profile.facebookUrl && (
              <a href={profile.facebookUrl} target="_blank" rel="noopener noreferrer" className="block link-underline text-[var(--ink-2)] hover:text-[var(--ink)] w-fit">
                Facebook
              </a>
            )}
            <p className="font-mono-tech text-[var(--mute)]" dir="ltr">
              {profile.studioPhone}
            </p>
          </div>
        </div>

        <div className="footer-word" aria-hidden="true">
          {first} <em>{rest.join(' ')}</em>
        </div>

        <div className="mt-10 pt-6 border-t border-[var(--line)] flex flex-wrap items-center justify-between gap-4 text-xs text-[var(--mute)]">
          <span>
            © {new Date().getFullYear()} {tr(lang, profile.nameAr, profile.nameEn)} · {tr(lang, profile.studioCityAr, profile.studioCityEn)}
          </span>
          <div className="flex items-center gap-6">
            <button type="button" onClick={onAdmin} className="link-underline cursor-pointer">
              {tr(lang, 'دخول الأدمن', 'Studio admin')}
            </button>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="icon-btn !w-9 !h-9"
              aria-label={tr(lang, 'لأعلى', 'Back to top')}
            >
              <ArrowUp />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

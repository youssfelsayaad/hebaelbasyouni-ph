import { useRef } from 'react';
import { motion } from 'motion/react';
import { Camera, Instagram } from 'lucide-react';
import type { Language, StudioProfile } from '../types/portfolio';
import { EASE, pad2, tr } from './shared';
import { CountUp } from './motion';

interface AboutProps {
  lang: Language;
  profile: StudioProfile;
  photoCount: number;
  filmCount: number;
  isAdmin: boolean;
  onUploadPortrait: (file: File) => Promise<void>;
}

export function About({ lang, profile, photoCount, filmCount, isAdmin, onUploadPortrait }: AboutProps) {
  const fileRef = useRef<HTMLInputElement>(null);

  return (
    <section id="about" className="section" style={{ background: 'var(--bg-2)' }}>
      <div className="wrap about-grid">
        <motion.div
          className="about-photo"
          initial={{ clipPath: 'inset(12% 12% 12% 12%)', opacity: 0 }}
          whileInView={{ clipPath: 'inset(0% 0% 0% 0%)', opacity: 1 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 1.3, ease: EASE }}
        >
          <img src={profile.heroImageUrl} alt={tr(lang, profile.nameAr, profile.nameEn)} loading="lazy" />
          {isAdmin && (
            <>
              <button
                type="button"
                className="btn btn-on-image !h-10 !px-4 !text-xs absolute bottom-4 start-4"
                onClick={() => fileRef.current?.click()}
              >
                <Camera className="!w-4 !h-4" />
                {tr(lang, 'تغيير الصورة', 'Change photo')}
              </button>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void onUploadPortrait(f);
                  e.target.value = '';
                }}
              />
            </>
          )}
        </motion.div>

        <div>
          <span className="eyebrow">{tr(lang, '04 — عن هبة', '04 — About')}</span>
          <motion.p
            className="about-quote mt-7"
            initial={{ opacity: 0, y: 24 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 1, ease: EASE }}
          >
            {lang === 'ar' ? (
              <>
                بصوّر اللحظة زي ما <em>حسّيتيها</em>، مش زي ما اتظبطت.
              </>
            ) : (
              <>
                I photograph moments the way they <em>felt</em>, not the way they were posed.
              </>
            )}
          </motion.p>
          <p className="mt-8 text-[16px] leading-[1.9] text-[var(--ink-2)] max-w-[560px]">
            {tr(lang, profile.bioAr, profile.bioEn)}
          </p>
          <p className="mt-4 text-[16px] leading-[1.9] text-[var(--ink-2)] max-w-[560px]">
            {tr(lang, profile.taglineAr, profile.taglineEn)}
          </p>

          <div className="stat-row">
            <div>
              <strong className="tabular-nums">
                <CountUp to={photoCount} />
              </strong>
              <span>{tr(lang, 'جلسة في المعرض', 'Stories in the portfolio')}</span>
            </div>
            <div>
              <strong className="tabular-nums">
                <CountUp to={filmCount} />
              </strong>
              <span>{tr(lang, 'فيلم وريل', 'Films & reels')}</span>
            </div>
            <div>
              <strong>{tr(lang, 'مصر', 'EG')}</strong>
              <span>{tr(lang, profile.studioCityAr, profile.studioCityEn)}</span>
            </div>
          </div>

          <a
            href={profile.instagramUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-3 mt-10 text-[15px] link-underline"
          >
            <Instagram className="w-4 h-4 text-[var(--accent)]" />
            <span className="font-mono-tech ltr" dir="ltr">
              {profile.handle}
            </span>
          </a>
        </div>
      </div>
    </section>
  );
}

interface ProcessProps {
  lang: Language;
}

const STEPS = [
  {
    ar: 'نتكلم',
    en: 'We talk',
    dAr: 'بتبعتيلي التاريخ والمكان ونوع الجلسة، ونتفق على الستايل والباقة المناسبة.',
    dEn: 'You send the date, place and type of session; we agree on the style and the right package.',
  },
  {
    ar: 'نخطط',
    en: 'We plan',
    dAr: 'بنرتب الأماكن والتوقيت عشان الضوء، ولو في ريل بنحدد اللقطات المهمة.',
    dEn: 'We plan locations and timing around the light, and the key shots if there is a reel.',
  },
  {
    ar: 'نصوّر',
    en: 'We shoot',
    dAr: 'يوم مريح من غير توتر. توجيه بسيط، وأغلب الوقت بستنى اللحظة الحقيقية.',
    dEn: 'A relaxed day. Light direction, and most of the time waiting for the real moment.',
  },
  {
    ar: 'تستلمي',
    en: 'You receive',
    dAr: 'صور متعدّلة بعناية وريل جاهز للنشر، في جاليري أونلاين سهل تشاركيه.',
    dEn: 'Carefully edited photos and a ready-to-post reel, in an online gallery that is easy to share.',
  },
];

export function Process({ lang }: ProcessProps) {
  return (
    <section className="section !pt-0">
      <div className="wrap">
        <div className="section-head !mb-10">
          <span className="eyebrow">{tr(lang, 'خطوات الشغل', 'How it works')}</span>
        </div>
        <div className="process">
          {STEPS.map((s, i) => (
            <motion.div
              key={s.en}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.8, ease: EASE, delay: i * 0.08 }}
            >
              <span className="step">{pad2(i + 1)}</span>
              <h3>{tr(lang, s.ar, s.en)}</h3>
              <p>{tr(lang, s.dAr, s.dEn)}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

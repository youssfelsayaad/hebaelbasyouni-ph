import { motion } from 'motion/react';
import type { Language } from '../types/portfolio';
import { EASE, pad2, tr } from './shared';
import { RevealTitle } from './motion';

interface ServicesProps {
  lang: Language;
  /** One image per service, picked from photos that load. */
  images: string[];
}

const SERVICES = [
  {
    ar: 'أفراح وكتب كتاب',
    en: 'Weddings',
    dAr: 'تغطية كاملة لليوم من التجهيز لحد آخر رقصة: ألبوم مطبوع، صور معدّلة بعناية، وريل سينمائي للحظات الأهم.',
    dEn: 'Full-day coverage from getting ready to the last dance: a curated, hand-edited album and a cinematic reel of the moments that matter.',
  },
  {
    ar: 'سيشن عروسة',
    en: 'Bridal portraits',
    dAr: 'سيشن هادي للعروسة لوحدها، بنهتم فيه بالتفاصيل: الفستان، الطرحة، الورد، والضوء اللي يليق بيكي.',
    dEn: 'A calm portrait session for the bride alone, slowed down for the dress, the veil, the flowers and the light.',
  },
  {
    ar: 'خطوبة وسيشن خارجي',
    en: 'Engagement & couples',
    dAr: 'سيشن في الشارع أو الجنينة أو أي مكان بيعبّر عنكم، بتوجيه بسيط يخلّي الصور طبيعية ومش متكلّفة.',
    dEn: 'Streets, gardens or a place that means something to you, with gentle direction that keeps every frame natural.',
  },
  {
    ar: 'ريلز سينمائية',
    en: 'Cinematic reels',
    dAr: 'ريلز عمودية جاهزة للسوشيال لفرحك أو سيشنك أو البراند بتاعك، بإضاءة دافية وحركة مدروسة.',
    dEn: 'Vertical reels ready for social, for your wedding, your session or your brand, in warm light and considered motion.',
  },
];

export function Services({ lang, images }: ServicesProps) {
  return (
    <section id="services" className="section">
      <div className="wrap">
        <div className="section-head">
          <div>
            <span className="eyebrow">{tr(lang, '03 — الخدمات', '03 — Services')}</span>
            <RevealTitle
              lines={[
                lang === 'ar' ? (
                  <>
                    إزاي <em>نشتغل</em> سوا
                  </>
                ) : (
                  <>
                    Ways to <em>work</em> together
                  </>
                ),
              ]}
            />
          </div>
          <p>
            {tr(
              lang,
              'كل جلسة بتتفصّل على حسب يومك وذوقك. ابعتيلي التاريخ والمكان وأنا أرد عليكي بالتفاصيل والباقات.',
              'Every session is shaped around your day and taste. Send the date and place and I will reply with details and packages.'
            )}
          </p>
        </div>

        <div>
          {SERVICES.map((s, i) => (
            <motion.div
              key={s.en}
              className="service-row"
              initial={{ opacity: 0, y: 50 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.9, ease: EASE, delay: i * 0.05 }}
            >
              <span className="num">({pad2(i + 1)})</span>
              <h3>{tr(lang, s.ar, s.en)}</h3>
              <p>{tr(lang, s.dAr, s.dEn)}</p>
              {images[i] ? (
                <div className="service-thumb">
                  <img src={images[i]} alt="" loading="lazy" />
                </div>
              ) : (
                <span />
              )}
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}

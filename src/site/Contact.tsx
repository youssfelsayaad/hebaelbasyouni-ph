import { useState, type FormEvent } from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, CheckCircle2, Facebook, Instagram, MessageCircle, Phone, Send } from 'lucide-react';
import type { Language, StudioProfile } from '../types/portfolio';
import { EASE, tr } from './shared';

interface ContactProps {
  lang: Language;
  profile: StudioProfile;
  image?: string;
  onSubmitInquiry: (payload: {
    clientName: string;
    clientPhone: string;
    sessionType: string;
    preferredDate: string;
    notes: string;
  }) => Promise<void>;
}

const TYPES = [
  { id: 'wedding', ar: 'فرح / كتب كتاب', en: 'Wedding' },
  { id: 'engagement', ar: 'خطوبة', en: 'Engagement' },
  { id: 'bridal', ar: 'سيشن عروسة', en: 'Bridal' },
  { id: 'editorial', ar: 'إيديتوريال / براندات', en: 'Editorial / brands' },
  { id: 'family', ar: 'عائلي', en: 'Family' },
];

export function Contact({ lang, profile, image, onSubmitInquiry }: ContactProps) {
  const [clientName, setClientName] = useState('');
  const [clientPhone, setClientPhone] = useState('');
  const [sessionType, setSessionType] = useState('wedding');
  const [preferredDate, setPreferredDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const digits = profile.studioPhone.replace(/[^\d]/g, '');
  const intl = digits.startsWith('0') ? `2${digits}` : digits;
  const hasPhone = digits.length >= 6;
  const typeLabel = TYPES.find((t) => t.id === sessionType);
  const whatsappUrl = hasPhone
    ? `https://wa.me/${intl}?text=${encodeURIComponent(
        lang === 'ar'
          ? `أهلاً يا هبة، عايزة أحجز ${typeLabel?.ar ?? 'جلسة تصوير'}`
          : `Hi Heba, I would like to book a ${typeLabel?.en ?? 'photo'} session.`
      )}`
    : '';

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (!clientName.trim() || clientPhone.trim().length < 4) {
      setErrorMsg(tr(lang, 'اكتبي الاسم ورقم التليفون عشان أقدر أتواصل معاكي.', 'Please enter your name and phone number.'));
      return;
    }
    setSubmitting(true);
    try {
      await onSubmitInquiry({
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
        sessionType,
        preferredDate: preferredDate.trim(),
        notes: notes.trim(),
      });
      setSubmitted(true);
      setClientName('');
      setClientPhone('');
      setPreferredDate('');
      setNotes('');
    } catch {
      setErrorMsg(
        tr(
          lang,
          'ماقدرناش نحفظ الطلب دلوقتي، ابعتيلي على واتساب أو إنستجرام مباشرة.',
          'Could not save the request right now. Please message me on WhatsApp or Instagram.'
        )
      );
    } finally {
      setSubmitting(false);
    }
  };

  const channels = [
    hasPhone && { href: whatsappUrl, icon: MessageCircle, label: 'WhatsApp', value: profile.studioPhone },
    hasPhone && { href: `tel:+${intl}`, icon: Phone, label: tr(lang, 'اتصال', 'Call'), value: profile.studioPhone },
    { href: profile.instagramUrl, icon: Instagram, label: 'Instagram', value: profile.handle },
    profile.facebookUrl && { href: profile.facebookUrl, icon: Facebook, label: 'Facebook', value: 'heba.elbasyuni' },
  ].filter(Boolean) as { href: string; icon: typeof Phone; label: string; value: string }[];

  return (
    <section id="contact" className="section">
      <div className="wrap">
        <motion.div
          className="contact-card"
          initial={{ opacity: 0, y: 40 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 1, ease: EASE }}
        >
          <div className="contact-grid">
            <div className="contact-visual">
              {image && <img src={image} alt="" loading="lazy" />}
              <span className="eyebrow !text-[#e9cf9f]">{tr(lang, '05 — الحجز', '05 — Booking')}</span>
              <h2 className="section-title !text-[#fbf6ee] mt-5">
                {lang === 'ar' ? (
                  <>
                    يلا نحكي <em className="!text-[#e9cf9f]">حكايتك</em>
                  </>
                ) : (
                  <>
                    Let’s tell <em className="!text-[#e9cf9f]">your</em> story
                  </>
                )}
              </h2>
              <p className="mt-4 text-[15px] leading-[1.8] text-white/75 max-w-[420px]">
                {tr(
                  lang,
                  'المواعيد بتتحجز بدري خصوصاً في موسم الأفراح. ابعتي التفاصيل وهرد عليكي في أقرب وقت.',
                  'Dates fill up early, especially in wedding season. Send the details and I will get back to you soon.'
                )}
              </p>
              <div className="mt-8">
                {channels.map((c) => (
                  <a key={c.label} href={c.href} target="_blank" rel="noopener noreferrer" className="channel">
                    <span className="flex items-center gap-3">
                      <c.icon className="w-4 h-4" />
                      <span className="text-sm">{c.label}</span>
                    </span>
                    <span className="flex items-center gap-2 font-mono-tech text-[13px] opacity-80" dir="ltr">
                      {c.value}
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </a>
                ))}
              </div>
            </div>

            <form className="form" onSubmit={handleSubmit} noValidate>
              {submitted ? (
                <div className="h-full min-h-[420px] flex flex-col items-center justify-center text-center gap-5">
                  <CheckCircle2 className="w-12 h-12 text-[var(--accent)]" />
                  <h3 className="font-display text-4xl">{tr(lang, 'وصلني طلبك', 'Request received')}</h3>
                  <p className="text-[var(--ink-2)] max-w-sm leading-relaxed">
                    {tr(lang, 'هتواصل معاكي قريب جداً. ولو مستعجلة ابعتيلي على واتساب.', 'I will be in touch very soon. If it is urgent, message me on WhatsApp.')}
                  </p>
                  <div className="flex gap-3 flex-wrap justify-center">
                    {whatsappUrl && (
                      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-primary">
                        WhatsApp <ArrowUpRight />
                      </a>
                    )}
                    <button type="button" className="btn btn-ghost" onClick={() => setSubmitted(false)}>
                      {tr(lang, 'طلب جديد', 'New request')}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-8">
                  <div>
                    <p className="field">
                      <label>{tr(lang, 'نوع الجلسة', 'Type of session')}</label>
                    </p>
                    <div className="type-pills">
                      {TYPES.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          className={`chip ${sessionType === t.id ? 'is-active' : ''}`}
                          onClick={() => setSessionType(t.id)}
                        >
                          {tr(lang, t.ar, t.en)}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-8">
                    <div className="field">
                      <label htmlFor="c-name">{tr(lang, 'الاسم', 'Your name')}</label>
                      <input
                        id="c-name"
                        value={clientName}
                        onChange={(e) => setClientName(e.target.value)}
                        placeholder={tr(lang, 'اسمك', 'Full name')}
                        autoComplete="name"
                        maxLength={100}
                      />
                    </div>
                    <div className="field">
                      <label htmlFor="c-phone">{tr(lang, 'رقم التليفون / واتساب', 'Phone / WhatsApp')}</label>
                      <input
                        id="c-phone"
                        value={clientPhone}
                        onChange={(e) => setClientPhone(e.target.value)}
                        placeholder="01xxxxxxxxx"
                        inputMode="tel"
                        autoComplete="tel"
                        dir="ltr"
                        className="rtl:text-right"
                        maxLength={40}
                      />
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="c-date">{tr(lang, 'التاريخ المتوقع', 'Preferred date')}</label>
                    <input
                      id="c-date"
                      type="date"
                      value={preferredDate}
                      onChange={(e) => setPreferredDate(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label htmlFor="c-notes">{tr(lang, 'احكيلي أكتر', 'Tell me more')}</label>
                    <textarea
                      id="c-notes"
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder={tr(lang, 'المكان، عدد الساعات، أي فكرة في دماغك…', 'Venue, hours, any ideas you have…')}
                      maxLength={800}
                    />
                  </div>
                  {errorMsg && <p className="text-sm text-red-400">{errorMsg}</p>}
                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <button type="submit" disabled={submitting} className="btn btn-primary disabled:opacity-60">
                      {submitting ? tr(lang, 'بيتبعت…', 'Sending…') : tr(lang, 'ابعتي الطلب', 'Send request')}
                      <Send className="rtl:-scale-x-100" />
                    </button>
                    {whatsappUrl && (
                      <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="text-sm link-underline text-[var(--ink-2)]">
                        {tr(lang, 'أو كلميني على واتساب', 'or message on WhatsApp')}
                      </a>
                    )}
                  </div>
                </div>
              )}
            </form>
          </div>
        </motion.div>
      </div>
    </section>
  );
}

import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import { AdminDashboard } from './components/AdminDashboard';
import { SeoHelmet } from './components/SeoHelmet';
import { usePortfolioStore } from './hooks/usePortfolioStore';
import { compressImageToDataUrl } from './lib/firebase';
import { About, Process } from './site/About';
import { Contact } from './site/Contact';
import { FilmsRail } from './site/FilmsRail';
import { Footer } from './site/Footer';
import { Hero } from './site/Hero';
import { Lightbox } from './site/Lightbox';
import { Services } from './site/Services';
import { SiteHeader } from './site/SiteHeader';
import { WorkGallery, type WorkFilter } from './site/WorkGallery';
import { EASE, imageRatio, tr, useImageStatus, useVisibleSessions, type Theme } from './site/shared';
import { StoryBand } from './site/StoryBand';
import { Cursor } from './site/Cursor';
import { VelocityMarquee } from './site/motion';
import type { Language, PortfolioSession } from './types/portfolio';

const MARQUEE_AR = ['أفراح', 'كتب كتاب', 'سيشن عروسة', 'خطوبة', 'ريلز سينمائية', 'تصوير طعام'];
const MARQUEE_EN = ['Weddings', 'Katb Ketab', 'Bridal portraits', 'Engagements', 'Cinema reels', 'Food stories'];

function readTheme(): Theme {
  try {
    const saved = localStorage.getItem('heba-theme');
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    /* storage blocked */
  }
  return 'dark';
}

export default function App() {
  const [lang, setLang] = useState<Language>('ar');
  const [theme, setTheme] = useState<Theme>(readTheme);
  const [activeView, setActiveView] = useState<'home' | 'admin'>(() =>
    window.location.hash === '#admin' ? 'admin' : 'home'
  );
  const [filter, setFilter] = useState<WorkFilter>('all');
  const [selectedSession, setSelectedSession] = useState<PortfolioSession | null>(null);
  const [startFrame, setStartFrame] = useState(0);
  const [intro, setIntro] = useState(true);

  const store = usePortfolioStore();
  const { visible, ready } = useVisibleSessions(store.sessions);

  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, { stiffness: 120, damping: 30, mass: 0.3 });

  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  }, [lang]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.classList.toggle('dark', theme === 'dark');
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#0c0a08' : '#f6f1e9');
    try {
      localStorage.setItem('heba-theme', theme);
    } catch {
      /* storage blocked */
    }
  }, [theme]);

  useEffect(() => {
    const t = window.setTimeout(() => setIntro(false), 1100);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const onHash = () => {
      if (window.location.hash === '#admin') setActiveView('admin');
    };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const photos = useMemo(() => visible.filter((s) => s.mediaType === 'photo'), [visible]);
  const films = useMemo(() => visible.filter((s) => s.mediaType === 'video'), [visible]);

  // Every photo frame of every story; probed once so we only ever show frames that load.
  const photoFrames = useMemo(
    () =>
      store.sessions
        .filter((s) => s.mediaType === 'photo')
        .flatMap((s) => Array.from(new Set([s.coverImage, ...(s.galleryImages || [])].filter(Boolean)))),
    [store.sessions]
  );
  const frameStatus = useImageStatus(photoFrames);
  const goodFrames = photoFrames.filter((src) => frameStatus(src) === true);
  // Wait until every frame has answered, so the hero starts with its final, distinct set
  // instead of repeating the first frame that happened to load.
  const framesSettled = photoFrames.every((src) => frameStatus(src) !== undefined);
  // Hero: featured stories' frames first, interleaved so neighbouring panels show different stories.
  const heroFrames = useMemo(() => {
    if (!framesSettled) return [];
    const stories = store.sessions
      .filter((s) => s.mediaType === 'photo')
      .sort((a, b) => Number(b.featured) - Number(a.featured))
      .map((s) => Array.from(new Set([s.coverImage, ...(s.galleryImages || [])])).filter((src) => frameStatus(src) === true))
      .filter((f) => f.length);
    // The panels change one at a time, so what is on screen is always three neighbours in this
    // list: pick each next frame from a story that isn't among the previous two whenever possible.
    const queues = stories.map((f) => [...f]);
    const out: { src: string; story: number }[] = [];
    while (out.length < 12 && queues.some((q) => q.length)) {
      const recent = new Set(out.slice(-2).map((o) => o.story));
      const order = queues
        .map((q, story) => ({ q, story }))
        .filter(({ q }) => q.length)
        .sort((a, b) => Number(recent.has(a.story)) - Number(recent.has(b.story)) || b.q.length - a.q.length);
      const pick = order[0];
      out.push({ src: pick.q.shift()!, story: pick.story });
    }
    return out.map((o) => o.src);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [store.sessions, framesSettled]);
  const spareFrames = goodFrames;
  // spread the picks across the pool so neighbouring rows don't show the same story
  const spread = (n: number, offset = 0) =>
    spareFrames.length ? Array.from({ length: n }, (_, i) => spareFrames[(offset + Math.floor((i * spareFrames.length) / n)) % spareFrames.length]) : [];
  const foodFilm = ready.find((s) => s.mediaType === 'video' && s.category === 'editorial')?.coverImage;
  // the cinematic band wants a wide frame; fall back to the last portrait one
  const bandImage = goodFrames.find((src) => (imageRatio(src) ?? 0) > 1.25) || goodFrames[goodFrames.length - 1];
  const serviceImages = spread(4, 1).map((src, i) => (i === 3 && foodFilm ? foodFilm : src));
  const contactImage = spareFrames[spareFrames.length - 2] || spareFrames[0] || goodFrames[0];

  const navigate = useCallback(
    (id: string) => {
      if (activeView !== 'home') {
        setActiveView('home');
        window.history.replaceState(null, '', '#top');
        window.setTimeout(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' }), 80);
        return;
      }
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [activeView]
  );

  const switchView = (view: 'home' | 'admin') => {
    setActiveView(view);
    window.history.replaceState(null, '', view === 'admin' ? '#admin' : '#top');
    window.scrollTo({ top: 0 });
  };

  const uploadPortrait = async (file: File) => {
    const dataUrl = await compressImageToDataUrl(file, 1400, 0.84);
    await store.saveStudioProfile({ ...store.profile, heroImageUrl: dataUrl });
  };

  const closeLightbox = useCallback(() => setSelectedSession(null), []);

  return (
    <div className="site">
      <SeoHelmet
        lang={lang}
        activeView={activeView}
        mediaFilter={filter === 'all' ? 'all' : 'photo'}
        profile={store.profile}
        selectedSession={selectedSession}
        sessions={visible}
      />
      <div className="grain" aria-hidden="true" />
      <Cursor />
      <motion.div className="progress-bar" style={{ scaleX: progress }} aria-hidden="true" />

      <AnimatePresence>
        {intro && (
          <motion.div
            className="fixed inset-0 z-[95] flex flex-col items-center justify-center bg-[var(--bg)]"
            exit={{ clipPath: 'inset(0 0 100% 0)' }}
            transition={{ duration: 0.9, ease: EASE }}
            onClick={() => setIntro(false)}
          >
            <motion.span
              className="font-display text-4xl sm:text-6xl"
              initial={{ opacity: 0, y: 14, filter: 'blur(6px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              transition={{ duration: 0.8, ease: EASE }}
            >
              {tr(lang, store.profile.nameAr, store.profile.nameEn)}
            </motion.span>
            <motion.span
              className="block h-px w-40 bg-[var(--accent)] mt-5 origin-center"
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.9, ease: EASE, delay: 0.15 }}
            />
          </motion.div>
        )}
      </AnimatePresence>

      <SiteHeader
        lang={lang}
        theme={theme}
        nameAr={store.profile.nameAr}
        nameEn={store.profile.nameEn}
        portrait={store.profile.heroImageUrl}
        solid={activeView === 'admin'}
        onToggleLang={() => setLang((l) => (l === 'ar' ? 'en' : 'ar'))}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onNavigate={navigate}
        onHome={() => {
          if (activeView !== 'home') switchView('home');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <main>
        {activeView === 'admin' ? (
          <div className="dark bg-[#050505] text-[#FAFAFA] pt-[76px] min-h-screen">
            <AdminDashboard
              lang={lang}
              user={store.user}
              authReady={store.authReady}
              isAdmin={store.isAdmin}
              sessions={store.sessions}
              hasFirestoreSessions={store.hasFirestoreSessions}
              profile={store.profile}
              inquiries={store.inquiries}
              adminEmails={store.adminEmails}
              balanceStats={store.balanceStats}
              syncing={store.syncing}
              onBackToSite={() => switchView('home')}
              onBulkImportInstagram={store.bulkImportInstagramInput}
              onClearAllSessions={store.clearAllSessions}
              onSaveSession={store.saveSession}
              onDeleteSession={store.deleteSession}
              onSaveProfile={store.saveStudioProfile}
              onUpdateInquiryStatus={store.updateInquiryStatus}
              onDeleteInquiry={store.deleteInquiry}
              onAddAdminEmail={store.addAdminEmail}
              onRemoveAdminEmail={store.removeAdminEmail}
            />
          </div>
        ) : (
          <>
            <Hero
              lang={lang}
              profile={store.profile}
              frames={heroFrames}
              photoCount={photos.length}
              filmCount={films.length}
              onExplore={() => navigate('work')}
              onFilms={() => navigate('films')}
            />

            <div className="marquee" aria-hidden="true">
              <VelocityMarquee rtl={lang === 'ar'}>
                <div className="flex gap-12 pe-12">
                  {[...(lang === 'ar' ? MARQUEE_AR : MARQUEE_EN), ...(lang === 'ar' ? MARQUEE_AR : MARQUEE_EN)].map((w, i) => (
                    <span key={i} className="marquee-item">
                      {w}
                    </span>
                  ))}
                </div>
              </VelocityMarquee>
            </div>

            <WorkGallery
              lang={lang}
              sessions={visible}
              filter={filter}
              onFilter={setFilter}
              onOpen={(s, frame) => {
                setStartFrame(frame ?? 0);
                setSelectedSession(s);
              }}
            />

            <StoryBand lang={lang} image={bandImage} />

            <FilmsRail
              lang={lang}
              films={films}
              instagramUrl={store.profile.instagramUrl}
              facebookUrl={store.profile.facebookUrl}
              onOpen={(s) => {
                setStartFrame(0);
                setSelectedSession(s);
              }}
            />

            <Services lang={lang} images={serviceImages} />
            <Process lang={lang} />

            <About
              lang={lang}
              profile={store.profile}
              photoCount={photos.length}
              filmCount={films.length}
              isAdmin={store.isAdmin}
              onUploadPortrait={uploadPortrait}
            />

            <Contact lang={lang} profile={store.profile} image={contactImage} onSubmitInquiry={store.submitBookingInquiry} />
          </>
        )}
      </main>

      {activeView === 'home' && (
        <Footer lang={lang} profile={store.profile} onAdmin={() => switchView('admin')} onNavigate={navigate} />
      )}

      <Lightbox lang={lang} session={selectedSession} startFrame={startFrame} onClose={closeLightbox} onBook={() => navigate('contact')} />
    </div>
  );
}

import { useEffect, useState, type FormEvent } from 'react';
import { useImageStatus } from '../site/shared';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronLeft,
  ChevronRight,
  AlertTriangle,
  Edit3,
  Film,
  Instagram,
  KeyRound,
  LogIn,
  LogOut,
  Mail,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  UserPlus,
  Users,
} from 'lucide-react';
import { motion } from 'motion/react';
import type { User } from 'firebase/auth';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  compressImageToBudget,
  compressImageToDataUrl,
  refreshAdminSession,
  sendAdminVerificationEmail,
  signInWithEmailPassword,
  signInWithGooglePopup,
  signOutAdmin,
} from '../lib/firebase';
import { parseSocialEmbedUrl } from '../lib/instagram';
import type {
  AdminUserRecord,
  AspectRatio,
  BookingInquiry,
  InquiryStatus,
  Language,
  MediaType,
  PortfolioSession,
  SessionCategory,
  StudioProfile,
} from '../types/portfolio';

interface AdminDashboardProps {
  lang: Language;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  sessions: PortfolioSession[];
  hasFirestoreSessions: boolean;
  profile: StudioProfile;
  inquiries: BookingInquiry[];
  adminEmails: AdminUserRecord[];
  balanceStats: {
    photos: number;
    videos: number;
    total: number;
    photoPct: number;
    videoPct: number;
  };
  syncing: boolean;
  onBackToSite: () => void;
  onBulkImportInstagram: (rawInput: string, category: SessionCategory) => Promise<number | undefined>;
  onClearAllSessions: () => Promise<void>;
  onSaveSession: (
    data: Omit<PortfolioSession, 'authorUid' | 'createdAt' | 'updatedAt'>,
    isNew: boolean
  ) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
  onSaveProfile: (profile: StudioProfile) => Promise<void>;
  onUpdateInquiryStatus: (id: string, status: InquiryStatus) => Promise<void>;
  onDeleteInquiry: (id: string) => Promise<void>;
  onAddAdminEmail: (email: string) => Promise<void>;
  onRemoveAdminEmail: (email: string) => Promise<void>;
}

type AdminTab = 'works' | 'profile' | 'inquiries' | 'admins';

function createEmptySession(mediaType: MediaType, orderIndex: number): PortfolioSession {
  return {
    id: `session-${mediaType}-${Date.now()}`,
    titleAr: '',
    titleEn: '',
    mediaType,
    category: mediaType === 'video' ? 'reels' : 'weddings',
    coverImage: '',
    galleryImages: [],
    videoUrl: '',
    duration: mediaType === 'video' ? '01:00' : '',
    locationAr: 'القاهرة · مصر',
    locationEn: 'Cairo · Egypt',
    sessionDate: new Date().toISOString().slice(0, 7),
    storyAr: '',
    storyEn: '',
    cameraSpecs: mediaType === 'video' ? 'Cinema Reel' : 'Photo Session',
    instagramPostUrl: 'https://www.instagram.com/hebaelbasyouni1/',
    aspectRatio: mediaType === 'video' ? 'portrait' : 'landscape',
    featured: false,
    orderIndex,
    authorUid: 'admin',
  };
}

/** Room for all images of one story inside its Firestore document (1 MiB minus the text fields). */
const SESSION_IMAGE_BUDGET = 960000;
const imagesSize = (s: Pick<PortfolioSession, 'coverImage' | 'galleryImages'>) =>
  s.coverImage.length + s.galleryImages.reduce((n, g) => n + g.length, 0);

export function AdminDashboard({
  lang,
  user,
  authReady,
  isAdmin,
  sessions,
  profile,
  inquiries,
  adminEmails,
  balanceStats,
  syncing,
  onBackToSite,
  onBulkImportInstagram,
  onClearAllSessions,
  onSaveSession,
  onDeleteSession,
  onSaveProfile,
  onUpdateInquiryStatus,
  onDeleteInquiry,
  onAddAdminEmail,
  onRemoveAdminEmail,
}: AdminDashboardProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>('works');
  const [filterType, setFilterType] = useState<'all' | MediaType | 'missing'>('all');
  const [processing, setProcessing] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [editingSession, setEditingSession] = useState<PortfolioSession | null>(null);
  const [isNewSession, setIsNewSession] = useState(false);
  const [showBulkImport, setShowBulkImport] = useState(false);
  const [bulkLinksText, setBulkLinksText] = useState('');
  const [bulkCategory, setBulkCategory] = useState<SessionCategory>('weddings');
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState('');
  const [authError, setAuthError] = useState<{
    code?: string;
    message: string;
    domain?: string;
  } | null>(null);
  const [authMethod, setAuthMethod] = useState<'google' | 'password'>('google');
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [verificationSent, setVerificationSent] = useState(false);

  const [profileForm, setProfileForm] = useState<StudioProfile>(profile);
  const [newAdminEmail, setNewAdminEmail] = useState('');

  useEffect(() => {
    setProfileForm(profile);
  }, [profile]);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(''), 3500);
  };

  const handleAuthException = (err: unknown) => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    const rawMessage = err instanceof Error ? err.message : '';
    const currentHost =
      typeof window !== 'undefined' ? window.location.hostname : '';

    if (
      code === 'auth/unauthorized-domain' ||
      rawMessage.includes('auth/unauthorized-domain')
    ) {
      setAuthError({
        code: 'auth/unauthorized-domain',
        domain: currentHost,
        message:
          lang === 'ar'
            ? `هذا الدومين (${currentHost}) غير مضاف بعد في قائمة الدومينات المصرح بها داخل Firebase Authentication.`
            : `This domain (${currentHost}) is not yet listed under Firebase Authentication → Authorized domains.`,
      });
      return;
    }

    if (
      code === 'auth/operation-not-allowed' ||
      rawMessage.includes('auth/operation-not-allowed')
    ) {
      setAuthError({
        code: 'auth/operation-not-allowed',
        message:
          lang === 'ar'
            ? 'تسجيل الدخول بالبريد وكلمة المرور غير مفعّل بعد في مشروع Firebase.'
            : 'Email/Password sign-in provider is not yet enabled in Firebase Authentication.',
      });
      return;
    }

    if (
      code === 'auth/invalid-credential' ||
      code === 'auth/wrong-password' ||
      code === 'auth/user-not-found' ||
      code === 'auth/invalid-email'
    ) {
      setAuthError({
        code,
        message:
          lang === 'ar'
            ? 'البريد الإلكتروني أو كلمة المرور غير صحيحة، أو لم يتم إنشاء الحساب بعد في Firebase Authentication.'
            : 'Invalid email or password, or account not yet created in Firebase Authentication.',
      });
      return;
    }

    if (code === 'auth/too-many-requests') {
      setAuthError({
        code,
        message:
          lang === 'ar'
            ? 'محاولات دخول متكررة. يرجى الانتظار قليلاً ثم المحاولة مجدداً.'
            : 'Too many failed attempts. Please wait a moment and try again.',
      });
      return;
    }

    if (
      code === 'auth/popup-blocked' ||
      rawMessage.includes('auth/popup-blocked')
    ) {
      setAuthError({
        code: 'auth/popup-blocked',
        message:
          lang === 'ar'
            ? 'المتصفح منع نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة (Pop-ups) في إعدادات Safari أو المتصفح ثم المحاولة مرة أخرى.'
            : 'Your browser blocked the Google sign-in popup. Please allow pop-ups in browser settings and try again.',
      });
      return;
    }

    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      setAuthError({
        code,
        message:
          lang === 'ar'
            ? 'تم إغلاق نافذة تسجيل الدخول قبل إتمام العملية. اضغطي على الزر للمحاولة مجدداً.'
            : 'Sign-in window was closed before completing. Click the button to try again.',
      });
      return;
    }

    setAuthError({
      code,
      message:
        rawMessage ||
        (lang === 'ar'
          ? 'تعذر تسجيل الدخول.'
          : 'Sign-In failed.'),
    });
  };

  const handleLogin = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await signInWithGooglePopup();
    } catch (err) {
      handleAuthException(err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleEmailPasswordLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (!loginEmail.trim() || !loginPassword) return;
    setAuthLoading(true);
    try {
      await signInWithEmailPassword(loginEmail, loginPassword);
    } catch (err) {
      handleAuthException(err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleResendVerification = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await sendAdminVerificationEmail();
      setVerificationSent(true);
    } catch (err) {
      handleAuthException(err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRefreshVerification = async () => {
    setAuthError(null);
    setAuthLoading(true);
    try {
      await refreshAdminSession();
    } catch (err) {
      handleAuthException(err);
    } finally {
      setAuthLoading(false);
    }
  };

  const detectedBulkItems = bulkLinksText
    .split(/\s+/)
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => parseSocialEmbedUrl(l))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const detectedPhotos = detectedBulkItems.filter(
    (i) => i.platform !== 'facebook-video' && !i.canonicalUrl.includes('/reel/')
  ).length;
  const detectedReels = detectedBulkItems.length - detectedPhotos;

  const handleBulkImportSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (detectedBulkItems.length === 0) {
      showToast(
        lang === 'ar'
          ? 'يرجى لصق رابط بوست أو فيديو صحيح من فيسبوك أو إنستجرام.'
          : 'Please paste valid Facebook or Instagram post/video URLs.'
      );
      return;
    }

    const imported = await onBulkImportInstagram(bulkLinksText, bulkCategory);
    if (imported && imported > 0) {
      setBulkLinksText('');
      setShowBulkImport(false);
      showToast(
        lang === 'ar'
          ? `تمت إضافة ${imported} منشور للمعرض بنجاح!`
          : `Added ${imported} works to gallery!`
      );
    }
  };

  const handleCoverUpload = async (file: File) => {
    if (!editingSession) return;
    try {
      const room = SESSION_IMAGE_BUDGET - imagesSize({ ...editingSession, coverImage: '' });
      const dataUrl = await compressImageToBudget(file, room);
      if (!dataUrl) {
        showToast(
          lang === 'ar'
            ? 'مفيش مساحة كفاية للغلاف. شيلي صورة من الألبوم الأول.'
            : 'Not enough room for the cover. Remove a gallery photo first.'
        );
        return;
      }
      setEditingSession({ ...editingSession, coverImage: dataUrl });
      showToast(lang === 'ar' ? 'صورة الغلاف جاهزة، دوسي حفظ' : 'Cover ready, press Save');
    } catch {
      showToast(lang === 'ar' ? 'حدث خطأ أثناء معالجة الصورة' : 'Image processing failed');
    }
  };

  const handleGalleryUpload = async (files: FileList | null) => {
    if (!editingSession || !files) return;
    // photos that never made it to the server only take a slot: drop them first
    const kept = editingSession.galleryImages.filter((g) => editorStatus(g) !== false);
    const base = { ...editingSession, galleryImages: kept };
    const incomingFiles = Array.from(files).slice(0, 10 - kept.length);
    if (!incomingFiles.length) {
      showToast(lang === 'ar' ? 'الألبوم فيه 10 صور، ده الحد الأقصى' : 'The album already has 10 photos');
      return;
    }
    // share the space that is left equally between the new photos
    let room = SESSION_IMAGE_BUDGET - imagesSize(base);
    const compressed: string[] = [];
    let skipped = 0;
    setProcessing(true);
    try {
      for (let i = 0; i < incomingFiles.length; i++) {
        const share = Math.floor(room / (incomingFiles.length - i));
        const url = share > 40000 ? await compressImageToBudget(incomingFiles[i], share) : null;
        if (url) {
          compressed.push(url);
          room -= url.length;
        } else skipped++;
      }
    } catch {
      showToast(lang === 'ar' ? 'حدث خطأ أثناء معالجة الصورة' : 'Image processing failed');
    } finally {
      setProcessing(false);
    }
    // a story whose cover is missing gets the first new photo as its cover
    const coverMissing = !base.coverImage || editorStatus(base.coverImage) === false;
    const nextGallery = [...kept, ...compressed].slice(0, 10);
    setEditingSession({
      ...base,
      coverImage: coverMissing && compressed[0] ? compressed[0] : base.coverImage,
      galleryImages: coverMissing && compressed[0] ? nextGallery.filter((g) => g !== compressed[0]) : nextGallery,
    });
    showToast(
      lang === 'ar'
        ? `اتضافت ${compressed.length} صورة${skipped ? `، و${skipped} ماتضافتش عشان المساحة خلصت (اعملي جلسة تانية للباقي)` : ''}. دوسي حفظ.`
        : `Added ${compressed.length} photos${skipped ? `; ${skipped} skipped, the story is full (start another story)` : ''}. Press Save.`
    );
  };

  const handleHeroUpload = async (file: File) => {
    try {
      const dataUrl = await compressImageToDataUrl(file, 1400, 0.84);
      const updated = { ...profileForm, heroImageUrl: dataUrl };
      setProfileForm(updated);
      await onSaveProfile(updated);
      showToast(
        lang === 'ar'
          ? 'تم تحديث الصورة الرئيسية وحفظها في قاعدة البيانات'
          : 'Main Hero photo updated & saved!'
      );
    } catch {
      showToast(lang === 'ar' ? 'تعذر حفظ الصورة الرئيسية' : 'Could not update hero image');
    }
  };

  const handleSaveSessionSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingSession) return;
    if (imagesSize(editingSession) > SESSION_IMAGE_BUDGET) {
      showToast(
        lang === 'ar'
          ? 'الصور أكبر من المساحة المسموحة للجلسة. شيلي صورة أو اتنين وجربي تاني.'
          : 'The photos are larger than one story can hold. Remove one or two and try again.'
      );
      return;
    }
    const validSocial = parseSocialEmbedUrl(
      editingSession.instagramPostUrl || editingSession.videoUrl
    );
    if (!editingSession.coverImage && !validSocial) {
      showToast(
        lang === 'ar'
          ? 'ارفعي صورة غلاف أو أدخلي رابط منشور/فيديو من فيسبوك أو إنستجرام'
          : 'Upload a cover image or enter a valid Facebook/Instagram post or video URL'
      );
      return;
    }

    setSaving(true);
    try {
      await onSaveSession(
        {
          id: editingSession.id,
          titleAr: editingSession.titleAr.trim() || editingSession.titleEn.trim() || 'جلسة تصوير',
          titleEn: editingSession.titleEn.trim() || editingSession.titleAr.trim() || 'Session',
          mediaType: editingSession.mediaType,
          category: editingSession.category,
          coverImage: editorStatus(editingSession.coverImage) === false ? '' : editingSession.coverImage,
          galleryImages: editingSession.galleryImages.filter((g) => editorStatus(g) !== false),
          videoUrl: editingSession.videoUrl.trim(),
          duration: editingSession.duration.trim(),
          locationAr: editingSession.locationAr.trim() || 'القاهرة',
          locationEn: editingSession.locationEn.trim() || 'Cairo',
          sessionDate: editingSession.sessionDate.trim() || '2026-11',
          storyAr: editingSession.storyAr.trim() || editingSession.titleAr.trim() || 'عمل من إنستجرام',
          storyEn: editingSession.storyEn.trim() || editingSession.titleEn.trim() || 'Instagram Work',
          cameraSpecs: editingSession.cameraSpecs.trim(),
          instagramPostUrl: editingSession.instagramPostUrl.trim(),
          aspectRatio: editingSession.aspectRatio,
          featured: editingSession.featured,
          orderIndex: Number(editingSession.orderIndex) || 1,
        },
        isNewSession
      );
      setEditingSession(null);
      showToast(lang === 'ar' ? 'تم حفظ العمل بنجاح' : 'Session saved successfully');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveProfile(profileForm);
      showToast(
        lang === 'ar'
          ? 'تم حفظ بيانات الاستوديو والروابط بنجاح'
          : 'Studio profile & links saved!'
      );
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Save error');
    } finally {
      setSaving(false);
    }
  };

  const handleAddAdmin = async (e: FormEvent) => {
    e.preventDefault();
    if (!newAdminEmail.trim()) return;
    try {
      await onAddAdminEmail(newAdminEmail);
      setNewAdminEmail('');
      showToast(lang === 'ar' ? 'تمت إضافة بريد الأدمن بنجاح' : 'Co-admin added');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to add admin');
    }
  };

  const coverStatus = useImageStatus(sessions.map((s) => s.coverImage).filter(Boolean));
  const editorStatus = useImageStatus(editingSession ? [editingSession.coverImage, ...editingSession.galleryImages].filter(Boolean) : []);
  const isMissing = (s: PortfolioSession) => s.mediaType === 'photo' && (!s.coverImage || coverStatus(s.coverImage) === false);
  const missingCount = sessions.filter(isMissing).length;
  const visibleSessions = sessions.filter((s) =>
    filterType === 'all' ? true : filterType === 'missing' ? isMissing(s) : s.mediaType === filterType
  );

  // Auth Gate UI
  if (!authReady || !user || !isAdmin) {
    return (
      <section className="min-h-[82vh] bg-[#050505] py-16 px-5 sm:px-8 flex items-center justify-center">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          className="w-full max-w-lg bg-[#0A0A0C] border border-zinc-800 rounded-2xl p-8 space-y-6"
        >
          <div className="flex items-center justify-between">
            <ShieldCheck className="w-8 h-8 text-[#E5B84B]" />
            <button
              type="button"
              onClick={onBackToSite}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-100 cursor-pointer"
            >
              <span>{lang === 'ar' ? 'العودة للموقع' : 'Back to Portfolio'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div>
            <h1 className="font-display text-3xl font-semibold text-[#FAFAFA]">
              {lang === 'ar' ? 'لوحة تحكم الاستوديو — هبة البسيوني' : 'Studio Admin Panel'}
            </h1>
            <p className="text-sm text-zinc-400 mt-2 leading-relaxed">
              {lang === 'ar'
                ? 'سجّلي الدخول بحساب جوجل لإضافة بوستات وريلز فيسبوك وإنستجرام الحقيقية، رفع الصورة الرئيسية والسيشنات، وتعديل رقم الهاتف وروابط السوشيال.'
                : 'Sign in with Google to import real Facebook & Instagram posts & reels, upload sessions, swap the hero photo, and update contacts.'}
            </p>
          </div>

          {user && !user.emailVerified ? (
            <div className="p-4 rounded-xl bg-zinc-900 border border-amber-500/30 space-y-3">
              <p className="text-xs text-amber-300 font-medium leading-relaxed">
                {lang === 'ar'
                  ? `البريد (${user.email}) غير مفعّل بعد في Firebase. يرجى تفعيله لحماية قاعدة البيانات.`
                  : `Your email (${user.email}) is not yet verified in Firebase.`}
              </p>
              {verificationSent && (
                <p className="text-xs text-emerald-400">
                  {lang === 'ar'
                    ? 'تم إرسال رابط التفعيل إلى بريدك الإلكتروني. افتحيه ثم اضغطي "تم التفعيل".'
                    : 'Verification link sent to your inbox. Open it then click Verify Status.'}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleResendVerification}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-lg hover:bg-[#f0c762] cursor-pointer"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>
                    {lang === 'ar' ? 'إرسال رابط التفعيل' : 'Send Verification Email'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleRefreshVerification}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-800 text-zinc-100 rounded-lg hover:bg-zinc-700 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'تم التفعيل — دخول' : 'I Verified — Refresh'}</span>
                </button>
                <button
                  type="button"
                  onClick={signOutAdmin}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-zinc-950 border border-zinc-800 text-zinc-300 rounded-lg hover:text-rose-400 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
                </button>
              </div>
            </div>
          ) : user && !isAdmin ? (
            <div className="p-4 rounded-xl bg-zinc-900 border border-amber-500/30 space-y-3">
              <p className="text-xs text-amber-300 font-medium">
                {lang === 'ar'
                  ? `الحساب المسجل حالياً (${user.email}) غير مضاف في قائمة الأدمن بعد.`
                  : `Signed-in account (${user.email}) is not yet in the Admin allowlist.`}
              </p>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {lang === 'ar'
                  ? `يمكن لمدير المشروع (${BOOTSTRAPPED_ADMIN_EMAIL}) تسجيل الدخول وإضافة بريدك من تبويب "صلاحيات الأدمن".`
                  : `Ask the owner (${BOOTSTRAPPED_ADMIN_EMAIL}) to add your email under Admin Access.`}
              </p>
              <button
                type="button"
                onClick={signOutAdmin}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-zinc-800 text-zinc-200 rounded-lg hover:bg-zinc-700 cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>{lang === 'ar' ? 'تسجيل الخروج' : 'Sign Out'}</span>
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-zinc-900 border border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('google');
                    setAuthError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    authMethod === 'google'
                      ? 'bg-[#E5B84B] text-[#050505]'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {lang === 'ar' ? 'حساب Google' : 'Google Account'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMethod('password');
                    setAuthError(null);
                  }}
                  className={`py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    authMethod === 'password'
                      ? 'bg-[#E5B84B] text-[#050505]'
                      : 'text-zinc-400 hover:text-zinc-100'
                  }`}
                >
                  {lang === 'ar' ? 'البريد وكلمة المرور' : 'Email & Password'}
                </button>
              </div>

              {authMethod === 'google' ? (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={handleLogin}
                  className="w-full inline-flex items-center justify-center gap-3 px-6 py-3.5 text-sm font-semibold bg-[#E5B84B] text-[#050505] rounded-xl hover:bg-[#f0c762] transition-colors cursor-pointer disabled:opacity-60"
                >
                  <LogIn className="w-4 h-4" />
                  <span>
                    {lang === 'ar' ? 'تسجيل الدخول عبر Google' : 'Sign In with Google'}
                  </span>
                </button>
              ) : (
                <form onSubmit={handleEmailPasswordLogin} className="space-y-3">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'البريد الإلكتروني للأدمن' : 'Admin Email'}
                    </label>
                    <input
                      type="email"
                      required
                      dir="ltr"
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="name@example.com"
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-[#E5B84B]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'كلمة المرور' : 'Password'}
                    </label>
                    <input
                      type="password"
                      required
                      dir="ltr"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••"
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100 focus:outline-none focus:border-[#E5B84B]"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full inline-flex items-center justify-center gap-2.5 px-6 py-3.5 text-sm font-semibold bg-[#E5B84B] text-[#050505] rounded-xl hover:bg-[#f0c762] transition-colors cursor-pointer disabled:opacity-60"
                  >
                    <KeyRound className="w-4 h-4" />
                    <span>
                      {authLoading
                        ? lang === 'ar'
                          ? 'جاري تسجيل الدخول...'
                          : 'Signing in...'
                        : lang === 'ar'
                          ? 'دخول إلى لوحة الأدمن'
                          : 'Sign In to Admin'}
                    </span>
                  </button>
                </form>
              )}
            </div>
          )}

          {authError && (
            <div className="p-4 rounded-xl bg-zinc-900 border border-rose-500/40 space-y-2.5 text-xs">
              <p className="text-rose-300 font-medium leading-relaxed">
                {authError.message}
              </p>
              {authError.code === 'auth/unauthorized-domain' && (
                <div className="space-y-1.5 text-zinc-400 leading-relaxed pt-1 border-t border-zinc-800">
                  <p>
                    {lang === 'ar'
                      ? 'لحل المشكلة على دومين النشر:'
                      : 'To authorize this deployment domain:'}
                  </p>
                  <p>
                    {lang === 'ar'
                      ? '١) افتح Firebase Console ← Authentication ← Settings ← Authorized domains'
                      : '1) Open Firebase Console → Authentication → Settings → Authorized domains'}
                  </p>
                  <p>
                    {lang === 'ar'
                      ? '٢) اضغط Add domain وأضف الدومين التالي:'
                      : '2) Click Add domain and add:'}
                  </p>
                  {authError.domain && (
                    <code
                      dir="ltr"
                      className="block px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 font-mono-tech text-[#E5B84B] select-all"
                    >
                      {authError.domain}
                    </code>
                  )}
                </div>
              )}
              {authError.code === 'auth/operation-not-allowed' && (
                <div className="space-y-1.5 text-zinc-400 leading-relaxed pt-1 border-t border-zinc-800">
                  <p>
                    {lang === 'ar'
                      ? 'لتفعيل الدخول بالبريد وكلمة المرور:'
                      : 'To enable Email & Password login:'}
                  </p>
                  <p>
                    {lang === 'ar'
                      ? '١) افتح Firebase Console ← Authentication ← Sign-in method'
                      : '1) Open Firebase Console → Authentication → Sign-in method'}
                  </p>
                  <p>
                    {lang === 'ar'
                      ? '٢) فعّل Email/Password ثم أنشئ المستخدم من تبويب Users'
                      : '2) Enable Email/Password and add your user in the Users tab'}
                  </p>
                </div>
              )}
            </div>
          )}
        </motion.div>
      </section>
    );
  }

  return (
    <section className="min-h-screen bg-[#050505] py-10 px-5 sm:px-8">
      <div className="max-w-7xl mx-auto space-y-8">
        {toast && (
          <div className="fixed bottom-6 end-6 z-50 px-5 py-3 rounded-xl bg-[#E5B84B] text-[#050505] text-xs font-semibold shadow-xl flex items-center gap-2">
            <Check className="w-4 h-4" />
            <span>{toast}</span>
          </div>
        )}

        {/* Admin Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-zinc-800">
          <div>
            <p className="font-mono-tech text-xs text-[#E5B84B]">
              {user.email} · Verified Studio Admin
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold text-[#FAFAFA] mt-1">
              {lang === 'ar' ? 'إدارة بورتفوليو هبة البسيوني' : 'Heba El-Basyouni Studio CMS'}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={onBackToSite}
              className="px-4 py-2 text-xs font-medium border border-zinc-700 text-zinc-200 rounded-lg hover:border-[#E5B84B] transition-colors cursor-pointer"
            >
              {lang === 'ar' ? 'معاينة الموقع' : 'View Live Site'}
            </button>
            <button
              type="button"
              onClick={signOutAdmin}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-zinc-900 border border-zinc-800 text-zinc-300 rounded-lg hover:text-rose-400 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{lang === 'ar' ? 'خروج' : 'Sign Out'}</span>
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-2 border-b border-zinc-800 pb-4">
          {(
            [
              {
                id: 'works',
                label:
                  lang === 'ar'
                    ? `السيشنات والفيديوهات (${balanceStats.total})`
                    : `Sessions & Reels (${balanceStats.total})`,
              },
              {
                id: 'profile',
                label:
                  lang === 'ar'
                    ? 'الصورة الرئيسية وبيانات التواصل'
                    : 'Hero Photo & Contact Links',
              },
              {
                id: 'inquiries',
                label:
                  lang === 'ar'
                    ? `طلبات الحجز (${inquiries.length})`
                    : `Inquiries (${inquiries.length})`,
              },
              {
                id: 'admins',
                label: lang === 'ar' ? 'صلاحيات الأدمن' : 'Admin Access',
              },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs font-semibold rounded-xl transition-colors cursor-pointer ${
                activeTab === tab.id
                  ? 'bg-[#E5B84B] text-[#050505]'
                  : 'bg-zinc-900 text-zinc-400 hover:text-zinc-100 border border-zinc-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: SESSIONS & VIDEO REELS */}
        {activeTab === 'works' && (
          <div className="space-y-6">
            {/* Optional Social Links Quick Import */}
            <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Instagram className="w-5 h-5 text-[#E5B84B]" />
                  <div>
                    <h2 className="text-sm font-semibold text-[#FAFAFA]">
                      {lang === 'ar'
                        ? 'إضافة روابط بوستات أو فيديوهات من فيسبوك / إنستجرام'
                        : 'Quick Add Facebook or Instagram Post / Video Links'}
                    </h2>
                    <p className="text-xs text-zinc-400">
                      {lang === 'ar'
                        ? 'الصقي روابط البوستات أو الريلز المباشرة (رابط في كل سطر) لإضافتها دفعة واحدة.'
                        : 'Paste direct Facebook or Instagram post/reel URLs (one per line).'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowBulkImport((v) => !v)}
                  className="px-3.5 py-1.5 text-xs font-medium bg-zinc-800 text-zinc-200 rounded-lg hover:text-[#E5B84B] cursor-pointer"
                >
                  {showBulkImport
                    ? lang === 'ar'
                      ? 'إغلاق'
                      : 'Close'
                    : lang === 'ar'
                      ? 'لصق روابط سوشيال'
                      : 'Paste Social Links'}
                </button>
              </div>

              {showBulkImport && (
                <form onSubmit={handleBulkImportSubmit} className="space-y-3">
                  <textarea
                    rows={4}
                    dir="ltr"
                    value={bulkLinksText}
                    onChange={(e) => setBulkLinksText(e.target.value)}
                    placeholder={`https://www.facebook.com/heba.elbasyuni/posts/...\nhttps://www.facebook.com/reel/...\nhttps://www.instagram.com/p/...`}
                    className="w-full px-4 py-3 text-xs font-mono-tech bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-200 focus:outline-none focus:border-[#E5B84B]"
                  />
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="text-xs text-zinc-400">
                        {lang === 'ar' ? 'التصنيف الافتراضي:' : 'Default category:'}
                      </span>
                      <select
                        value={bulkCategory}
                        onChange={(e) => setBulkCategory(e.target.value as SessionCategory)}
                        className="px-3 py-1.5 text-xs bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-200"
                      >
                        <option value="weddings">{lang === 'ar' ? 'أفراح وخطوبة' : 'Weddings'}</option>
                        <option value="bridal">{lang === 'ar' ? 'بورتريه عرايس' : 'Bridal'}</option>
                        <option value="editorial">{lang === 'ar' ? 'أزياء وإيديتوريال' : 'Editorial'}</option>
                        <option value="family">{lang === 'ar' ? 'عائلي وأمومة' : 'Family'}</option>
                      </select>

                      {detectedBulkItems.length > 0 && (
                        <span className="font-mono-tech text-xs text-[#E5B84B]">
                          {lang === 'ar'
                            ? `تم التعرف على: ${detectedPhotos} صور · ${detectedReels} فيديو`
                            : `Detected: ${detectedPhotos} Photos · ${detectedReels} Videos`}
                        </span>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={syncing}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-xl hover:bg-[#f0c762] cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                      <span>
                        {syncing
                          ? lang === 'ar'
                            ? 'جاري الحفظ...'
                            : 'Saving...'
                          : lang === 'ar'
                            ? 'إضافة للمعرض'
                            : 'Add to Gallery'}
                      </span>
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Balance Summary + Add Buttons */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center bg-zinc-900/60 border border-zinc-800 rounded-2xl p-5">
              <div className="lg:col-span-5 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-zinc-200 font-medium">
                    {lang === 'ar' ? 'توازن الصور والفيديو' : 'Photo & Video Balance'}
                  </span>
                  <span className="font-mono-tech text-[#E5B84B]">
                    {balanceStats.photos} Photos ({balanceStats.photoPct}%) · {balanceStats.videos} Videos ({balanceStats.videoPct}%)
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-zinc-800 overflow-hidden">
                  <div
                    className="h-full bg-[#E5B84B] transition-all duration-300"
                    style={{ width: `${balanceStats.photoPct}%` }}
                  />
                </div>
              </div>

              <div className="lg:col-span-7 flex flex-wrap lg:justify-end gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setIsNewSession(true);
                    setEditingSession(createEmptySession('photo', sessions.length + 1));
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-xl hover:bg-[#f0c762] cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'رفع سيشن صور' : 'Add Photo Session'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsNewSession(true);
                    setEditingSession(createEmptySession('video', sessions.length + 1));
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold bg-zinc-100 text-[#050505] rounded-xl hover:bg-white cursor-pointer"
                >
                  <Film className="w-4 h-4" />
                  <span>{lang === 'ar' ? 'إضافة فيديو / ريل' : 'Add Video Reel'}</span>
                </button>

                {sessions.length > 0 && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!confirmClear) {
                        setConfirmClear(true);
                        window.setTimeout(() => setConfirmClear(false), 4000);
                        return;
                      }
                      setConfirmClear(false);
                      await onClearAllSessions();
                      showToast(lang === 'ar' ? 'تم مسح جميع الأعمال' : 'All sessions cleared');
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium border border-rose-500/40 rounded-xl cursor-pointer ${
                      confirmClear ? 'bg-rose-600 text-white' : 'bg-zinc-950 text-rose-400 hover:bg-rose-950/40'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>
                      {confirmClear
                        ? lang === 'ar'
                          ? 'هيتمسح كل المعرض! دوسي تاني للتأكيد'
                          : 'This wipes the whole portfolio! Click again'
                        : lang === 'ar'
                          ? 'مسح الكل'
                          : 'Clear All'}
                    </span>
                  </button>
                )}
              </div>
            </div>

            {/* Session Editor Form */}
            {editingSession && (
              <form
                onSubmit={handleSaveSessionSubmit}
                className="bg-[#0C0C0F] border border-[#E5B84B]/50 rounded-2xl p-6 space-y-5"
              >
                <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
                  <h3 className="text-lg font-semibold text-[#FAFAFA]">
                    {isNewSession
                      ? lang === 'ar'
                        ? 'إضافة عمل جديد للمعرض'
                        : 'Add New Portfolio Work'
                      : lang === 'ar'
                        ? 'تعديل العمل'
                        : 'Edit Portfolio Work'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setEditingSession(null)}
                    className="text-xs text-zinc-400 hover:text-zinc-100 cursor-pointer"
                  >
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'النوع' : 'Media Type'}
                    </label>
                    <select
                      value={editingSession.mediaType}
                      onChange={(e) =>
                        setEditingSession({
                          ...editingSession,
                          mediaType: e.target.value as MediaType,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    >
                      <option value="photo">{lang === 'ar' ? 'سيشن صور (Photo)' : 'Photo Session'}</option>
                      <option value="video">{lang === 'ar' ? 'فيديو / ريل (Video)' : 'Video Reel'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'التصنيف' : 'Category'}
                    </label>
                    <select
                      value={editingSession.category}
                      onChange={(e) =>
                        setEditingSession({
                          ...editingSession,
                          category: e.target.value as SessionCategory,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    >
                      <option value="weddings">{lang === 'ar' ? 'أفراح وخطوبة' : 'Weddings'}</option>
                      <option value="bridal">{lang === 'ar' ? 'بورتريه عرايس' : 'Bridal'}</option>
                      <option value="editorial">{lang === 'ar' ? 'أزياء وإيديتوريال' : 'Editorial'}</option>
                      <option value="family">{lang === 'ar' ? 'عائلي وأمومة' : 'Family'}</option>
                      <option value="reels">{lang === 'ar' ? 'ريلز سينمائية' : 'Cinema Reels'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'نسبة العرض' : 'Aspect Ratio'}
                    </label>
                    <select
                      value={editingSession.aspectRatio}
                      onChange={(e) =>
                        setEditingSession({
                          ...editingSession,
                          aspectRatio: e.target.value as AspectRatio,
                        })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    >
                      <option value="portrait">{lang === 'ar' ? 'طولي (Portrait)' : 'Portrait'}</option>
                      <option value="landscape">{lang === 'ar' ? 'عرضي (Landscape)' : 'Landscape'}</option>
                      <option value="wide">{lang === 'ar' ? 'عريض مميز (Wide 2-col)' : 'Wide Feature'}</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'عنوان العمل (عربي) *' : 'Title (Arabic) *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={140}
                      value={editingSession.titleAr}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, titleAr: e.target.value })
                      }
                      placeholder="مثال: سيشن زفاف نور وكريم"
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'عنوان العمل (إنجليزي)' : 'Title (English)'}
                    </label>
                    <input
                      type="text"
                      maxLength={140}
                      value={editingSession.titleEn}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, titleEn: e.target.value })
                      }
                      placeholder="e.g. Nour & Karim Wedding"
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    />
                  </div>
                </div>

                {/* Cover Upload or Optional when Instagram Post URL is provided */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center p-4 rounded-xl bg-zinc-900/80 border border-zinc-800">
                  <div className="lg:col-span-3">
                    {editingSession.coverImage && editorStatus(editingSession.coverImage) === false ? (
                      <div className="w-full h-32 rounded-lg border border-dashed border-amber-500/60 flex flex-col items-center justify-center gap-1 text-xs text-amber-300 text-center p-2">
                        <AlertTriangle className="w-5 h-5" />
                        {lang === 'ar' ? 'الصورة دي مش موجودة، ارفعي غلاف جديد' : 'This image is missing, upload a new cover'}
                      </div>
                    ) : editingSession.coverImage ? (
                      <img
                        src={editingSession.coverImage}
                        alt="Cover preview"
                        className="w-full h-32 object-cover rounded-lg border border-zinc-700"
                      />
                    ) : (
                      <div className="w-full h-32 rounded-lg border border-dashed border-zinc-700 flex items-center justify-center text-xs text-zinc-500 text-center p-2">
                        {lang === 'ar'
                          ? 'سيتم العرض عبر إنستجرام أو ارفعي غلافاً'
                          : 'Instagram embed or upload cover'}
                      </div>
                    )}
                  </div>
                  <div className="lg:col-span-9 space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-lg cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'رفع صورة غلاف من الجهاز' : 'Upload Cover Image'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="sr-only"
                          onChange={(e) => {
                            const f = e.target.files?.[0];
                            if (f) void handleCoverUpload(f);
                          }}
                        />
                      </label>
                      {editingSession.coverImage && (
                        <button
                          type="button"
                          onClick={() => setEditingSession({ ...editingSession, coverImage: '' })}
                          className="text-xs text-rose-400 hover:underline cursor-pointer"
                        >
                          {lang === 'ar' ? 'إزالة الغلاف' : 'Remove cover'}
                        </button>
                      )}
                    </div>
                    <input
                      type="text"
                      value={editingSession.coverImage.startsWith('data:') ? '' : editingSession.coverImage}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, coverImage: e.target.value })
                      }
                      placeholder={
                        editingSession.coverImage.startsWith('data:')
                          ? lang === 'ar'
                            ? 'صورة مرفوعة من الجهاز ✓ (أو اكتبي رابط صورة بدلها)'
                            : 'Uploaded from device ✓ (or type an image URL instead)'
                          : lang === 'ar'
                            ? 'أو رابط صورة مباشر (اختياري مع رابط إنستجرام)'
                            : 'Optional direct image URL'
                      }
                      dir="ltr"
                      className="w-full px-3 py-2 text-xs font-mono-tech bg-zinc-950 border border-zinc-800 rounded-lg text-zinc-300"
                    />
                  </div>
                </div>

                {editingSession.mediaType === 'video' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-2">
                      <label className="block text-xs text-zinc-400 mb-1.5">
                        {lang === 'ar'
                          ? 'رابط الفيديو (Instagram Reel / YouTube / Vimeo / MP4)'
                          : 'Video URL (Instagram Reel / YouTube / Vimeo / MP4)'}
                      </label>
                      <input
                        type="text"
                        maxLength={1000}
                        dir="ltr"
                        value={editingSession.videoUrl}
                        onChange={(e) =>
                          setEditingSession({ ...editingSession, videoUrl: e.target.value })
                        }
                        placeholder="https://www.instagram.com/reel/..."
                        className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-zinc-400 mb-1.5">
                        {lang === 'ar' ? 'المدة' : 'Duration'}
                      </label>
                      <input
                        type="text"
                        maxLength={24}
                        dir="ltr"
                        value={editingSession.duration}
                        onChange={(e) =>
                          setEditingSession({ ...editingSession, duration: e.target.value })
                        }
                        placeholder="01:15"
                        className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                      />
                    </div>
                  </div>
                ) : (
                  <div className="p-4 rounded-xl bg-zinc-900/70 border border-zinc-800 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="space-y-1.5 min-w-[220px] flex-1">
                        <span className="text-xs font-medium text-zinc-300">
                          {lang === 'ar'
                            ? `صور الألبوم (${editingSession.galleryImages.length}/10)`
                            : `Gallery Frames (${editingSession.galleryImages.length}/10)`}
                          {processing && (
                            <span className="ms-2 text-[#E5B84B]">{lang === 'ar' ? 'بيتم ضغط الصور…' : 'Compressing…'}</span>
                          )}
                        </span>
                        {(() => {
                          const pct = Math.min(100, Math.round((imagesSize(editingSession) / SESSION_IMAGE_BUDGET) * 100));
                          return (
                            <div className="flex items-center gap-2 text-[11px] text-zinc-400">
                              <div className="h-1.5 flex-1 max-w-[200px] rounded-full bg-zinc-800 overflow-hidden">
                                <div
                                  className={`h-full ${pct > 90 ? 'bg-rose-500' : pct > 70 ? 'bg-amber-400' : 'bg-[#E5B84B]'}`}
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                              <span>{lang === 'ar' ? `المساحة المستخدمة ${pct}%` : `${pct}% of story space used`}</span>
                            </div>
                          );
                        })()}
                      </div>
                      <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-lg hover:bg-[#f0c762] cursor-pointer">
                        <Upload className="w-3.5 h-3.5" />
                        <span>{lang === 'ar' ? 'إضافة صور للألبوم (تقدري تختاري كذا صورة)' : 'Add photos (select several)'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          multiple
                          className="sr-only"
                          onChange={(e) => void handleGalleryUpload(e.target.files)}
                        />
                      </label>
                    </div>
                    <p className="text-[11px] text-zinc-500 leading-relaxed">
                      {lang === 'ar'
                        ? 'لحد 10 صور في الجلسة. الموقع بيصغّر الصور لوحده عشان تدخل في مساحة الجلسة. النجمة بتخلي الصورة غلاف، والأسهم بتغيّر الترتيب. ماتنسيش تدوسي حفظ.'
                        : 'Up to 10 photos per story. They are resized automatically to fit. The star makes a photo the cover, arrows reorder. Remember to Save.'}
                    </p>
                    {editingSession.galleryImages.length > 0 && (
                      <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                        {editingSession.galleryImages.map((img, i) => {
                          const list = editingSession.galleryImages;
                          const missing = editorStatus(img) === false;
                          const move = (to: number) => {
                            const next = [...list];
                            const [it] = next.splice(i, 1);
                            next.splice(to, 0, it);
                            setEditingSession({ ...editingSession, galleryImages: next });
                          };
                          return (
                            <div
                              key={`${i}-${img.slice(-24)}`}
                              className={`relative group aspect-square rounded-lg overflow-hidden border ${
                                missing ? 'border-dashed border-amber-500/70' : img === editingSession.coverImage ? 'border-[#E5B84B]' : 'border-zinc-700'
                              }`}
                            >
                              {missing ? (
                                <div className="w-full h-full flex flex-col items-center justify-center text-[10px] text-amber-300 text-center p-1">
                                  <AlertTriangle className="w-4 h-4 mb-0.5" />
                                  {lang === 'ar' ? 'مش موجودة' : 'Missing'}
                                </div>
                              ) : (
                                <img src={img} alt="" className="w-full h-full object-cover" />
                              )}
                              <span className="absolute top-1 start-1 px-1 rounded bg-black/70 text-[9px] text-zinc-200 font-mono-tech">{i + 1}</span>
                              <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-0.5 p-0.5 bg-black/75 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity">
                                <button
                                  type="button"
                                  disabled={i === 0}
                                  onClick={() => move(i - 1)}
                                  className="p-0.5 text-zinc-200 disabled:opacity-30 cursor-pointer"
                                  title={lang === 'ar' ? 'قدّم' : 'Move earlier'}
                                >
                                  <ChevronRight className="w-3.5 h-3.5 ltr:rotate-180" />
                                </button>
                                {!missing && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      // swap with the current cover so the image isn't stored twice
                                      const old = editingSession.coverImage;
                                      const next = [...list];
                                      if (old && editorStatus(old) !== false) next[i] = old;
                                      else next.splice(i, 1);
                                      setEditingSession({ ...editingSession, coverImage: img, galleryImages: next });
                                    }}
                                    className="p-0.5 text-[#E5B84B] cursor-pointer"
                                    title={lang === 'ar' ? 'خليها الغلاف' : 'Use as cover'}
                                  >
                                    <Star className="w-3.5 h-3.5" />
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setEditingSession({
                                      ...editingSession,
                                      galleryImages: list.filter((_, idx) => idx !== i),
                                    })
                                  }
                                  className="p-0.5 text-rose-400 cursor-pointer"
                                  title={lang === 'ar' ? 'شيل' : 'Remove'}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={i === list.length - 1}
                                  onClick={() => move(i + 1)}
                                  className="p-0.5 text-zinc-200 disabled:opacity-30 cursor-pointer"
                                  title={lang === 'ar' ? 'أخّر' : 'Move later'}
                                >
                                  <ChevronLeft className="w-3.5 h-3.5 ltr:rotate-180" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'المكان (عربي)' : 'Location (Arabic)'}
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={editingSession.locationAr}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, locationAr: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'التاريخ' : 'Date'}
                    </label>
                    <input
                      type="text"
                      maxLength={32}
                      dir="ltr"
                      value={editingSession.sessionDate}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, sessionDate: e.target.value })
                      }
                      placeholder="2026-11"
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'رابط البوست/الريل على إنستجرام' : 'Instagram Post / Reel URL'}
                    </label>
                    <input
                      type="url"
                      maxLength={400}
                      dir="ltr"
                      value={editingSession.instagramPostUrl}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, instagramPostUrl: e.target.value })
                      }
                      placeholder="https://www.instagram.com/p/..."
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'قصة السيشن (عربي)' : 'Story / Caption (Arabic)'}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={1000}
                      value={editingSession.storyAr}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, storyAr: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-zinc-400 mb-1.5">
                      {lang === 'ar' ? 'إعدادات الكاميرا / EXIF' : 'Camera / Lens Specs'}
                    </label>
                    <input
                      type="text"
                      maxLength={120}
                      dir="ltr"
                      value={editingSession.cameraSpecs}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, cameraSpecs: e.target.value })
                      }
                      className="w-full px-3.5 py-2.5 text-sm bg-zinc-900 border border-zinc-800 rounded-xl text-zinc-100"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                  <label className="inline-flex items-center gap-2 text-xs text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingSession.featured}
                      onChange={(e) =>
                        setEditingSession({ ...editingSession, featured: e.target.checked })
                      }
                      className="accent-[#E5B84B] w-4 h-4"
                    />
                    <span>{lang === 'ar' ? 'تمييز العمل في الواجهة' : 'Mark as Featured'}</span>
                  </label>

                  <button
                    type="submit"
                    disabled={saving}
                    className="px-6 py-2.5 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-xl hover:bg-[#f0c762] cursor-pointer"
                  >
                    {saving
                      ? lang === 'ar'
                        ? 'جاري الحفظ...'
                        : 'Saving...'
                      : lang === 'ar'
                        ? 'حفظ في قاعدة البيانات'
                        : 'Save to Firestore'}
                  </button>
                </div>
              </form>
            )}

            <div className="flex items-center gap-2">
              {(['all', 'photo', 'video', 'missing'] as const).filter((t) => t !== 'missing' || missingCount > 0).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setFilterType(t)}
                  className={`px-3.5 py-1.5 text-xs font-medium rounded-lg border cursor-pointer ${
                    filterType === t
                      ? 'bg-zinc-100 text-[#050505] border-zinc-100'
                      : t === 'missing'
                        ? 'text-amber-300 border-amber-500/40 hover:text-amber-200'
                        : 'text-zinc-400 border-zinc-800 hover:text-zinc-200'
                  }`}
                >
                  {t === 'missing'
                    ? lang === 'ar'
                      ? `محتاجة صور (${missingCount})`
                      : `Needs photos (${missingCount})`
                    : t === 'all'
                    ? lang === 'ar'
                      ? 'الكل'
                      : 'All'
                    : t === 'photo'
                      ? lang === 'ar'
                        ? 'الصور'
                        : 'Photos'
                      : lang === 'ar'
                        ? 'الفيديوهات'
                        : 'Videos'}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleSessions.map((item) => (
                <div
                  key={item.id}
                  className="bg-zinc-900/70 border border-zinc-800 rounded-xl p-4 flex gap-4 items-center"
                >
                  {isMissing(item) ? (
                    <div className="w-20 h-20 rounded-lg bg-amber-950/30 border border-dashed border-amber-500/50 flex flex-col items-center justify-center gap-1 shrink-0 text-amber-300 text-[10px] text-center p-1">
                      <AlertTriangle className="w-5 h-5" />
                      {lang === 'ar' ? 'مخفية: الصور مش موجودة' : 'Hidden: photos missing'}
                    </div>
                  ) : item.coverImage ? (
                    <img
                      src={item.coverImage}
                      alt={item.titleEn}
                      className="w-20 h-20 rounded-lg object-cover shrink-0 border border-zinc-800"
                    />
                  ) : (
                    <div className="w-20 h-20 rounded-lg bg-zinc-950 border border-zinc-800 flex items-center justify-center shrink-0">
                      <Instagram className="w-6 h-6 text-[#E5B84B]" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-mono-tech text-[#E5B84B]">
                      {item.mediaType === 'video' ? (
                        <Film className="w-3.5 h-3.5" />
                      ) : (
                        <Camera className="w-3.5 h-3.5" />
                      )}
                      <span>{item.mediaType === 'video' ? item.duration || 'Reel' : 'Photo'}</span>
                      {item.featured && <Star className="w-3 h-3 fill-current" />}
                    </div>
                    <h4 className="text-sm font-semibold text-zinc-100 truncate mt-1">
                      {lang === 'ar' ? item.titleAr : item.titleEn}
                    </h4>
                    <p className="text-xs text-zinc-500 truncate">
                      {lang === 'ar' ? item.locationAr : item.locationEn}
                    </p>
                    <div className="flex items-center gap-2 mt-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsNewSession(false);
                          setEditingSession(item);
                          window.scrollTo({ top: 120, behavior: 'smooth' });
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs bg-zinc-800 text-zinc-200 rounded hover:text-[#E5B84B] cursor-pointer"
                      >
                        <Edit3 className="w-3 h-3" />
                        <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          if (confirmDelete !== item.id) {
                            setConfirmDelete(item.id);
                            window.setTimeout(() => setConfirmDelete((c) => (c === item.id ? null : c)), 4000);
                            return;
                          }
                          setConfirmDelete(null);
                          await onDeleteSession(item.id);
                          showToast(lang === 'ar' ? 'تم حذف العمل' : 'Session deleted');
                        }}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs rounded cursor-pointer ${
                          confirmDelete === item.id ? 'bg-rose-600 text-white' : 'bg-zinc-800 text-rose-400 hover:bg-rose-950'
                        }`}
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>
                          {confirmDelete === item.id
                            ? lang === 'ar'
                              ? 'متأكدة؟ دوسي تاني'
                              : 'Sure? Click again'
                            : lang === 'ar'
                              ? 'حذف'
                              : 'Delete'}
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 2: PROFILE, HERO PHOTO & SOCIAL LINKS */}
        {activeTab === 'profile' && (
          <form
            onSubmit={handleSaveProfileSubmit}
            className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex flex-col sm:flex-row items-center gap-6 pb-6 border-b border-zinc-800">
              {profileForm.heroImageUrl ? (
                <img
                  src={profileForm.heroImageUrl}
                  alt="Hero Preview"
                  className="w-36 h-44 object-cover rounded-xl border border-zinc-700 shrink-0"
                />
              ) : (
                <div className="w-36 h-44 rounded-xl border border-dashed border-zinc-700 flex items-center justify-center text-xs text-zinc-500 text-center p-3 shrink-0">
                  {lang === 'ar' ? 'لا توجد صورة رئيسية بعد' : 'No Hero Photo'}
                </div>
              )}
              <div className="space-y-3 flex-1">
                <h2 className="text-lg font-semibold text-[#FAFAFA]">
                  {lang === 'ar' ? 'الصورة الرئيسية لواجهة الموقع (Hero Photo)' : 'Main Hero Portrait'}
                </h2>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  {lang === 'ar'
                    ? 'ارفعي صورة هبة الشخصية مباشرة من جهازك ليتم ضغطها وحفظها في واجهة البورتفوليو فوراً.'
                    : 'Upload Heba’s portrait from your device to immediately update the main hero frame.'}
                </p>
                <div className="flex flex-wrap items-center gap-3">
                  <label className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-xl hover:bg-[#f0c762] cursor-pointer">
                    <Upload className="w-4 h-4" />
                    <span>{lang === 'ar' ? 'رفع وتعيين الصورة الرئيسية' : 'Upload & Set Hero Photo'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleHeroUpload(f);
                      }}
                    />
                  </label>
                  {profileForm.heroImageUrl && (
                    <button
                      type="button"
                      onClick={() => setProfileForm({ ...profileForm, heroImageUrl: '' })}
                      className="text-xs text-rose-400 hover:underline cursor-pointer"
                    >
                      {lang === 'ar' ? 'مسح الصورة' : 'Clear Hero Photo'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  {lang === 'ar' ? 'رقم الهاتف / واتساب (الموجود على إنستجرام)' : 'Phone / WhatsApp'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={40}
                  placeholder="+20 10..."
                  value={profileForm.studioPhone}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, studioPhone: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  {lang === 'ar' ? 'رابط إنستجرام' : 'Instagram URL'}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  maxLength={300}
                  value={profileForm.instagramUrl}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, instagramUrl: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  {lang === 'ar' ? 'رابط فيسبوك (الموجود على إنستجرام)' : 'Facebook URL'}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  maxLength={300}
                  placeholder="https://www.facebook.com/..."
                  value={profileForm.facebookUrl}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, facebookUrl: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  {lang === 'ar' ? 'نبذة عن هبة (عربي)' : 'Bio (Arabic)'}
                </label>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={profileForm.bioAr}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, bioAr: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100"
                />
              </div>
              <div>
                <label className="block text-xs text-zinc-400 mb-1.5">
                  {lang === 'ar' ? 'نبذة عن هبة (إنجليزي)' : 'Bio (English)'}
                </label>
                <textarea
                  rows={3}
                  maxLength={1200}
                  value={profileForm.bioEn}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, bioEn: e.target.value })
                  }
                  className="w-full px-3.5 py-2.5 text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="px-6 py-3 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-xl hover:bg-[#f0c762] cursor-pointer"
            >
              {saving
                ? lang === 'ar'
                  ? 'جاري الحفظ...'
                  : 'Saving...'
                : lang === 'ar'
                  ? 'حفظ التغييرات'
                  : 'Save Profile Changes'}
            </button>
          </form>
        )}

        {/* TAB 3: BOOKING INQUIRIES */}
        {activeTab === 'inquiries' && (
          <div className="space-y-4">
            {inquiries.length === 0 ? (
              <div className="p-12 text-center border border-dashed border-zinc-800 rounded-2xl text-sm text-zinc-400">
                {lang === 'ar'
                  ? 'لا توجد طلبات حجز مسجلة بعد.'
                  : 'No booking inquiries submitted yet.'}
              </div>
            ) : (
              inquiries.map((inq) => (
                <div
                  key={inq.id}
                  className="p-5 rounded-xl bg-zinc-900/70 border border-zinc-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-3 text-xs text-zinc-400">
                      <span className="text-sm font-semibold text-zinc-100">{inq.clientName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-tech text-[#E5B84B]" dir="ltr">
                        {inq.clientPhone}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{inq.sessionType}</span>
                    </div>
                    {inq.preferredDate && (
                      <p className="font-mono-tech text-xs text-zinc-400">
                        Date: {inq.preferredDate}
                      </p>
                    )}
                    {inq.notes && <p className="text-xs text-zinc-300">{inq.notes}</p>}
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={inq.status}
                      onChange={(e) =>
                        void onUpdateInquiryStatus(inq.id, e.target.value as InquiryStatus)
                      }
                      className="px-3 py-1.5 text-xs bg-zinc-950 border border-zinc-700 rounded-lg text-zinc-200"
                    >
                      <option value="new">{lang === 'ar' ? 'جديد' : 'New'}</option>
                      <option value="contacted">{lang === 'ar' ? 'تم التواصل' : 'Contacted'}</option>
                      <option value="booked">{lang === 'ar' ? 'تم الحجز' : 'Booked'}</option>
                      <option value="archived">{lang === 'ar' ? 'مؤرشف' : 'Archived'}</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => void onDeleteInquiry(inq.id)}
                      className="p-2 text-rose-400 hover:bg-rose-950 rounded-lg cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* TAB 4: ADMIN ACCESS ALLOWLIST */}
        {activeTab === 'admins' && (
          <div className="bg-zinc-900/60 border border-zinc-800 rounded-2xl p-6 space-y-6 max-w-2xl">
            <div className="flex items-start gap-3">
              <Users className="w-5 h-5 text-[#E5B84B] mt-0.5" />
              <div>
                <h2 className="text-base font-semibold text-[#FAFAFA]">
                  {lang === 'ar'
                    ? 'إضافة بريد هبة البسيوني لصلاحيات الأدمن'
                    : 'Grant Admin Access by Google Email'}
                </h2>
                <p className="text-xs text-zinc-400 mt-1">
                  {lang === 'ar'
                    ? 'أضف البريد الإلكتروني لحساب جوجل الخاص بهبة لتتمكن من الدخول مباشرة وإضافة الصور والفيديوهات بنفسها.'
                    : 'Add Heba’s Gmail address so she can sign in directly and manage sessions & videos.'}
                </p>
              </div>
            </div>

            <form onSubmit={handleAddAdmin} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                dir="ltr"
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="heba.elbasyouni@gmail.com"
                className="flex-1 px-4 py-2.5 text-sm bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100"
              />
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-xs font-semibold bg-[#E5B84B] text-[#050505] rounded-xl cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
                <span>{lang === 'ar' ? 'إضافة أدمن' : 'Add Admin'}</span>
              </button>
            </form>

            <div className="space-y-2 pt-2 border-t border-zinc-800">
              <div className="flex items-center justify-between p-3 rounded-xl bg-zinc-950 border border-zinc-800">
                <span className="font-mono-tech text-xs text-zinc-200">
                  {BOOTSTRAPPED_ADMIN_EMAIL}
                </span>
                <span className="text-xs text-[#E5B84B]">Primary Owner</span>
              </div>
              {adminEmails.map((adm) => (
                <div
                  key={adm.email}
                  className="flex items-center justify-between p-3 rounded-xl bg-zinc-950 border border-zinc-800"
                >
                  <span className="font-mono-tech text-xs text-zinc-200">{adm.email}</span>
                  <button
                    type="button"
                    onClick={() => void onRemoveAdminEmail(adm.email)}
                    className="text-xs text-rose-400 hover:underline cursor-pointer"
                  >
                    {lang === 'ar' ? 'إزالة' : 'Remove'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

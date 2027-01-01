import { useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { ChevronDown, ExternalLink, Instagram } from 'lucide-react';
import { AdminPanel, type SaveContentOptions, type SaveContentResult } from './components/AdminPanel';
import { ContentOverlay } from './components/ContentOverlay';
import { SidePanel, type SideSectionId } from './components/SidePanel';
import {
  HERO_VIDEO_POSTER_URL,
  HERO_VIDEO_URL,
  SITE_STORAGE_KEY,
  hasLocalStorageContent,
  loadSiteContent,
  sanitizeHeroVideoUrl,
  saveSiteContent,
  type SiteContent,
} from './data/boutiqueData';
import {
  applyMediaMap,
  collectMediaRefs,
  fetchAllowedAdminEmails,
  fetchMissingMedia,
  rebindKnownMediaRefs,
  saveAllowedAdminEmails,
  saveSiteConfigToCloud,
  serializeConfigForDiff,
  subscribeCloudConfig,
} from './data/firebaseSync';
import {
  loadContentFromDb,
  saveContentToDb,
  subscribeContentUpdates,
} from './data/storage';
import {
  FIREBASE_CONSOLE_UPGRADE_URL,
  auth,
  isQuotaError,
  isVerifiedAdminUser,
} from './firebase';

export default function App() {
  const [content, setContent] = useState<SiteContent>(() => loadSiteContent());
  const [activeSection, setActiveSection] = useState<SideSectionId>('home');
  const [animKey, setAnimKey] = useState(0);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [cloudExists, setCloudExists] = useState<boolean | null>(null);
  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudError, setCloudError] = useState('');
  const [allowedEmails, setAllowedEmails] = useState<string[]>([]);
  const [canEditCloud, setCanEditCloud] = useState(false);
  const [heroVideoError, setHeroVideoError] = useState(false);

  const safeHeroVideoUrl = sanitizeHeroVideoUrl(content.heroVideoUrl) ?? HERO_VIDEO_URL;

  const heroTapCountRef = useRef(0);
  const heroTapTimerRef = useRef<number | null>(null);
  const hasSavedLocallyRef = useRef(false);
  const hasCloudSnapshotRef = useRef(false);
  const cloudConfigRef = useRef<SiteContent | null>(null);
  const mediaMapRef = useRef<Record<string, string>>({});
  const lastCloudJsonRef = useRef<string>('');
  const pendingCloudTimerRef = useRef<number | null>(null);
  const latestDraftForCloudRef = useRef<SiteContent | null>(null);
  const authUserRef = useRef<User | null>(null);
  const canEditCloudRef = useRef(false);
  const cloudExistsRef = useRef<boolean | null>(null);
  const snapshotSeqRef = useRef(0);
  const saveChainRef = useRef<Promise<boolean>>(Promise.resolve(true));

  useEffect(() => {
    authUserRef.current = authUser;
  }, [authUser]);

  useEffect(() => {
    canEditCloudRef.current = canEditCloud;
  }, [canEditCloud]);

  useEffect(() => {
    cloudExistsRef.current = cloudExists;
  }, [cloudExists]);

  useEffect(() => {
    setHeroVideoError(false);
  }, [safeHeroVideoUrl]);

  // Track Firebase Auth state and check whether the signed-in Gmail is owner or in allowedEmails
  useEffect(() => {
    let cancelled = false;
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (cancelled) return;
      setAuthUser(user);
      if (!user || !user.emailVerified || !user.email) {
        setCanEditCloud(false);
        setAllowedEmails([]);
        setAuthReady(true);
        return;
      }

      if (isVerifiedAdminUser(user)) {
        setCanEditCloud(true);
        const list = await fetchAllowedAdminEmails();
        if (!cancelled) setAllowedEmails(list);
        if (!cancelled) setAuthReady(true);
        return;
      }

      const list = await fetchAllowedAdminEmails();
      if (cancelled) return;
      const emailLower = user.email.toLowerCase();
      setAllowedEmails(list);
      setCanEditCloud(list.includes(emailLower));
      setAuthReady(true);
    });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, []);

  // Hydrate full content from IndexedDB first for fast initial render, then subscribe to live cloud sync
  useEffect(() => {
    let cancelled = false;

    (async () => {
      const dbContent = await loadContentFromDb();
      if (cancelled || hasSavedLocallyRef.current || hasCloudSnapshotRef.current) return;
      if (dbContent) {
        setContent(dbContent);
      } else if (hasLocalStorageContent()) {
        await saveContentToDb(loadSiteContent());
      }
    })();

    const unsubscribeLocal = subscribeContentUpdates(async () => {
      if (hasCloudSnapshotRef.current) return;
      const latest = await loadContentFromDb();
      if (!cancelled && latest) {
        setContent(latest);
      }
    });

    const unsubscribeCloud = subscribeCloudConfig(
      async (cloudCfg) => {
        if (cancelled) return;
        const snapSeq = ++snapshotSeqRef.current;
        hasCloudSnapshotRef.current = true;
        setCloudError('');

        if (!cloudCfg) {
          cloudExistsRef.current = false;
          setCloudExists(false);
          return;
        }

        cloudExistsRef.current = true;
        setCloudExists(true);
        cloudConfigRef.current = cloudCfg;
        lastCloudJsonRef.current = serializeConfigForDiff(cloudCfg);

        const mediaIds = collectMediaRefs(cloudCfg);
        let fetched: Record<string, string> = {};
        try {
          fetched = await fetchMissingMedia(mediaIds, mediaMapRef.current);
        } catch (error) {
          if (isQuotaError(error)) {
            setCloudError(
              `Daily database limit reached. Quota resets tomorrow (midnight Pacific). Upgrade: ${FIREBASE_CONSOLE_UPGRADE_URL}`
            );
          } else {
            setCloudError('Could not load one or more synced photos right now.');
          }
        }
        if (cancelled || snapSeq !== snapshotSeqRef.current) return;

        if (Object.keys(fetched).length > 0) {
          mediaMapRef.current = { ...mediaMapRef.current, ...fetched };
        }

        const resolved = applyMediaMap(cloudCfg, mediaMapRef.current);
        setContent(resolved);
        await saveContentToDb(resolved);
        if (!saveSiteContent(resolved)) {
          saveSiteContent(applyMediaMap(cloudCfg, {}));
        }
      },
      (error) => {
        if (cancelled) return;
        if (isQuotaError(error)) {
          setCloudError(
            `Daily database limit reached. Quota resets tomorrow (midnight Pacific). Upgrade: ${FIREBASE_CONSOLE_UPGRADE_URL}`
          );
        } else {
          setCloudError('Could not connect to live cloud sync. Showing saved local copy.');
        }
      }
    );

    return () => {
      cancelled = true;
      unsubscribeLocal();
      unsubscribeCloud();
      if (pendingCloudTimerRef.current) {
        window.clearTimeout(pendingCloudTimerRef.current);
      }
    };
  }, []);

  // Hidden Admin triggers: Ctrl/Cmd + Shift + A, or #admin URL hash
  useEffect(() => {
    const checkHash = () => {
      if (window.location.hash === '#admin') {
        setAdminOpen(true);
      }
    };
    checkHash();
    window.addEventListener('hashchange', checkHash);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setAdminOpen(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    const onStorage = (e: StorageEvent) => {
      if (e.key === SITE_STORAGE_KEY && !hasCloudSnapshotRef.current) {
        setContent(loadSiteContent());
      }
    };
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('hashchange', checkHash);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const flushPendingDebouncedSave = () => {
    if (pendingCloudTimerRef.current) {
      window.clearTimeout(pendingCloudTimerRef.current);
      pendingCloudTimerRef.current = null;
    }
    const queued = latestDraftForCloudRef.current;
    const currentUser = authUserRef.current;
    if (queued && currentUser && canEditCloudRef.current) {
      latestDraftForCloudRef.current = null;
      void flushCloudWrite(queued, currentUser);
    }
  };

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') {
        flushPendingDebouncedSave();
      }
    };
    const onPageHide = () => flushPendingDebouncedSave();
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
    };
  });

  const handleCloseAdmin = () => {
    flushPendingDebouncedSave();
    setAdminOpen(false);
    if (window.location.hash === '#admin') {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
  };

  // Hidden trigger on mobile & desktop: tap/click the hero EWVO title 3 times quickly
  const handleHeroTitleTap = () => {
    heroTapCountRef.current += 1;
    if (heroTapTimerRef.current) window.clearTimeout(heroTapTimerRef.current);
    if (heroTapCountRef.current >= 3) {
      heroTapCountRef.current = 0;
      setAdminOpen(true);
      return;
    }
    heroTapTimerRef.current = window.setTimeout(() => {
      heroTapCountRef.current = 0;
    }, 650);
  };

  const handleSelectSection = (section: SideSectionId) => {
    setActiveSection(section);
    if (section === 'home') {
      setAnimKey((k) => k + 1);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const flushCloudWrite = (target: SiteContent, user: User): Promise<boolean> => {
    const run = async (): Promise<boolean> => {
      const withRefs = rebindKnownMediaRefs(target, mediaMapRef.current);
      const hasNewDataUrl = [
        ...withRefs.albums,
        ...withRefs.rentalItems,
        ...withRefs.ornamentItems,
        ...withRefs.khazItems,
      ].some((item) => item.imageUrl?.startsWith('data:image/'));

      const serialized = serializeConfigForDiff(withRefs);
      if (!hasNewDataUrl && serialized === lastCloudJsonRef.current && cloudExistsRef.current === true) {
        return true;
      }

      setCloudSyncing(true);
      setCloudError('');
      try {
        const { cloudConfig, uploadedMedia } = await saveSiteConfigToCloud(
          withRefs,
          user.uid,
          cloudConfigRef.current
        );
        if (Object.keys(uploadedMedia).length > 0) {
          mediaMapRef.current = { ...mediaMapRef.current, ...uploadedMedia };
        }
        cloudConfigRef.current = cloudConfig;
        lastCloudJsonRef.current = serializeConfigForDiff(cloudConfig);
        cloudExistsRef.current = true;
        setCloudExists(true);
        return true;
      } catch (error) {
        if (isQuotaError(error)) {
          setCloudError(
            `Daily database limit reached. Quota resets tomorrow (midnight Pacific). Upgrade: ${FIREBASE_CONSOLE_UPGRADE_URL}`
          );
        } else {
          const msg = error instanceof Error ? error.message : 'Cloud sync failed.';
          setCloudError(msg);
        }
        return false;
      } finally {
        setCloudSyncing(false);
      }
    };

    const nextChain = saveChainRef.current.then(run, run);
    saveChainRef.current = nextChain;
    return nextChain;
  };

  const handleSaveContent = async (
    next: SiteContent,
    options?: SaveContentOptions
  ): Promise<SaveContentResult> => {
    hasSavedLocallyRef.current = true;
    setContent(next);

    // Save locally immediately so nothing is ever lost offline
    const savedLocal = await saveContentToDb(next);
    saveSiteContent(next);

    const activeUser = authUserRef.current;
    if (!activeUser || !canEditCloudRef.current) {
      return {
        savedLocal,
        savedCloud: false,
        needsAuth: true,
      };
    }

    if (pendingCloudTimerRef.current) {
      window.clearTimeout(pendingCloudTimerRef.current);
      pendingCloudTimerRef.current = null;
    }

    if (options?.immediate) {
      const savedCloud = await flushCloudWrite(next, activeUser);
      return { savedLocal, savedCloud };
    }

    // Debounce text edits to avoid excessive Firestore writes per keystroke
    latestDraftForCloudRef.current = next;
    pendingCloudTimerRef.current = window.setTimeout(() => {
      const queued = latestDraftForCloudRef.current;
      const currentUser = authUserRef.current;
      pendingCloudTimerRef.current = null;
      if (queued && currentUser && canEditCloudRef.current) {
        void flushCloudWrite(queued, currentUser);
      }
    }, 1200);

    return { savedLocal, savedCloud: true, queuedCloud: true };
  };

  const handlePushLocalToCloud = async (
    localDraft: SiteContent,
    userOverride?: User
  ): Promise<boolean> => {
    const activeUser = userOverride ?? authUserRef.current;
    if (!activeUser) return false;
    if (!userOverride && !canEditCloudRef.current && !isVerifiedAdminUser(activeUser)) {
      return false;
    }
    if (pendingCloudTimerRef.current) {
      window.clearTimeout(pendingCloudTimerRef.current);
      pendingCloudTimerRef.current = null;
    }
    return flushCloudWrite(localDraft, activeUser);
  };

  const handleUpdateAllowedEmails = async (emails: string[]): Promise<boolean> => {
    const activeUser = authUserRef.current;
    if (!isVerifiedAdminUser(activeUser)) return false;
    try {
      const saved = await saveAllowedAdminEmails(emails, activeUser!.uid);
      setAllowedEmails(saved);
      return true;
    } catch {
      return false;
    }
  };

  const scrollToAboutPage = () => {
    document.getElementById('about-page')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen w-full bg-[#F1F4F7]">
      {/* Fallback poster frame extracted from the background video (old shop photo removed from hero) */}
      <img
        src={HERO_VIDEO_POSTER_URL}
        alt="EWVO Vengara Premium Bridal Rentals showroom"
        className="fixed inset-0 h-screen w-full bg-[#141210] object-cover object-center"
      />

      {/* Muted, looping showroom background video */}
      {!heroVideoError && (
        <video
          key={safeHeroVideoUrl}
          src={safeHeroVideoUrl}
          poster={HERO_VIDEO_POSTER_URL}
          autoPlay
          loop
          muted
          playsInline
          preload="auto"
          aria-hidden="true"
          onError={() => setHeroVideoError(true)}
          onCanPlay={() => setHeroVideoError(false)}
          className="fixed inset-0 h-screen w-full object-cover object-center"
        />
      )}

      {/* Soft dark scrim so gold EWVO & swinging subtitle stay luminous and crisp */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-gradient-to-b from-[#141210]/45 via-[#141210]/35 to-[#141210]/60"
      />

      {/* Left side rail containing Albums, Rentals, Ornaments, Khaz Makeover (Admin hidden) */}
      <SidePanel
        activeSection={activeSection}
        brandTitle={content.brandTitle}
        onSelectSection={handleSelectSection}
        onOpenAdmin={() => setAdminOpen(true)}
      />

      {/* Page 1: Pure opening screen — EWVO first, then PREMIUM BRIDAL RENTALS swings in */}
      <section
        id="home"
        className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center px-6 text-center md:pl-48"
      >
        <div key={animKey} className="flex flex-col items-center select-none">
          <h1
            onClick={handleHeroTitleTap}
            className="animate-ewvo-rise font-serif text-[clamp(3.75rem,11vw,8.25rem)] font-semibold leading-none tracking-[0.18em] text-[#F2CB6B] drop-shadow-[0_6px_28px_rgba(0,0,0,0.65)]"
          >
            {content.brandTitle}
          </h1>

          {/* Suspended plaque divider + swinging subtitle */}
          <div className="animate-ewvo-swing mt-3 flex flex-col items-center">
            <span
              aria-hidden="true"
              className="mb-2 h-px w-24 bg-[#F2CB6B]/70 shadow-[0_2px_10px_rgba(0,0,0,0.6)]"
            />
            <p className="border border-[#F2CB6B]/45 bg-[#141210]/68 px-5 py-2 font-sans text-xs font-medium tracking-[0.26em] uppercase text-[#FAF9F6] backdrop-blur-sm sm:px-7 sm:py-2.5 sm:text-sm drop-shadow-[0_8px_22px_rgba(0,0,0,0.55)]">
              {content.brandSubtitle}
            </p>
            {content.aboutUs.phone && (
              <a
                href={`tel:${content.aboutUs.phone.replace(/[^0-9+]/g, '')}`}
                className="mt-3 text-xs font-medium tracking-[0.18em] uppercase text-[#F2CB6B] tabular-nums drop-shadow-[0_4px_14px_rgba(0,0,0,0.75)] transition-colors hover:text-[#FAF9F6] sm:text-sm"
              >
                {content.aboutUs.phone}
              </a>
            )}
          </div>
        </div>

        {/* Quiet scroll cue to Page 2 */}
        <button
          type="button"
          onClick={scrollToAboutPage}
          aria-label="Scroll to About Us page"
          className="absolute bottom-8 inline-flex h-11 w-11 items-center justify-center text-white/75 transition-colors hover:text-[#F2CB6B] cursor-pointer md:left-[calc(50%+6rem)] md:-translate-x-1/2"
        >
          <ChevronDown className="h-6 w-6" aria-hidden="true" />
        </button>
      </section>

      {/* Page 2: Clean About Us page styled like the reference */}
      <section
        id="about-page"
        aria-label="About Us"
        className="relative z-10 min-h-[70vh] w-full rounded-t-[28px] bg-[#F1F4F7] px-6 py-20 text-[#12303B] shadow-[0_-18px_50px_rgba(0,0,0,0.28)] sm:px-12 md:pl-[calc(12rem+3.5rem)] md:pr-14 lg:py-24"
      >
        <div className="mx-auto max-w-3xl space-y-12">
          <div className="space-y-4">
            <h2 className="font-sans text-[clamp(2rem,4vw,2.75rem)] font-medium tracking-tight text-[#0E313D]">
              {content.aboutUs.heading}
            </h2>
            <p className="text-[17px] leading-[1.72] text-[#28424B]">
              {content.aboutUs.story}
            </p>
          </div>

          {/* Quiet Time, Place & Location footer band on Page 2 */}
          <div className="grid grid-cols-1 gap-8 border-t border-[#D6E0E6] pt-10 sm:grid-cols-2">
            <div className="space-y-1.5">
              <h3 className="font-sans text-lg font-medium text-[#0E313D]">Place & Location</h3>
              <p className="text-sm leading-relaxed text-[#28424B]">{content.aboutUs.place}</p>
              <p className="text-sm leading-relaxed text-[#425B64]">{content.aboutUs.address}</p>
              <p className="text-xs text-[#546B73] tabular-nums">{content.aboutUs.locationLabel}</p>
              {content.aboutUs.mapsUrl && (
                <a
                  href={content.aboutUs.mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-[#0E313D] underline underline-offset-4 transition-colors hover:text-[#8F6517]"
                >
                  Open in Maps
                  <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="font-sans text-lg font-medium text-[#0E313D]">Time</h3>
              <p className="text-sm leading-relaxed text-[#28424B] tabular-nums">
                {content.aboutUs.weekdayHours}
              </p>
              <p className="text-sm leading-relaxed text-[#425B64] tabular-nums">
                {content.aboutUs.sundayHours}
              </p>
              <p className="pt-1 text-xs leading-relaxed text-[#546B73]">
                {content.aboutUs.phone}
              </p>
            </div>
          </div>

          {/* Bottom Instagram follow link */}
          {content.aboutUs.instagramHandle && (
            <div className="border-t border-[#D6E0E6] pt-8">
              <a
                href={`https://www.instagram.com/${content.aboutUs.instagramHandle.replace(/^@/, '')}/`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[44px] items-center gap-2.5 bg-[#0E313D] px-6 py-3 text-sm font-medium text-[#FAF9F6] transition-colors hover:bg-[#194857] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E313D]"
              >
                <Instagram className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>Follow @{content.aboutUs.instagramHandle.replace(/^@/, '')} on Instagram</span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 opacity-80" aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      </section>

      {/* Slide-over viewer for Albums, Rentals, Ornaments, Khaz Makeover */}
      <ContentOverlay
        activeSection={activeSection}
        content={content}
        onClose={() => setActiveSection('home')}
      />

      {/* Admin Panel hidden from UI; opened via triple-tap on EWVO, Ctrl/Cmd+Shift+A, or #admin; locked on 2100 */}
      <AdminPanel
        open={adminOpen}
        unlocked={adminUnlocked}
        content={content}
        authUser={authUser}
        authReady={authReady}
        canEditCloud={canEditCloud}
        allowedEmails={allowedEmails}
        cloudExists={cloudExists}
        cloudSyncing={cloudSyncing}
        cloudError={cloudError}
        onUnlock={() => setAdminUnlocked(true)}
        onLock={() => setAdminUnlocked(false)}
        onClose={handleCloseAdmin}
        onSaveContent={handleSaveContent}
        onPushLocalToCloud={handlePushLocalToCloud}
        onUpdateAllowedEmails={handleUpdateAllowedEmails}
      />
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ChevronDown, ExternalLink, Instagram } from 'lucide-react';
import { AdminPanel } from './components/AdminPanel';
import { ContentOverlay } from './components/ContentOverlay';
import { SidePanel, type SideSectionId } from './components/SidePanel';
import {
  SHOP_PHOTO_URL,
  SITE_STORAGE_KEY,
  hasLocalStorageContent,
  loadSiteContent,
  saveSiteContent,
  type SiteContent,
} from './data/boutiqueData';
import {
  loadContentFromDb,
  saveContentToDb,
  subscribeContentUpdates,
} from './data/storage';

export default function App() {
  const [content, setContent] = useState<SiteContent>(() => loadSiteContent());
  const [activeSection, setActiveSection] = useState<SideSectionId>('home');
  const [animKey, setAnimKey] = useState(0);
  const [adminOpen, setAdminOpen] = useState(false);
  const [adminUnlocked, setAdminUnlocked] = useState(false);

  const heroTapCountRef = useRef(0);
  const heroTapTimerRef = useRef<number | null>(null);
  const hasSavedLocallyRef = useRef(false);

  // Hydrate full content (including large uploaded photos) from IndexedDB on mount
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const dbContent = await loadContentFromDb();
      if (cancelled || hasSavedLocallyRef.current) return;
      if (dbContent) {
        setContent(dbContent);
      } else if (hasLocalStorageContent()) {
        // Migrate existing localStorage edits into IndexedDB once
        await saveContentToDb(loadSiteContent());
      }
    })();

    const unsubscribe = subscribeContentUpdates(async () => {
      const latest = await loadContentFromDb();
      if (!cancelled && latest) {
        setContent(latest);
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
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
      if (e.key === SITE_STORAGE_KEY) {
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

  const handleCloseAdmin = () => {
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

  const handleSaveContent = async (next: SiteContent): Promise<boolean> => {
    hasSavedLocallyRef.current = true;
    // Update live UI immediately so edits and uploaded photos appear right away
    setContent(next);
    // Persist durably in IndexedDB (supports large photo sets)
    const dbSaved = await saveContentToDb(next);
    // Best-effort mirror to localStorage for fast initial paint when within 5 MB quota
    saveSiteContent(next);
    return dbSaved;
  };

  const scrollToAboutPage = () => {
    document.getElementById('about-page')?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="relative min-h-screen w-full bg-[#F1F4F7]">
      {/* Fixed shop photo background behind the opening page */}
      <img
        src={SHOP_PHOTO_URL}
        alt="EWVO Vengara Premium Bridal Rentals storefront"
        referrerPolicy="no-referrer"
        className="fixed inset-0 h-screen w-full object-cover object-[center_36%]"
      />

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
        onUnlock={() => setAdminUnlocked(true)}
        onLock={() => setAdminUnlocked(false)}
        onClose={handleCloseAdmin}
        onSaveContent={handleSaveContent}
      />
    </div>
  );
}

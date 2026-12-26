import { Menu, X } from 'lucide-react';
import { useRef, useState } from 'react';

export type SideSectionId =
  | 'home'
  | 'albums'
  | 'rentals'
  | 'ornaments'
  | 'khaz-makeover';

interface SidePanelProps {
  activeSection: SideSectionId;
  brandTitle: string;
  onSelectSection: (section: SideSectionId) => void;
  onOpenAdmin: () => void;
}

const SIDE_LINKS: { id: SideSectionId; label: string }[] = [
  { id: 'home', label: 'Home' },
  { id: 'albums', label: 'Albums' },
  { id: 'rentals', label: 'Rentals' },
  { id: 'ornaments', label: 'Ornaments' },
  { id: 'khaz-makeover', label: 'Khaz Makeover' },
];

export function SidePanel({
  activeSection,
  brandTitle,
  onSelectSection,
  onOpenAdmin,
}: SidePanelProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const tapCountRef = useRef(0);
  const tapTimerRef = useRef<number | null>(null);

  const handleSelect = (id: SideSectionId) => {
    onSelectSection(id);
    setMobileOpen(false);
  };

  // Hidden owner trigger: tap/click the EWVO side mark 3 times quickly
  const handleLogoTap = () => {
    handleSelect('home');
    tapCountRef.current += 1;
    if (tapTimerRef.current) window.clearTimeout(tapTimerRef.current);
    if (tapCountRef.current >= 3) {
      tapCountRef.current = 0;
      onOpenAdmin();
      return;
    }
    tapTimerRef.current = window.setTimeout(() => {
      tapCountRef.current = 0;
    }, 650);
  };

  return (
    <>
      {/* Desktop slim translucent side rail */}
      <aside
        aria-label="Boutique navigation"
        className="fixed inset-y-0 left-0 z-30 hidden w-48 flex-col justify-between border-r border-white/15 bg-[#141210]/58 px-6 py-8 text-[#FAF9F6] backdrop-blur-md md:flex"
      >
        <button
          type="button"
          onClick={handleLogoTap}
          className="w-fit font-serif text-xl font-semibold tracking-[0.18em] text-[#F2CB6B] transition-opacity hover:opacity-80 cursor-pointer whitespace-nowrap"
        >
          {brandTitle}
        </button>

        <nav className="flex flex-col gap-1">
          {SIDE_LINKS.map((link) => {
            const isActive = activeSection === link.id;
            return (
              <button
                key={link.id}
                type="button"
                onClick={() => handleSelect(link.id)}
                className={`group relative flex min-h-[40px] items-center text-left text-sm font-medium tracking-wide transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#E3B95B] ${
                  isActive
                    ? 'text-[#F2CB6B]'
                    : 'text-white/80 hover:text-white'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`mr-2.5 h-px bg-[#F2CB6B] transition-all duration-200 ${
                    isActive ? 'w-4 opacity-100' : 'w-0 opacity-0 group-hover:w-2.5 group-hover:opacity-70'
                  }`}
                />
                {link.label}
              </button>
            );
          })}
        </nav>

        <div aria-hidden="true" className="h-6" />
      </aside>

      {/* Mobile compact side toggle button */}
      <div className="fixed left-4 top-4 z-40 md:hidden">
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? 'Close side menu' : 'Open side menu'}
          aria-expanded={mobileOpen}
          className="inline-flex h-11 items-center gap-2 border border-white/20 bg-[#141210]/70 px-3.5 text-xs font-medium tracking-wider uppercase text-[#FAF9F6] backdrop-blur-md cursor-pointer"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          <span>Menu</span>
        </button>
      </div>

      {/* Mobile slide-in side drawer */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-30 bg-[#141210]/60 backdrop-blur-xs md:hidden"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            aria-label="Mobile boutique navigation"
            className="flex h-full w-64 flex-col justify-between border-r border-white/15 bg-[#141210]/94 px-6 pb-8 pt-20 text-[#FAF9F6]"
            onClick={(e) => e.stopPropagation()}
          >
            <nav className="flex flex-col gap-1.5">
              {SIDE_LINKS.map((link) => {
                const isActive = activeSection === link.id;
                return (
                  <button
                    key={link.id}
                    type="button"
                    onClick={() => handleSelect(link.id)}
                    className={`flex min-h-[44px] items-center border-b border-white/10 text-left text-base font-medium tracking-wide cursor-pointer ${
                      isActive ? 'text-[#F2CB6B]' : 'text-white/85'
                    }`}
                  >
                    {link.label}
                  </button>
                );
              })}
            </nav>

            <div aria-hidden="true" className="h-4" />
          </aside>
        </div>
      )}
    </>
  );
}

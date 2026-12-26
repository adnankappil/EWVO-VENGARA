import { useEffect, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  X,
} from 'lucide-react';
import type {
  AlbumItem,
  SimpleCatalogItem,
  SiteContent,
} from '../data/boutiqueData';
import { EditorialVisual } from './EditorialVisual';
import type { SideSectionId } from './SidePanel';

interface ContentOverlayProps {
  activeSection: SideSectionId;
  content: SiteContent;
  onClose: () => void;
}

export function ContentOverlay({
  activeSection,
  content,
  onClose,
}: ContentOverlayProps) {
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);

  useEffect(() => {
    setLightboxIdx(null);
  }, [activeSection]);

  useEffect(() => {
    if (activeSection === 'home') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxIdx !== null) {
          setLightboxIdx(null);
        } else {
          onClose();
        }
      } else if (lightboxIdx !== null && content.albums.length > 0) {
        if (e.key === 'ArrowRight') {
          setLightboxIdx((prev) => (prev === null ? null : (prev + 1) % content.albums.length));
        } else if (e.key === 'ArrowLeft') {
          setLightboxIdx((prev) =>
            prev === null ? null : (prev - 1 + content.albums.length) % content.albums.length
          );
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSection, lightboxIdx, content.albums.length, onClose]);

  if (activeSection === 'home') return null;

  const activeAlbum: AlbumItem | null =
    lightboxIdx !== null ? content.albums[lightboxIdx] ?? null : null;

  return (
    <div
      className="fixed inset-0 z-20 flex justify-end bg-[#141210]/45 md:left-48"
      onClick={onClose}
    >
      <div
        role="region"
        aria-label={activeSection}
        className="animate-ewvo-panel flex h-full w-full max-w-4xl flex-col overflow-hidden border-l border-[#E4DFD5]/25 bg-[#FAF9F6] text-[#1C1917] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar inside panel */}
        <div className="flex items-center justify-between border-b border-[#E4DFD5] px-6 py-5 sm:px-8">
          <div className="flex items-center gap-3">
            <span className="font-serif text-xl font-medium capitalize text-[#141210]">
              {activeSection === 'khaz-makeover' ? 'Khaz Makeover' : activeSection}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="inline-flex h-10 w-10 items-center justify-center text-[#4A443D] transition-colors hover:bg-[#ECE7DD] hover:text-[#141210] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 py-8 sm:px-8">
          {activeSection === 'albums' && (
            <div className="space-y-6">
              <div>
                <h2 className="font-serif text-3xl font-medium text-[#141210]">Boutique Albums</h2>
                <p className="mt-1 text-sm text-[#5E564E]">
                  Click any frame to open fullscreen view. All albums can be updated in Admin.
                </p>
              </div>

              {content.albums.length === 0 ? (
                <div className="border border-dashed border-[#D4CEC2] py-12 text-center text-sm text-[#6B6258]">
                  No albums added yet. Unlock Admin to upload your first album.
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                  {content.albums.map((album, idx) => (
                    <button
                      key={album.id}
                      type="button"
                      onClick={() => setLightboxIdx(idx)}
                      className="group flex flex-col overflow-hidden border border-[#E4DFD5] bg-white text-left transition-transform duration-200 hover:-translate-y-0.5 cursor-pointer"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden">
                        <EditorialVisual
                          variant={album.visual}
                          imageUrl={album.imageUrl}
                          alt={album.title}
                          className="h-full w-full"
                        />
                      </div>
                      <div className="px-4 py-3.5">
                        <p className="text-xs text-[#6B6258]">
                          {album.category} · {album.season}
                        </p>
                        <h3 className="mt-0.5 font-serif text-xl font-medium text-[#141210]">
                          {album.title}
                        </h3>
                        {album.description && (
                          <p className="mt-1 line-clamp-2 text-xs text-[#5E564E]">
                            {album.description}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeSection === 'rentals' && (
            <CatalogGridView
              heading={content.sections.rentals.heading}
              description={content.sections.rentals.description}
              items={content.rentalItems}
            />
          )}

          {activeSection === 'ornaments' && (
            <CatalogGridView
              heading={content.sections.ornaments.heading}
              description={content.sections.ornaments.description}
              items={content.ornamentItems}
            />
          )}

          {activeSection === 'khaz-makeover' && (
            <div className="space-y-10">
              <div className="max-w-2xl">
                <h2 className="font-serif text-3xl font-medium text-[#141210]">
                  {content.sections.khazMakeover.heading}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-[#5E564E]">
                  {content.sections.khazMakeover.description}
                </p>
              </div>

              <div>
                <h3 className="mb-3 text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                  Makeover Services
                </h3>
                {content.makeoverServices.length === 0 ? (
                  <p className="border border-dashed border-[#D4CEC2] py-8 text-center text-sm text-[#6B6258]">
                    No makeover services listed yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[#E4DFD5] border-y border-[#E4DFD5]">
                    {content.makeoverServices.map((pkg) => (
                      <div
                        key={pkg.id}
                        className="flex flex-col justify-between gap-2 py-5 sm:flex-row sm:items-center"
                      >
                        <div>
                          <p className="font-serif text-2xl text-[#141210]">{pkg.name}</p>
                          <p className="mt-0.5 text-sm text-[#5E564E]">{pkg.note}</p>
                        </div>
                        <div className="text-left sm:text-right">
                          <p className="text-base font-semibold text-[#141210] tabular-nums">
                            {pkg.price}
                          </p>
                          <p className="text-xs text-[#6B6258]">{pkg.duration}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="mb-4 text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                  Signature Bridal Looks
                </h3>
                {content.khazItems.length === 0 ? (
                  <p className="border border-dashed border-[#D4CEC2] py-8 text-center text-sm text-[#6B6258]">
                    No bridal looks added yet.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
                    {content.khazItems.map((item) => (
                      <article key={item.id} className="group flex flex-col">
                        <div className="aspect-[4/5] w-full overflow-hidden border border-[#E4DFD5]">
                          <EditorialVisual
                            variant={item.visual}
                            imageUrl={item.imageUrl}
                            alt={item.title}
                            className="h-full w-full"
                          />
                        </div>
                        <div className="mt-3 space-y-1">
                          <p className="text-xs text-[#6B6258]">{item.category}</p>
                          <h4 className="font-serif text-xl font-medium text-[#141210]">
                            {item.title}
                          </h4>
                          <p className="text-xs text-[#5E564E]">{item.detail}</p>
                          <p className="pt-1 text-sm font-semibold text-[#141210] tabular-nums">
                            {item.price}
                          </p>
                        </div>
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Album Lightbox */}
      {activeAlbum && lightboxIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeAlbum.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141210]/94 p-4 sm:p-8"
          onClick={(e) => {
            e.stopPropagation();
            setLightboxIdx(null);
          }}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setLightboxIdx(null);
            }}
            aria-label="Close album viewer"
            className="absolute right-5 top-5 inline-flex h-11 w-11 items-center justify-center border border-white/25 text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <div
            className="grid w-full max-w-4xl grid-cols-1 overflow-hidden border border-white/15 bg-[#1B1815] md:grid-cols-12"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="aspect-[4/3] md:col-span-8 md:aspect-auto md:min-h-[420px]">
              <EditorialVisual
                variant={activeAlbum.visual}
                imageUrl={activeAlbum.imageUrl}
                alt={activeAlbum.title}
                className="h-full w-full"
              />
            </div>
            <div className="flex flex-col justify-between p-6 text-[#FAF9F6] md:col-span-4">
              <div>
                <p className="text-xs uppercase tracking-[0.14em] text-[#E3B95B]">
                  {activeAlbum.category} · {activeAlbum.season}
                </p>
                <h3 className="mt-2 font-serif text-3xl font-medium">{activeAlbum.title}</h3>
                <p className="mt-3 text-sm leading-relaxed text-[#CFC8BC]">
                  {activeAlbum.description}
                </p>
              </div>
              <div className="mt-6 flex items-center justify-between border-t border-white/12 pt-4">
                <span className="text-xs text-[#A39B8F] tabular-nums">
                  {lightboxIdx + 1} / {content.albums.length}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIdx(
                        (lightboxIdx - 1 + content.albums.length) % content.albums.length
                      )
                    }
                    aria-label="Previous image"
                    className="inline-flex h-9 w-9 items-center justify-center border border-white/20 text-white hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setLightboxIdx((lightboxIdx + 1) % content.albums.length)}
                    aria-label="Next image"
                    className="inline-flex h-9 w-9 items-center justify-center border border-white/20 text-white hover:bg-white/10 cursor-pointer"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function CatalogGridView({
  heading,
  description,
  items,
}: {
  heading: string;
  description: string;
  items: SimpleCatalogItem[];
}) {
  return (
    <div className="space-y-7">
      <div className="max-w-2xl">
        <h2 className="font-serif text-3xl font-medium text-[#141210]">{heading}</h2>
        <p className="mt-2 text-sm leading-relaxed text-[#5E564E]">{description}</p>
      </div>

      {items.length === 0 ? (
        <div className="border border-dashed border-[#D4CEC2] py-12 text-center text-sm text-[#6B6258]">
          No items added yet.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((item) => (
            <article key={item.id} className="group flex flex-col">
              <div className="aspect-[4/5] w-full overflow-hidden border border-[#E4DFD5]">
                <EditorialVisual
                  variant={item.visual}
                  imageUrl={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full"
                />
              </div>
              <div className="mt-3 space-y-1">
                <p className="text-xs text-[#6B6258]">{item.category}</p>
                <h3 className="font-serif text-xl font-medium text-[#141210]">{item.title}</h3>
                <p className="text-xs text-[#5E564E]">{item.detail}</p>
                <p className="pt-1 text-sm font-semibold text-[#141210] tabular-nums">
                  {item.price}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

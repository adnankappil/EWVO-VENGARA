import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  Check,
  Cloud,
  CloudOff,
  Delete,
  Download,
  Lock,
  LogOut,
  Plus,
  RotateCcw,
  Trash2,
  Unlock,
  Upload,
  X,
} from 'lucide-react';
import {
  ADMIN_PASSCODE,
  DEFAULT_SITE_CONTENT,
  VISUAL_PRESET_OPTIONS,
  normalizeSiteContent,
  sanitizeHeroVideoUrl,
  type AlbumItem,
  type MakeoverPackage,
  type SimpleCatalogItem,
  type SiteContent,
  type VisualVariant,
} from '../data/boutiqueData';
import {
  ADMIN_EMAIL,
  isVerifiedAdminUser,
  signInAdminWithGoogle,
  signOutAdmin,
} from '../firebase';
import { EditorialVisual } from './EditorialVisual';

export interface SaveContentOptions {
  immediate?: boolean;
}

export interface SaveContentResult {
  savedLocal: boolean;
  savedCloud: boolean;
  queuedCloud?: boolean;
  needsAuth?: boolean;
}

interface AdminPanelProps {
  open: boolean;
  unlocked: boolean;
  content: SiteContent;
  authUser: User | null;
  authReady: boolean;
  canEditCloud: boolean;
  allowedEmails: string[];
  cloudExists: boolean | null;
  cloudSyncing: boolean;
  cloudError: string;
  onUnlock: () => void;
  onLock: () => void;
  onClose: () => void;
  onSaveContent: (
    next: SiteContent,
    options?: SaveContentOptions
  ) => SaveContentResult | Promise<SaveContentResult>;
  onPushLocalToCloud: (draft: SiteContent, userOverride?: User) => Promise<boolean>;
  onUpdateAllowedEmails: (emails: string[]) => Promise<boolean>;
}

type AdminTab = 'albums' | 'rentals' | 'ornaments' | 'khaz-makeover' | 'about';
type CatalogListKey = 'rentalItems' | 'ornamentItems' | 'khazItems';

const ALBUM_CATEGORIES: AlbumItem['category'][] = [
  'Boutique',
  'Bridal',
  'Ornaments',
  'Khaz Makeover',
];

const IMAGE_EXT_REGEX = /\.(jpe?g|png|webp|gif|bmp|avif|heic|heif)$/i;

function isLikelyImageFile(file: File): boolean {
  if (file.type && file.type.startsWith('image/')) return true;
  if (IMAGE_EXT_REGEX.test(file.name)) return true;
  // Some mobile browsers/pickers omit MIME type for gallery images
  return !file.type;
}

function drawSourceToJpegDataUrl(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number,
  maxSide = 900,
  quality = 0.74
): string {
  let width = Math.max(1, Math.round(srcWidth));
  let height = Math.max(1, Math.round(srcHeight));
  if (width > maxSide || height > maxSide) {
    if (width >= height) {
      height = Math.max(1, Math.round((height * maxSide) / width));
      width = maxSide;
    } else {
      width = Math.max(1, Math.round((width * maxSide) / height));
      height = maxSide;
    }
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas unavailable');
  }
  ctx.drawImage(source, 0, 0, width, height);
  return canvas.toDataURL('image/jpeg', quality);
}

function encodeCompressedForCloud(
  source: CanvasImageSource,
  srcWidth: number,
  srcHeight: number
): string {
  const attempts: [number, number][] = [
    [900, 0.74],
    [760, 0.6],
    [640, 0.48],
  ];
  let result = '';
  for (const [maxSide, quality] of attempts) {
    result = drawSourceToJpegDataUrl(source, srcWidth, srcHeight, maxSide, quality);
    if (result.length <= 560000) {
      return result;
    }
  }
  return result;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode image'));
    img.src = src;
  });
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read file'));
    reader.onload = () => resolve(String(reader.result));
    reader.readAsDataURL(file);
  });
}

async function compressImageToDataUrl(file: File): Promise<string> {
  // 1) Prefer createImageBitmap (faster on mobile & respects EXIF orientation)
  if (typeof window !== 'undefined' && typeof window.createImageBitmap === 'function') {
    try {
      const bitmap = await window.createImageBitmap(file);
      try {
        return encodeCompressedForCloud(bitmap, bitmap.width, bitmap.height);
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through to object URL / FileReader decoding
    }
  }

  // 2) Fallback to object URL + HTMLImageElement (low memory overhead)
  if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
    const objectUrl = URL.createObjectURL(file);
    try {
      const img = await loadImageElement(objectUrl);
      return encodeCompressedForCloud(
        img,
        img.naturalWidth || img.width,
        img.naturalHeight || img.height
      );
    } catch {
      // Fall through to FileReader fallback
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  // 3) Final fallback: FileReader data URL + HTMLImageElement
  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImageElement(rawDataUrl);
  return encodeCompressedForCloud(
    img,
    img.naturalWidth || img.width,
    img.naturalHeight || img.height
  );
}

export function AdminPanel({
  open,
  unlocked,
  content,
  authUser,
  authReady,
  canEditCloud,
  allowedEmails,
  cloudExists,
  cloudSyncing,
  cloudError,
  onUnlock,
  onLock,
  onClose,
  onSaveContent,
  onPushLocalToCloud,
  onUpdateAllowedEmails,
}: AdminPanelProps) {
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState(false);
  const [tab, setTab] = useState<AdminTab>('albums');
  const [draft, setDraft] = useState<SiteContent>(content);
  const [saveNotice, setSaveNotice] = useState('');
  const [saveError, setSaveError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [showEmailManager, setShowEmailManager] = useState(false);
  const [newAllowedEmail, setNewAllowedEmail] = useState('');
  const [emailBusy, setEmailBusy] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadingId, setUploadingId] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<{ id: string; message: string } | null>(null);
  const [videoPreviewError, setVideoPreviewError] = useState(false);
  const wasOpenRef = useRef(false);
  const draftRef = useRef<SiteContent>(content);
  const hasLocalEditRef = useRef(false);
  const saveSeqRef = useRef(0);
  const noticeTimerRef = useRef<number | null>(null);

  const isOwner = isVerifiedAdminUser(authUser);
  const isCloudAdmin = canEditCloud || isOwner;

  useEffect(() => {
    if (open && !wasOpenRef.current) {
      draftRef.current = content;
      setDraft(content);
      setSaveNotice('');
      setSaveError('');
      setAuthError('');
      setUploadError(null);
      setUploadingId(null);
      setConfirmReset(false);
      hasLocalEditRef.current = false;
    } else if (open && !hasLocalEditRef.current) {
      // Allow late cloud/IndexedDB hydration to update draft if user has not edited yet
      draftRef.current = content;
      setDraft(content);
    }
    wasOpenRef.current = open;
  }, [open, content]);

  useEffect(() => {
    setVideoPreviewError(false);
  }, [draft.heroVideoUrl]);

  const showNotice = (msg: string) => {
    setSaveNotice(msg);
    if (noticeTimerRef.current) window.clearTimeout(noticeTimerRef.current);
    noticeTimerRef.current = window.setTimeout(() => setSaveNotice(''), 2600);
  };

  // Persist every change locally right away and sync to Firestore when signed in as admin
  const commitDraft = (
    updater: SiteContent | ((prev: SiteContent) => SiteContent),
    notice = 'Saved',
    immediate = false
  ) => {
    hasLocalEditRef.current = true;
    const next = typeof updater === 'function' ? updater(draftRef.current) : updater;
    draftRef.current = next;
    setDraft(next);

    const seq = ++saveSeqRef.current;
    Promise.resolve(onSaveContent(next, { immediate }))
      .then((res) => {
        if (seq !== saveSeqRef.current) return;
        if (!res.savedLocal && !res.savedCloud) {
          setSaveError('Could not save changes. Check your connection or free up browser storage.');
          return;
        }
        setSaveError('');
        if (res.needsAuth) {
          showNotice('Saved on this device only');
        } else if (res.queuedCloud) {
          showNotice('Syncing…');
        } else if (res.savedCloud) {
          showNotice(notice === 'Saved' ? 'Synced to all devices' : `${notice} & synced`);
        } else {
          setSaveError('Saved on this device, but cloud sync failed. Check your connection and tap Sync to Cloud.');
        }
      })
      .catch(() => {
        if (seq !== saveSeqRef.current) return;
        setSaveError('Could not save changes. Check your connection or try again.');
      });
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
        return;
      }
      if (!unlocked) {
        if (/^[0-9]$/.test(e.key)) {
          handleDigit(e.key);
        } else if (e.key === 'Backspace') {
          setPin((prev) => prev.slice(0, -1));
          setPinError(false);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  if (!open) return null;

  const handleDigit = (digit: string) => {
    if (pin.length >= 4) return;
    const nextPin = pin + digit;
    setPin(nextPin);
    setPinError(false);

    if (nextPin.length === 4) {
      if (nextPin === ADMIN_PASSCODE) {
        window.setTimeout(() => {
          setPin('');
          onUnlock();
        }, 120);
      } else {
        setPinError(true);
        window.setTimeout(() => {
          setPin('');
          setPinError(false);
        }, 550);
      }
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      const user = await signInAdminWithGoogle();
      if (isVerifiedAdminUser(user) && cloudExists === false) {
        const seeded = await onPushLocalToCloud(draftRef.current, user);
        if (seeded) {
          showNotice('Data added to database');
        } else {
          setSaveError('Signed in, but could not add data to the database. Tap Add Data to Database to retry.');
        }
      } else {
        showNotice('Signed in');
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Google sign-in failed.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError('Could not sign in with Google. Please allow popups and try again.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleAddAllowedEmail = async () => {
    const clean = newAllowedEmail.trim().toLowerCase();
    if (!clean || !clean.includes('@')) {
      setAuthError('Please enter a valid Gmail address.');
      return;
    }
    setEmailBusy(true);
    setAuthError('');
    try {
      const next = Array.from(new Set([...allowedEmails, clean]));
      const ok = await onUpdateAllowedEmails(next);
      if (ok) {
        setNewAllowedEmail('');
        showNotice(`${clean} can now upload`);
      } else {
        setAuthError('Could not save allowed Gmail list.');
      }
    } finally {
      setEmailBusy(false);
    }
  };

  const handleRemoveAllowedEmail = async (email: string) => {
    setEmailBusy(true);
    setAuthError('');
    try {
      const next = allowedEmails.filter((e) => e !== email);
      const ok = await onUpdateAllowedEmails(next);
      if (ok) {
        showNotice('Gmail access removed');
      } else {
        setAuthError('Could not update allowed Gmail list.');
      }
    } finally {
      setEmailBusy(false);
    }
  };

  const handleGoogleSignOut = async () => {
    setAuthBusy(true);
    setAuthError('');
    try {
      await signOutAdmin();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSyncLocalNow = async () => {
    setSaveError('');
    const ok = await onPushLocalToCloud(draftRef.current);
    if (ok) {
      showNotice('Synced to all devices');
    } else {
      setSaveError('Could not sync to the cloud. Please try again.');
    }
  };

  const handleSave = async () => {
    setSaveError('');
    const seq = ++saveSeqRef.current;
    try {
      const res = await Promise.resolve(onSaveContent(draftRef.current, { immediate: true }));
      if (seq !== saveSeqRef.current) return;
      if (res.needsAuth) {
        showNotice('Saved on this device only');
      } else if (res.savedCloud) {
        showNotice('Synced to all devices');
      } else if (res.savedLocal) {
        setSaveError('Saved locally, but cloud sync failed. Check your connection and try again.');
      } else {
        setSaveError('Could not save changes. Please try again.');
      }
    } catch {
      if (seq !== saveSeqRef.current) return;
      setSaveError('Could not save changes. Please try again.');
    }
  };

  const handleReset = () => {
    commitDraft(DEFAULT_SITE_CONTENT, 'Restored defaults', true);
    setConfirmReset(false);
    setEditingId(null);
  };

  const handleExportBackup = () => {
    try {
      const blob = new Blob([JSON.stringify(draftRef.current, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'ewvo-content-backup.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      showNotice('Backup downloaded');
    } catch {
      setSaveError('Could not export backup.');
    }
  };

  const handleImportBackup = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as Partial<SiteContent>;
        if (!parsed || typeof parsed !== 'object' || !parsed.aboutUs || !Array.isArray(parsed.albums)) {
          setSaveError('Invalid backup file.');
          return;
        }
        commitDraft(normalizeSiteContent(parsed), 'Backup restored', true);
      } catch {
        setSaveError('Could not read that backup file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  // --- Albums CRUD ---
  const handleAddAlbum = () => {
    const newAlbum: AlbumItem = {
      id: `alb-${Date.now()}`,
      title: 'New Album',
      category: 'Bridal',
      season: 'New Collection',
      description: 'Describe this bridal look or showroom moment.',
      visual: 'photo-facade',
    };
    commitDraft((prev) => ({ ...prev, albums: [newAlbum, ...prev.albums] }), 'Album added', true);
    setEditingId(newAlbum.id);
  };

  const updateAlbum = (id: string, patch: Partial<AlbumItem>, immediate = false) => {
    commitDraft(
      (prev) => ({
        ...prev,
        albums: prev.albums.map((alb) => (alb.id === id ? { ...alb, ...patch } : alb)),
      }),
      'Saved',
      immediate
    );
  };

  const deleteAlbum = (id: string) => {
    commitDraft(
      (prev) => ({
        ...prev,
        albums: prev.albums.filter((alb) => alb.id !== id),
      }),
      'Album deleted',
      true
    );
    if (editingId === id) setEditingId(null);
  };

  const handleFileUpload = async (
    e: ChangeEvent<HTMLInputElement>,
    itemId: string,
    onDone: (dataUrl: string) => void
  ) => {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;

    if (!isLikelyImageFile(file)) {
      const msg = 'Please choose a JPG, PNG, or WebP photo.';
      setUploadError({ id: itemId, message: msg });
      setSaveError(msg);
      input.value = '';
      return;
    }

    try {
      setSaveError('');
      setUploadError(null);
      setUploadingId(itemId);
      const dataUrl = await compressImageToDataUrl(file);
      onDone(dataUrl);
      showNotice(isCloudAdmin ? 'Photo uploaded & syncing' : 'Photo saved on this device');
    } catch {
      const msg = 'Could not read that photo. Try a JPG or PNG image.';
      setUploadError({ id: itemId, message: msg });
      setSaveError(msg);
    } finally {
      setUploadingId((prev) => (prev === itemId ? null : prev));
      input.value = '';
    }
  };

  // --- Rentals / Ornaments / Khaz Bridal Looks CRUD ---
  const handleAddCatalogItem = (listKey: CatalogListKey, defaultCategory: string) => {
    const newItem: SimpleCatalogItem = {
      id: `${listKey}-${Date.now()}`,
      title: 'New Item',
      category: defaultCategory,
      price: '₹0',
      detail: 'Add short details here',
      visual:
        listKey === 'ornamentItems'
          ? 'plate-ornament-choker'
          : listKey === 'khazItems'
            ? 'plate-khaz-royal'
            : 'photo-ivory-gown',
    };
    commitDraft(
      (prev) => ({
        ...prev,
        [listKey]: [newItem, ...prev[listKey]],
      }),
      'Item added',
      true
    );
    setEditingId(newItem.id);
  };

  const updateCatalogItem = (
    listKey: CatalogListKey,
    id: string,
    patch: Partial<SimpleCatalogItem>,
    immediate = false
  ) => {
    commitDraft(
      (prev) => ({
        ...prev,
        [listKey]: prev[listKey].map((item) => (item.id === id ? { ...item, ...patch } : item)),
      }),
      'Saved',
      immediate
    );
  };

  const deleteCatalogItem = (listKey: CatalogListKey, id: string) => {
    commitDraft(
      (prev) => ({
        ...prev,
        [listKey]: prev[listKey].filter((item) => item.id !== id),
      }),
      'Item deleted',
      true
    );
    if (editingId === id) setEditingId(null);
  };

  // --- Khaz Makeover Services CRUD ---
  const handleAddService = () => {
    const newService: MakeoverPackage = {
      id: `ms-${Date.now()}`,
      name: 'New Makeover Package',
      duration: '2 hrs',
      price: '₹0',
      note: 'Describe inclusions here',
    };
    commitDraft(
      (prev) => ({
        ...prev,
        makeoverServices: [newService, ...prev.makeoverServices],
      }),
      'Service added',
      true
    );
    setEditingId(newService.id);
  };

  const updateService = (id: string, patch: Partial<MakeoverPackage>) => {
    commitDraft((prev) => ({
      ...prev,
      makeoverServices: prev.makeoverServices.map((s) => (s.id === id ? { ...s, ...patch } : s)),
    }));
  };

  const deleteService = (id: string) => {
    commitDraft(
      (prev) => ({
        ...prev,
        makeoverServices: prev.makeoverServices.filter((s) => s.id !== id),
      }),
      'Service deleted',
      true
    );
    if (editingId === id) setEditingId(null);
  };

  // Locked state: 4-digit passcode keypad
  if (!unlocked) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Admin passcode lock"
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#141210]/80 p-4 backdrop-blur-sm"
        onClick={onClose}
      >
        <div
          className={`w-full max-w-xs border border-[#E3B95B]/30 bg-[#1B1815] p-6 text-[#FAF9F6] shadow-2xl ${
            pinError ? 'animate-ewvo-shake border-[#DC2626]' : ''
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-xs font-medium tracking-[0.14em] uppercase text-[#E3B95B]">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Admin Access</span>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin lock"
              className="inline-flex h-8 w-8 items-center justify-center text-white/60 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <p className="mt-4 text-center font-serif text-2xl text-[#FAF9F6]">Enter Passcode</p>

          <div className="my-5 flex items-center justify-center gap-4" aria-live="polite">
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={`h-3.5 w-3.5 rounded-full border transition-colors ${
                  pin.length > idx
                    ? pinError
                      ? 'border-[#EF4444] bg-[#EF4444]'
                      : 'border-[#E3B95B] bg-[#E3B95B]'
                    : 'border-white/30 bg-transparent'
                }`}
              />
            ))}
          </div>

          {pinError && (
            <p className="mb-3 text-center text-xs text-[#FCA5A5]">Incorrect code. Try again.</p>
          )}

          <div className="grid grid-cols-3 gap-2">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => handleDigit(num)}
                className="flex h-12 items-center justify-center border border-white/12 bg-white/5 text-lg font-medium tabular-nums transition-colors hover:border-[#E3B95B]/50 hover:bg-white/10 cursor-pointer"
              >
                {num}
              </button>
            ))}
            <button
              type="button"
              onClick={() => {
                setPin('');
                setPinError(false);
              }}
              className="flex h-12 items-center justify-center text-xs uppercase tracking-wider text-white/60 hover:text-white cursor-pointer"
            >
              Clear
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="flex h-12 items-center justify-center border border-white/12 bg-white/5 text-lg font-medium tabular-nums transition-colors hover:border-[#E3B95B]/50 hover:bg-white/10 cursor-pointer"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => {
                setPin((prev) => prev.slice(0, -1));
                setPinError(false);
              }}
              aria-label="Backspace"
              className="flex h-12 items-center justify-center text-white/70 hover:text-white cursor-pointer"
            >
              <Delete className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string }[] = [
    { id: 'albums', label: `Albums (${draft.albums.length})` },
    { id: 'rentals', label: `Rentals (${draft.rentalItems.length})` },
    { id: 'ornaments', label: `Ornaments (${draft.ornamentItems.length})` },
    { id: 'khaz-makeover', label: 'Khaz Makeover' },
    { id: 'about', label: 'About Us' },
  ];

  const renderCatalogEditor = (
    listKey: CatalogListKey,
    sectionKey: 'rentals' | 'ornaments',
    addLabel: string,
    defaultCategory: string
  ) => (
    <div className="space-y-6">
      {/* Section Heading & Description */}
      <div className="space-y-2 border-b border-[#E4DFD5] pb-5">
        <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
          Section Intro
        </p>
        <input
          type="text"
          value={draft.sections[sectionKey].heading}
          onChange={(e) =>
            commitDraft((prev) => ({
              ...prev,
              sections: {
                ...prev.sections,
                [sectionKey]: { ...prev.sections[sectionKey], heading: e.target.value },
              },
            }))
          }
          className="w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm font-medium focus:border-[#141210] focus:outline-none"
        />
        <textarea
          rows={2}
          value={draft.sections[sectionKey].description}
          onChange={(e) =>
            commitDraft((prev) => ({
              ...prev,
              sections: {
                ...prev.sections,
                [sectionKey]: { ...prev.sections[sectionKey], description: e.target.value },
              },
            }))
          }
          className="w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-[#5E564E]">
          Add, edit, upload photos for, or delete items.
        </p>
        <button
          type="button"
          onClick={() => handleAddCatalogItem(listKey, defaultCategory)}
          className="inline-flex min-h-[40px] items-center gap-1.5 bg-[#141210] px-4 text-xs font-medium text-[#FAF9F6] hover:bg-[#2E2924] cursor-pointer whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          {addLabel}
        </button>
      </div>

      {renderCatalogItemRows(listKey)}
    </div>
  );

  const renderCatalogItemRows = (listKey: CatalogListKey) => (
    <div className="divide-y divide-[#E4DFD5] border-y border-[#E4DFD5]">
      {draft[listKey].map((item) => {
        const isEditing = editingId === item.id;
        return (
          <div key={item.id} className="py-4">
            <div className="flex items-start gap-4">
              <div className="h-20 w-20 shrink-0 overflow-hidden border border-[#E4DFD5]">
                <EditorialVisual
                  variant={item.visual}
                  imageUrl={item.imageUrl}
                  alt={item.title}
                  className="h-full w-full"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-xs text-[#6B6258] tabular-nums">
                  {item.category} · {item.price}
                </p>
                <p className="truncate font-serif text-xl text-[#141210]">{item.title}</p>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setEditingId(isEditing ? null : item.id)}
                    className="text-xs font-medium text-[#8F6517] underline underline-offset-4 hover:text-[#141210] cursor-pointer"
                  >
                    {isEditing ? 'Done Editing' : 'Edit Item'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteCatalogItem(listKey, item.id)}
                    className="inline-flex items-center gap-1 text-xs text-[#7F1D1D] hover:underline cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    Delete
                  </button>
                </div>
              </div>
            </div>

            {isEditing && (
              <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#ECE7DD] pt-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">Title</label>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) => updateCatalogItem(listKey, item.id, { title: e.target.value })}
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">Category</label>
                  <input
                    type="text"
                    value={item.category}
                    onChange={(e) =>
                      updateCatalogItem(listKey, item.id, { category: e.target.value })
                    }
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">Price</label>
                  <input
                    type="text"
                    value={item.price}
                    onChange={(e) => updateCatalogItem(listKey, item.id, { price: e.target.value })}
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">
                    Default Frame Preset
                  </label>
                  <select
                    value={item.visual}
                    onChange={(e) =>
                      updateCatalogItem(listKey, item.id, {
                        visual: e.target.value as VisualVariant,
                      })
                    }
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  >
                    {VISUAL_PRESET_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#4A443D]">Detail</label>
                  <input
                    type="text"
                    value={item.detail}
                    onChange={(e) =>
                      updateCatalogItem(listKey, item.id, { detail: e.target.value })
                    }
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#4A443D]">
                    Custom Photo URL or Upload
                  </label>
                  <div className="mt-1 flex flex-wrap gap-2">
                    <input
                      type="url"
                      value={item.imageUrl?.startsWith('data:') ? '' : item.imageUrl ?? ''}
                      placeholder="Paste image URL or upload"
                      onChange={(e) =>
                        updateCatalogItem(listKey, item.id, {
                          imageUrl: e.target.value.trim() || undefined,
                        })
                      }
                      className="min-w-0 flex-1 border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  <label className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#141210] bg-white px-3.5 text-xs font-medium text-[#141210] hover:bg-[#141210] hover:text-white cursor-pointer whitespace-nowrap">
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    {uploadingId === item.id ? 'Uploading…' : 'Upload Photo'}
                    <input
                      type="file"
                      accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif"
                      className="hidden"
                      disabled={uploadingId === item.id}
                      onChange={(e) =>
                        handleFileUpload(e, item.id, (dataUrl) =>
                          updateCatalogItem(listKey, item.id, { imageUrl: dataUrl }, true)
                        )
                      }
                    />
                  </label>
                  {item.imageUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        updateCatalogItem(listKey, item.id, { imageUrl: undefined }, true)
                      }
                      className="min-h-[38px] px-3 text-xs text-[#7F1D1D] hover:underline cursor-pointer"
                    >
                      Clear Photo
                    </button>
                  )}
                </div>
                {item.imageUrl?.startsWith('data:') && (
                  <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#8F6517]">
                    <Check className="h-3 w-3" aria-hidden="true" />
                    Custom photo saved
                  </p>
                )}
                {uploadError?.id === item.id && (
                  <p className="mt-1.5 text-[11px] text-[#7F1D1D]">{uploadError.message}</p>
                )}
              </div>
            </div>
          )}
          </div>
        );
      })}
    </div>
  );

  // Unlocked Admin Panel Editor
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="EWVO Admin Panel"
      className="fixed inset-0 z-50 flex justify-end bg-[#141210]/70 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="flex h-full w-full max-w-3xl flex-col bg-[#FAF9F6] text-[#141210] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top bar */}
        <div className="flex shrink-0 items-center justify-between border-b border-[#E4DFD5] bg-[#141210] px-4 py-3 text-[#FAF9F6] sm:px-6">
          <div className="flex items-center gap-2.5">
            <Unlock className="h-4 w-4 text-[#E3B95B]" aria-hidden="true" />
            <h2 className="font-serif text-xl font-medium sm:text-2xl">Admin Panel</h2>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onLock}
              className="inline-flex min-h-[36px] items-center gap-1.5 border border-white/20 px-3 text-xs text-white/85 hover:bg-white/10 cursor-pointer whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              Lock
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close admin panel"
              className="inline-flex h-9 w-9 items-center justify-center text-white/75 hover:text-white cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Tabs */}
        <div className="flex shrink-0 overflow-x-auto border-b border-[#E4DFD5] bg-[#F2F0EC] px-2 sm:px-4">
          {tabs.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id);
                setEditingId(null);
              }}
              className={`min-h-[44px] shrink-0 whitespace-nowrap px-3.5 text-xs font-medium tracking-wider uppercase transition-colors cursor-pointer sm:px-4 ${
                tab === t.id
                  ? 'border-b-2 border-[#141210] bg-[#FAF9F6] text-[#141210]'
                  : 'text-[#5E564E] hover:text-[#141210]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {/* Scrollable Body (includes Cloud Sync bar + content + backup utilities so phones have full viewing height) */}
        <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-6 sm:py-5">
          {/* Cloud Sync Bar (inside hidden Admin only) */}
          <div className="mb-5 border border-[#E4DFD5] bg-[#FAF6EC] px-3.5 py-2.5 text-xs sm:px-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {!authReady ? (
                <span className="text-[#6B6258]">Checking cloud sync…</span>
            ) : isCloudAdmin ? (
              <>
                <div className="flex items-center gap-2 text-[#12303B]">
                  <Cloud className="h-3.5 w-3.5 text-[#8F6517]" aria-hidden="true" />
                  <span>
                    {cloudSyncing
                      ? 'Syncing to all devices…'
                      : cloudExists === false
                        ? 'Signed in — push your local changes to sync everywhere'
                        : `Cloud sync active (${authUser?.email})`}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  {isOwner && (
                    <button
                      type="button"
                      onClick={() => setShowEmailManager((v) => !v)}
                      className="inline-flex min-h-[28px] items-center border border-[#D4CEC2] bg-white px-2.5 font-medium text-[#141210] hover:border-[#141210] cursor-pointer whitespace-nowrap"
                    >
                      {showEmailManager ? 'Hide Gmail List' : `Allowed Gmail (${allowedEmails.length})`}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={cloudSyncing}
                    onClick={handleSyncLocalNow}
                    className={`inline-flex min-h-[30px] items-center px-3 font-medium disabled:opacity-60 cursor-pointer whitespace-nowrap ${
                      cloudExists === false
                        ? 'bg-[#141210] text-[#FAF9F6] hover:bg-[#2E2924]'
                        : 'border border-[#141210] bg-white text-[#141210] hover:bg-[#141210] hover:text-white'
                    }`}
                  >
                    {cloudSyncing
                      ? 'Saving…'
                      : cloudExists === false
                        ? 'Add Data to Database'
                        : 'Sync to Cloud'}
                  </button>
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={handleGoogleSignOut}
                    className="inline-flex min-h-[28px] items-center gap-1 text-[#5E564E] hover:text-[#141210] cursor-pointer whitespace-nowrap"
                  >
                    <LogOut className="h-3 w-3" aria-hidden="true" />
                    Sign Out
                  </button>
                </div>
              </>
            ) : authUser ? (
              <>
                <div className="flex items-center gap-2 text-[#7F1D1D]">
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {authUser.email} is not added yet — sign in as {ADMIN_EMAIL} and add this Gmail under Allowed Gmail.
                  </span>
                </div>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignOut}
                  className="inline-flex min-h-[28px] items-center gap-1 border border-[#7F1D1D]/40 bg-white px-2.5 font-medium text-[#7F1D1D] hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap"
                >
                  <LogOut className="h-3 w-3" aria-hidden="true" />
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-[#5E564E]">
                  <CloudOff className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign in with Google to sync photos and edits to all devices</span>
                </div>
                <button
                  type="button"
                  disabled={authBusy}
                  onClick={handleGoogleSignIn}
                  className="inline-flex min-h-[30px] items-center gap-1.5 bg-[#141210] px-3 font-medium text-[#FAF9F6] hover:bg-[#2E2924] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                  {authBusy ? 'Signing in…' : 'Sign in with Google'}
                </button>
              </>
            )}
          </div>

          {isOwner && showEmailManager && (
            <div className="mt-3 space-y-2 border-t border-[#E4DFD5] pt-3">
              <p className="text-[11px] text-[#5E564E]">
                Add any extra Gmail addresses that should be allowed to upload photos and edit:
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  type="email"
                  value={newAllowedEmail}
                  placeholder="Enter Gmail address (e.g. staff@gmail.com)"
                  onChange={(e) => setNewAllowedEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      void handleAddAllowedEmail();
                    }
                  }}
                  className="min-w-0 flex-1 border border-[#D4CEC2] bg-white px-3 py-1.5 text-xs focus:border-[#141210] focus:outline-none"
                />
                <button
                  type="button"
                  disabled={emailBusy}
                  onClick={handleAddAllowedEmail}
                  className="inline-flex min-h-[32px] items-center gap-1 bg-[#141210] px-3 text-xs font-medium text-[#FAF9F6] hover:bg-[#2E2924] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3 w-3" aria-hidden="true" />
                  Allow Gmail
                </button>
              </div>
              {allowedEmails.length > 0 && (
                <div className="flex flex-wrap gap-2 pt-1">
                  {allowedEmails.map((email) => (
                    <span
                      key={email}
                      className="inline-flex items-center gap-1.5 border border-[#D4CEC2] bg-white px-2.5 py-1 text-[11px] text-[#141210]"
                    >
                      <span>{email}</span>
                      <button
                        type="button"
                        disabled={emailBusy}
                        onClick={() => handleRemoveAllowedEmail(email)}
                        aria-label={`Remove ${email}`}
                        className="text-[#7F1D1D] hover:opacity-70 cursor-pointer"
                      >
                        <X className="h-3 w-3" aria-hidden="true" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}
          </div>

          {(saveError || authError || cloudError) && (
            <p className="mb-4 break-words border border-[#9A3412]/30 bg-[#FEF2F2] px-3.5 py-2 text-xs text-[#7F1D1D]">
              {saveError || authError || cloudError}
            </p>
          )}

          {tab === 'albums' && (
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-sm text-[#5E564E]">
                  Add, edit, upload photos for, or delete boutique albums.
                </p>
                <button
                  type="button"
                  onClick={handleAddAlbum}
                  className="inline-flex min-h-[40px] items-center gap-1.5 bg-[#141210] px-4 text-xs font-medium text-[#FAF9F6] hover:bg-[#2E2924] cursor-pointer whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  Add Album
                </button>
              </div>

              <div className="divide-y divide-[#E4DFD5] border-y border-[#E4DFD5]">
                {draft.albums.map((album) => {
                  const isEditing = editingId === album.id;
                  return (
                    <div key={album.id} className="py-4">
                      <div className="flex items-start gap-4">
                        <div className="h-20 w-24 shrink-0 overflow-hidden border border-[#E4DFD5]">
                          <EditorialVisual
                            variant={album.visual}
                            imageUrl={album.imageUrl}
                            alt={album.title}
                            className="h-full w-full"
                          />
                        </div>

                        <div className="min-w-0 flex-1">
                          <p className="text-xs text-[#6B6258]">
                            {album.category} · {album.season}
                          </p>
                          <p className="truncate font-serif text-xl text-[#141210]">{album.title}</p>
                          <div className="mt-2 flex flex-wrap items-center gap-3">
                            <label className="inline-flex min-h-[30px] items-center gap-1 border border-[#141210] bg-white px-2.5 text-xs font-medium text-[#141210] hover:bg-[#141210] hover:text-white cursor-pointer whitespace-nowrap">
                              <Upload className="h-3 w-3" aria-hidden="true" />
                              {uploadingId === album.id ? 'Uploading…' : 'Upload Photo'}
                              <input
                                type="file"
                                accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif"
                                className="hidden"
                                disabled={uploadingId === album.id}
                                onChange={(e) =>
                                  handleFileUpload(e, album.id, (dataUrl) =>
                                    updateAlbum(album.id, { imageUrl: dataUrl }, true)
                                  )
                                }
                              />
                            </label>
                            <button
                              type="button"
                              onClick={() => setEditingId(isEditing ? null : album.id)}
                              className="text-xs font-medium text-[#8F6517] underline underline-offset-4 hover:text-[#141210] cursor-pointer"
                            >
                              {isEditing ? 'Done Editing' : 'Edit Album'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteAlbum(album.id)}
                              className="inline-flex items-center gap-1 text-xs text-[#7F1D1D] hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                          {album.imageUrl?.startsWith('data:') && !isEditing && (
                            <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#8F6517]">
                              <Check className="h-3 w-3" aria-hidden="true" />
                              Photo saved
                            </p>
                          )}
                          {uploadError?.id === album.id && !isEditing && (
                            <p className="mt-1.5 text-[11px] text-[#7F1D1D]">{uploadError.message}</p>
                          )}
                        </div>
                      </div>

                      {isEditing && (
                        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-[#ECE7DD] pt-4 sm:grid-cols-2">
                          <div>
                            <label className="block text-xs font-medium text-[#4A443D]">
                              Title
                            </label>
                            <input
                              type="text"
                              value={album.title}
                              onChange={(e) => updateAlbum(album.id, { title: e.target.value })}
                              className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A443D]">
                              Category
                            </label>
                            <select
                              value={album.category}
                              onChange={(e) =>
                                updateAlbum(album.id, {
                                  category: e.target.value as AlbumItem['category'],
                                })
                              }
                              className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                            >
                              {ALBUM_CATEGORIES.map((cat) => (
                                <option key={cat} value={cat}>
                                  {cat}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A443D]">
                              Season / Subtitle
                            </label>
                            <input
                              type="text"
                              value={album.season}
                              onChange={(e) => updateAlbum(album.id, { season: e.target.value })}
                              className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-medium text-[#4A443D]">
                              Default Frame Preset
                            </label>
                            <select
                              value={album.visual}
                              onChange={(e) =>
                                updateAlbum(album.id, {
                                  visual: e.target.value as VisualVariant,
                                })
                              }
                              className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                            >
                              {VISUAL_PRESET_OPTIONS.map((opt) => (
                                <option key={opt.value} value={opt.value}>
                                  {opt.label}
                                </option>
                              ))}
                            </select>
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-[#4A443D]">
                              Description
                            </label>
                            <textarea
                              rows={2}
                              value={album.description}
                              onChange={(e) =>
                                updateAlbum(album.id, { description: e.target.value })
                              }
                              className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                            />
                          </div>
                          <div className="sm:col-span-2">
                            <label className="block text-xs font-medium text-[#4A443D]">
                              Custom Photo URL or Upload
                            </label>
                            <div className="mt-1 flex flex-wrap gap-2">
                              <input
                                type="url"
                                value={album.imageUrl?.startsWith('data:') ? '' : album.imageUrl ?? ''}
                                placeholder="Paste image URL or upload below"
                                onChange={(e) =>
                                  updateAlbum(album.id, {
                                    imageUrl: e.target.value.trim() || undefined,
                                  })
                                }
                                className="min-w-0 flex-1 border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                              />
                              <label className="inline-flex min-h-[38px] items-center gap-1.5 border border-[#141210] bg-white px-3.5 text-xs font-medium text-[#141210] hover:bg-[#141210] hover:text-white cursor-pointer whitespace-nowrap">
                                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                                {uploadingId === album.id ? 'Uploading…' : 'Upload Photo'}
                                <input
                                  type="file"
                                  accept="image/*,.jpg,.jpeg,.png,.webp,.heic,.heif"
                                  className="hidden"
                                  disabled={uploadingId === album.id}
                                  onChange={(e) =>
                                    handleFileUpload(e, album.id, (dataUrl) =>
                                      updateAlbum(album.id, { imageUrl: dataUrl }, true)
                                    )
                                  }
                                />
                              </label>
                              {album.imageUrl && (
                                <button
                                  type="button"
                                  onClick={() => updateAlbum(album.id, { imageUrl: undefined }, true)}
                                  className="min-h-[38px] px-3 text-xs text-[#7F1D1D] hover:underline cursor-pointer"
                                >
                                  Clear Photo
                                </button>
                              )}
                            </div>
                            {album.imageUrl?.startsWith('data:') && (
                              <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-medium text-[#8F6517]">
                                <Check className="h-3 w-3" aria-hidden="true" />
                                Custom photo saved
                              </p>
                            )}
                            {uploadError?.id === album.id && (
                              <p className="mt-1.5 text-[11px] text-[#7F1D1D]">{uploadError.message}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'rentals' &&
            renderCatalogEditor('rentalItems', 'rentals', 'Add Rental', 'Bridal')}

          {tab === 'ornaments' &&
            renderCatalogEditor('ornamentItems', 'ornaments', 'Add Ornament', 'Necklace')}

          {tab === 'khaz-makeover' && (
            <div className="space-y-8">
              {/* Section Heading & Description */}
              <div className="space-y-2 border-b border-[#E4DFD5] pb-5">
                <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                  Section Intro
                </p>
                <input
                  type="text"
                  value={draft.sections.khazMakeover.heading}
                  onChange={(e) =>
                    commitDraft((prev) => ({
                      ...prev,
                      sections: {
                        ...prev.sections,
                        khazMakeover: {
                          ...prev.sections.khazMakeover,
                          heading: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm font-medium focus:border-[#141210] focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={draft.sections.khazMakeover.description}
                  onChange={(e) =>
                    commitDraft((prev) => ({
                      ...prev,
                      sections: {
                        ...prev.sections,
                        khazMakeover: {
                          ...prev.sections.khazMakeover,
                          description: e.target.value,
                        },
                      },
                    }))
                  }
                  className="w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                />
              </div>

              {/* Makeover Services */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                    Makeover Services ({draft.makeoverServices.length})
                  </p>
                  <button
                    type="button"
                    onClick={handleAddService}
                    className="inline-flex min-h-[38px] items-center gap-1.5 bg-[#141210] px-4 text-xs font-medium text-[#FAF9F6] hover:bg-[#2E2924] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Service
                  </button>
                </div>

                <div className="divide-y divide-[#E4DFD5] border-y border-[#E4DFD5]">
                  {draft.makeoverServices.map((svc) => {
                    const isEditing = editingId === svc.id;
                    return (
                      <div key={svc.id} className="py-4">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p className="font-serif text-xl text-[#141210]">{svc.name}</p>
                            <p className="text-xs text-[#6B6258] tabular-nums">
                              {svc.price} · {svc.duration}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() => setEditingId(isEditing ? null : svc.id)}
                              className="text-xs font-medium text-[#8F6517] underline underline-offset-4 hover:text-[#141210] cursor-pointer"
                            >
                              {isEditing ? 'Done' : 'Edit'}
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteService(svc.id)}
                              className="inline-flex items-center gap-1 text-xs text-[#7F1D1D] hover:underline cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Delete
                            </button>
                          </div>
                        </div>

                        {isEditing && (
                          <div className="mt-3 grid grid-cols-1 gap-3 border-t border-[#ECE7DD] pt-3 sm:grid-cols-3">
                            <div className="sm:col-span-3">
                              <label className="block text-xs font-medium text-[#4A443D]">
                                Service Name
                              </label>
                              <input
                                type="text"
                                value={svc.name}
                                onChange={(e) => updateService(svc.id, { name: e.target.value })}
                                className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                              />
                            </div>
                            <div>
                              <label className="block text-xs font-medium text-[#4A443D]">
                                Price
                              </label>
                              <input
                                type="text"
                                value={svc.price}
                                onChange={(e) => updateService(svc.id, { price: e.target.value })}
                                className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm tabular-nums focus:border-[#141210] focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-2">
                              <label className="block text-xs font-medium text-[#4A443D]">
                                Duration
                              </label>
                              <input
                                type="text"
                                value={svc.duration}
                                onChange={(e) =>
                                  updateService(svc.id, { duration: e.target.value })
                                }
                                className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                              />
                            </div>
                            <div className="sm:col-span-3">
                              <label className="block text-xs font-medium text-[#4A443D]">
                                Description / Inclusions
                              </label>
                              <input
                                type="text"
                                value={svc.note}
                                onChange={(e) => updateService(svc.id, { note: e.target.value })}
                                className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Signature Bridal Looks */}
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                    Signature Bridal Looks ({draft.khazItems.length})
                  </p>
                  <button
                    type="button"
                    onClick={() => handleAddCatalogItem('khazItems', 'Khaz Makeover')}
                    className="inline-flex min-h-[38px] items-center gap-1.5 bg-[#141210] px-4 text-xs font-medium text-[#FAF9F6] hover:bg-[#2E2924] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                    Add Look
                  </button>
                </div>

                {renderCatalogItemRows('khazItems')}
              </div>
            </div>
          )}

          {tab === 'about' && (
            <div className="space-y-8">
              <fieldset className="space-y-3 border-b border-[#E4DFD5] pb-6">
                <legend className="text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                  Opening Screen Title
                </legend>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">Main Name</label>
                    <input
                      type="text"
                      value={draft.brandTitle}
                      onChange={(e) =>
                        commitDraft((prev) => ({ ...prev, brandTitle: e.target.value }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">
                      Swinging Subtitle
                    </label>
                    <input
                      type="text"
                      value={draft.brandSubtitle}
                      onChange={(e) =>
                        commitDraft((prev) => ({ ...prev, brandSubtitle: e.target.value }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                </div>
              </fieldset>

              <fieldset className="space-y-3 border-b border-[#E4DFD5] pb-6">
                <legend className="text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                  Opening Screen Background Video
                </legend>
                <p className="text-xs leading-relaxed text-[#5E564E]">
                  Your muted EWVO showroom video plays by default on all phones and computers. Paste
                  a custom direct <span className="font-medium">.mp4</span> or{' '}
                  <span className="font-medium">.webm</span> HTTPS link below if you ever want to
                  replace it.
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="url"
                    value={draft.heroVideoUrl ?? ''}
                    placeholder="Leave empty for default EWVO video"
                    onChange={(e) =>
                      commitDraft((prev) => ({
                        ...prev,
                        heroVideoUrl: e.target.value,
                      }))
                    }
                    className="min-w-0 flex-1 border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                  {draft.heroVideoUrl && (
                    <button
                      type="button"
                      onClick={() =>
                        commitDraft(
                          (prev) => ({ ...prev, heroVideoUrl: undefined }),
                          'Restored default video',
                          true
                        )
                      }
                      className="min-h-[38px] border border-[#D4CEC2] bg-white px-3 text-xs font-medium text-[#7F1D1D] hover:border-[#7F1D1D] cursor-pointer whitespace-nowrap"
                    >
                      Use Default Video
                    </button>
                  )}
                </div>
                {draft.heroVideoUrl?.trim() && !sanitizeHeroVideoUrl(draft.heroVideoUrl) && (
                  <p className="text-[11px] text-[#7F1D1D]">
                    Please use a direct HTTPS link (starting with https://) or a site path (starting
                    with /).
                  </p>
                )}
                {sanitizeHeroVideoUrl(draft.heroVideoUrl) && !videoPreviewError && (
                  <div className="overflow-hidden border border-[#E4DFD5] bg-[#141210]">
                    <video
                      key={sanitizeHeroVideoUrl(draft.heroVideoUrl)}
                      src={sanitizeHeroVideoUrl(draft.heroVideoUrl)}
                      autoPlay
                      loop
                      muted
                      playsInline
                      preload="metadata"
                      onError={() => setVideoPreviewError(true)}
                      className="h-36 w-full object-cover"
                    />
                  </div>
                )}
                {sanitizeHeroVideoUrl(draft.heroVideoUrl) && videoPreviewError && (
                  <p className="text-[11px] text-[#7F1D1D]">
                    Could not preview that video link. Make sure it is a direct .mp4 or .webm file
                    (not a YouTube or Instagram page link). The default EWVO video will stay visible
                    as a fallback.
                  </p>
                )}
              </fieldset>

              <fieldset className="space-y-4">
                <legend className="text-xs font-medium tracking-[0.14em] uppercase text-[#8F6517]">
                  About Us, Time, Place & Location
                </legend>
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">Heading</label>
                  <input
                    type="text"
                    value={draft.aboutUs.heading}
                    onChange={(e) =>
                      commitDraft((prev) => ({
                        ...prev,
                        aboutUs: { ...prev.aboutUs, heading: e.target.value },
                      }))
                    }
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">About Us Story</label>
                  <textarea
                    rows={3}
                    value={draft.aboutUs.story}
                    onChange={(e) =>
                      commitDraft((prev) => ({
                        ...prev,
                        aboutUs: { ...prev.aboutUs, story: e.target.value },
                      }))
                    }
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">Place</label>
                    <input
                      type="text"
                      value={draft.aboutUs.place}
                      onChange={(e) =>
                        commitDraft((prev) => ({
                          ...prev,
                          aboutUs: { ...prev.aboutUs, place: e.target.value },
                        }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">Address</label>
                    <input
                      type="text"
                      value={draft.aboutUs.address}
                      onChange={(e) =>
                        commitDraft((prev) => ({
                          ...prev,
                          aboutUs: { ...prev.aboutUs, address: e.target.value },
                        }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">
                      Weekday Hours (Time)
                    </label>
                    <input
                      type="text"
                      value={draft.aboutUs.weekdayHours}
                      onChange={(e) =>
                        commitDraft((prev) => ({
                          ...prev,
                          aboutUs: { ...prev.aboutUs, weekdayHours: e.target.value },
                        }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">
                      Sunday Hours (Time)
                    </label>
                    <input
                      type="text"
                      value={draft.aboutUs.sundayHours}
                      onChange={(e) =>
                        commitDraft((prev) => ({
                          ...prev,
                          aboutUs: { ...prev.aboutUs, sundayHours: e.target.value },
                        }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">
                      Location Label
                    </label>
                    <input
                      type="text"
                      value={draft.aboutUs.locationLabel}
                      onChange={(e) =>
                        commitDraft((prev) => ({
                          ...prev,
                          aboutUs: { ...prev.aboutUs, locationLabel: e.target.value },
                        }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#4A443D]">
                      Phone / Contact Note
                    </label>
                    <input
                      type="text"
                      value={draft.aboutUs.phone}
                      onChange={(e) =>
                        commitDraft((prev) => ({
                          ...prev,
                          aboutUs: { ...prev.aboutUs, phone: e.target.value },
                        }))
                      }
                      className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">
                    Google Maps Link
                  </label>
                  <input
                    type="url"
                    value={draft.aboutUs.mapsUrl}
                    onChange={(e) =>
                      commitDraft((prev) => ({
                        ...prev,
                        aboutUs: { ...prev.aboutUs, mapsUrl: e.target.value },
                      }))
                    }
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#4A443D]">
                    Instagram Username
                  </label>
                  <input
                    type="text"
                    value={draft.aboutUs.instagramHandle}
                    placeholder="ewvo____"
                    onChange={(e) =>
                      commitDraft((prev) => ({
                        ...prev,
                        aboutUs: { ...prev.aboutUs, instagramHandle: e.target.value.trim() },
                      }))
                    }
                    className="mt-1 w-full border border-[#D4CEC2] bg-white px-3 py-2 text-sm focus:border-[#141210] focus:outline-none"
                  />
                </div>
              </fieldset>
            </div>
          )}
          {/* Utilities tucked at bottom of scrollable content to keep mobile editing spacious */}
          <div className="mt-8 space-y-2 border-t border-[#E4DFD5] pt-5">
            <div className="flex flex-wrap items-center gap-4">
              {confirmReset ? (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-[#7F1D1D]">Reset all edits?</span>
                  <button
                    type="button"
                    onClick={handleReset}
                    className="font-semibold text-[#7F1D1D] underline cursor-pointer"
                  >
                    Yes, reset
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="text-[#5E564E] hover:text-[#141210] cursor-pointer"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#5E564E] hover:text-[#141210] cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  Reset Defaults
                </button>
              )}

              <button
                type="button"
                onClick={handleExportBackup}
                className="inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#4A443D] hover:text-[#141210] cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export
              </button>

              <label className="inline-flex min-h-[36px] items-center gap-1.5 text-xs text-[#4A443D] hover:text-[#141210] cursor-pointer">
                <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                Import
                <input
                  type="file"
                  accept="application/json"
                  className="hidden"
                  onChange={handleImportBackup}
                />
              </label>
            </div>
            <p className="text-[11px] text-[#6B6258]">
              {isCloudAdmin
                ? 'Live cloud sync is active — every saved change and photo updates on all phones and computers automatically.'
                : 'Sign in with Google above to sync changes across all phones and computers, or use Export / Import.'}
            </p>
          </div>
        </div>

        {/* Slim sticky bottom action bar */}
        <div className="shrink-0 border-t border-[#E4DFD5] bg-white px-4 py-3 sm:px-6">
          {(saveError || authError || cloudError) && (
            <p className="mb-2 break-words border border-[#9A3412]/30 bg-[#FEF2F2] px-3 py-1.5 text-[11px] text-[#7F1D1D]">
              {saveError || authError || cloudError}
            </p>
          )}
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 text-xs">
              {saveNotice ? (
                <span className="inline-flex items-center gap-1 font-medium text-[#8F6517]">
                  <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="truncate">{saveNotice}</span>
                </span>
              ) : (
                <span className="truncate text-[#6B6258]">
                  {isCloudAdmin ? 'Cloud sync ready' : 'Local device only'}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={cloudSyncing}
              onClick={handleSave}
              className="inline-flex min-h-[40px] shrink-0 items-center gap-2 bg-[#141210] px-5 text-xs font-medium tracking-wider uppercase text-[#FAF9F6] transition-colors hover:bg-[#2E2924] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {cloudSyncing ? 'Syncing…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

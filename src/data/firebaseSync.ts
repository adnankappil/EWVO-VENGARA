import {
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Unsubscribe,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../firebase';
import { normalizeSiteContent, sanitizeHeroVideoUrl, type SiteContent } from './boutiqueData';
import { getCachedMedia, removeCachedMedia, setCachedMedia } from './storage';

export const MEDIA_REF_PREFIX = 'media:';
export const MAX_MEDIA_DATA_URL_LENGTH = 600000;
const SITE_CONFIG_PATH = 'site/config';

const SAFE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;

function clampStr(value: string | undefined, maxLen: number, fallback = ''): string {
  const s = typeof value === 'string' ? value : fallback;
  return s.length > maxLen ? s.slice(0, maxLen) : s;
}

export function isMediaRef(url?: string): boolean {
  return typeof url === 'string' && url.startsWith(MEDIA_REF_PREFIX);
}

export function extractMediaId(url?: string): string | null {
  if (!isMediaRef(url)) return null;
  const id = url!.slice(MEDIA_REF_PREFIX.length);
  return SAFE_ID_REGEX.test(id) && id.length <= 128 ? id : null;
}

function generateMediaId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `m_${Date.now()}_${rand}`;
}

function detectMimeType(dataUrl: string): 'image/jpeg' | 'image/png' | 'image/webp' {
  if (dataUrl.startsWith('data:image/png;base64,')) return 'image/png';
  if (dataUrl.startsWith('data:image/webp;base64,')) return 'image/webp';
  return 'image/jpeg';
}

export function collectMediaRefs(content: SiteContent): string[] {
  const refs = new Set<string>();
  const lists = [content.albums, content.rentalItems, content.ornamentItems, content.khazItems];
  for (const list of lists) {
    for (const item of list) {
      const id = extractMediaId(item.imageUrl);
      if (id) refs.add(id);
    }
  }
  return Array.from(refs);
}

export function applyMediaMap(
  config: SiteContent,
  mediaMap: Record<string, string>
): SiteContent {
  const resolveUrl = (url?: string): string | undefined => {
    const id = extractMediaId(url);
    if (!id) return url;
    return mediaMap[id] ?? undefined;
  };

  return {
    ...config,
    albums: config.albums.map((alb) => ({ ...alb, imageUrl: resolveUrl(alb.imageUrl) })),
    rentalItems: config.rentalItems.map((it) => ({ ...it, imageUrl: resolveUrl(it.imageUrl) })),
    ornamentItems: config.ornamentItems.map((it) => ({ ...it, imageUrl: resolveUrl(it.imageUrl) })),
    khazItems: config.khazItems.map((it) => ({ ...it, imageUrl: resolveUrl(it.imageUrl) })),
  };
}

export function rebindKnownMediaRefs(
  content: SiteContent,
  mediaMap: Record<string, string>
): SiteContent {
  const reverse = new Map<string, string>();
  for (const [id, dataUrl] of Object.entries(mediaMap)) {
    reverse.set(dataUrl, `${MEDIA_REF_PREFIX}${id}`);
  }
  const remapUrl = (url?: string): string | undefined => {
    if (!url) return undefined;
    if (isMediaRef(url)) return url;
    return reverse.get(url) ?? url;
  };

  return {
    ...content,
    albums: content.albums.map((alb) => ({ ...alb, imageUrl: remapUrl(alb.imageUrl) })),
    rentalItems: content.rentalItems.map((it) => ({ ...it, imageUrl: remapUrl(it.imageUrl) })),
    ornamentItems: content.ornamentItems.map((it) => ({ ...it, imageUrl: remapUrl(it.imageUrl) })),
    khazItems: content.khazItems.map((it) => ({ ...it, imageUrl: remapUrl(it.imageUrl) })),
  };
}

export function stripResolvedMediaToRefs(content: SiteContent): SiteContent {
  return normalizeSiteContent(content);
}

export async function fetchMissingMedia(
  mediaIds: string[],
  existingMap: Record<string, string>
): Promise<Record<string, string>> {
  const missing = mediaIds.filter((id) => !existingMap[id] && SAFE_ID_REGEX.test(id));
  if (missing.length === 0) return {};

  const resolved: Record<string, string> = {};
  let firstQuotaError: unknown = null;

  await Promise.allSettled(
    missing.map(async (id) => {
      // Check IndexedDB cache first to save Firestore read units and load instantly
      const cached = await getCachedMedia(id);
      if (cached && cached.startsWith('data:image/')) {
        resolved[id] = cached;
        return;
      }

      const path = `media/${id}`;
      try {
        const snap = await getDoc(doc(db, 'media', id));
        if (snap.exists()) {
          const data = snap.data() as { dataUrl?: unknown };
          if (typeof data.dataUrl === 'string' && data.dataUrl.startsWith('data:image/')) {
            resolved[id] = data.dataUrl;
            await setCachedMedia(id, data.dataUrl);
          }
        }
      } catch (error) {
        const msg = error instanceof Error ? error.message : String(error ?? '');
        if (msg.toLowerCase().includes('quota exceeded') && !firstQuotaError) {
          firstQuotaError = error;
        }
        console.error(`Failed to load synced photo (${path}):`, error);
      }
    })
  );

  // If every photo failed specifically because of quota, still surface the error
  if (firstQuotaError && Object.keys(resolved).length === 0) {
    handleFirestoreError(firstQuotaError, OperationType.GET, 'media/*');
  }

  return resolved;
}

export async function uploadMediaToCloud(dataUrl: string, uid: string): Promise<string> {
  if (
    !dataUrl.startsWith('data:image/jpeg;base64,') &&
    !dataUrl.startsWith('data:image/png;base64,') &&
    !dataUrl.startsWith('data:image/webp;base64,')
  ) {
    throw new Error('Unsupported photo format. Please upload a JPG, PNG, or WebP image.');
  }
  if (dataUrl.length > MAX_MEDIA_DATA_URL_LENGTH) {
    throw new Error('Photo is still too large after compression. Please try a smaller image.');
  }

  const mediaId = generateMediaId();
  const mimeType = detectMimeType(dataUrl);
  const path = `media/${mediaId}`;

  try {
    await setDoc(doc(db, 'media', mediaId), {
      dataUrl,
      mimeType,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    await setCachedMedia(mediaId, dataUrl);
    return `${MEDIA_REF_PREFIX}${mediaId}`;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteMediaFromCloud(url?: string): Promise<void> {
  const mediaId = extractMediaId(url);
  if (!mediaId) return;
  try {
    await deleteDoc(doc(db, 'media', mediaId));
    await removeCachedMedia(mediaId);
  } catch {
    // Ignore cleanup errors for already-removed or missing media docs
  }
}

/**
 * Guarantees outgoing /site/config payload matches firebase-blueprint.json
 * and firestore.rules volumetric & structural constraints verbatim.
 */
export function buildCloudSiteConfigPayload(config: SiteContent, uid: string) {
  const cleanUrl = (url?: string): string | undefined => {
    if (!url || typeof url !== 'string') return undefined;
    const trimmed = url.trim();
    if (!trimmed) return undefined;
    // Never store raw base64 blobs inside /site/config (use /media/{mediaId})
    if (trimmed.startsWith('data:')) return undefined;
    return trimmed.slice(0, 500);
  };

  const cleanAlbum = (alb: SiteContent['albums'][number]) => {
    const img = cleanUrl(alb.imageUrl);
    const out: Record<string, string> = {
      id: clampStr(alb.id, 128, `alb-${Date.now()}`),
      title: clampStr(alb.title, 140),
      category: clampStr(alb.category, 40, 'Bridal'),
      season: clampStr(alb.season, 80),
      description: clampStr(alb.description, 600),
      visual: clampStr(alb.visual, 60, 'photo-facade'),
    };
    if (img) out.imageUrl = img;
    return out;
  };

  const cleanCatalogItem = (it: SiteContent['rentalItems'][number]) => {
    const img = cleanUrl(it.imageUrl);
    const out: Record<string, string> = {
      id: clampStr(it.id, 128, `item-${Date.now()}`),
      title: clampStr(it.title, 140),
      category: clampStr(it.category, 60),
      price: clampStr(it.price, 60),
      detail: clampStr(it.detail, 300),
      visual: clampStr(it.visual, 60, 'photo-ivory-gown'),
    };
    if (img) out.imageUrl = img;
    return out;
  };

  const cleanService = (svc: SiteContent['makeoverServices'][number]) => ({
    id: clampStr(svc.id, 128, `ms-${Date.now()}`),
    name: clampStr(svc.name, 140),
    duration: clampStr(svc.duration, 60),
    price: clampStr(svc.price, 60),
    note: clampStr(svc.note, 300),
  });

  const heroVideoUrl = sanitizeHeroVideoUrl(config.heroVideoUrl);

  const payload: Record<string, unknown> = {
    brandTitle: clampStr(config.brandTitle, 80, 'EWVO') || 'EWVO',
    brandSubtitle: clampStr(config.brandSubtitle, 120),
    aboutUs: {
      heading: clampStr(config.aboutUs.heading, 80),
      story: clampStr(config.aboutUs.story, 2000),
      place: clampStr(config.aboutUs.place, 200),
      address: clampStr(config.aboutUs.address, 300),
      locationLabel: clampStr(config.aboutUs.locationLabel, 200),
      weekdayHours: clampStr(config.aboutUs.weekdayHours, 120),
      sundayHours: clampStr(config.aboutUs.sundayHours, 120),
      phone: clampStr(config.aboutUs.phone, 120),
      mapsUrl: clampStr(config.aboutUs.mapsUrl, 500),
      instagramHandle: clampStr(config.aboutUs.instagramHandle, 80),
    },
    sections: {
      rentals: {
        heading: clampStr(config.sections.rentals.heading, 100),
        description: clampStr(config.sections.rentals.description, 1000),
      },
      ornaments: {
        heading: clampStr(config.sections.ornaments.heading, 100),
        description: clampStr(config.sections.ornaments.description, 1000),
      },
      khazMakeover: {
        heading: clampStr(config.sections.khazMakeover.heading, 100),
        description: clampStr(config.sections.khazMakeover.description, 1000),
      },
    },
    albums: config.albums.slice(0, 100).map(cleanAlbum),
    rentalItems: config.rentalItems.slice(0, 100).map(cleanCatalogItem),
    ornamentItems: config.ornamentItems.slice(0, 100).map(cleanCatalogItem),
    khazItems: config.khazItems.slice(0, 100).map(cleanCatalogItem),
    makeoverServices: config.makeoverServices.slice(0, 50).map(cleanService),
    updatedAt: serverTimestamp(),
    updatedBy: uid,
  };
  if (heroVideoUrl) {
    payload.heroVideoUrl = heroVideoUrl;
  }
  return payload;
}

/**
 * Ensures any raw data: image URLs inside content are uploaded to /media/{mediaId}
 * first, then saves the compact /site/config document to Firestore.
 */
export async function saveSiteConfigToCloud(
  rawContent: SiteContent,
  uid: string,
  previousConfig?: SiteContent | null
): Promise<{ cloudConfig: SiteContent; uploadedMedia: Record<string, string> }> {
  const uploadedMedia: Record<string, string> = {};

  const uploadIfDataUrl = async (url?: string): Promise<string | undefined> => {
    if (!url || !url.startsWith('data:image/')) return url;
    const ref = await uploadMediaToCloud(url, uid);
    const id = extractMediaId(ref);
    if (id) uploadedMedia[id] = url;
    return ref;
  };

  const albums = await Promise.all(
    rawContent.albums.map(async (alb) => ({
      ...alb,
      imageUrl: await uploadIfDataUrl(alb.imageUrl),
    }))
  );
  const rentalItems = await Promise.all(
    rawContent.rentalItems.map(async (it) => ({
      ...it,
      imageUrl: await uploadIfDataUrl(it.imageUrl),
    }))
  );
  const ornamentItems = await Promise.all(
    rawContent.ornamentItems.map(async (it) => ({
      ...it,
      imageUrl: await uploadIfDataUrl(it.imageUrl),
    }))
  );
  const khazItems = await Promise.all(
    rawContent.khazItems.map(async (it) => ({
      ...it,
      imageUrl: await uploadIfDataUrl(it.imageUrl),
    }))
  );

  const cloudConfig: SiteContent = {
    ...rawContent,
    albums,
    rentalItems,
    ornamentItems,
    khazItems,
  };

  const payload = buildCloudSiteConfigPayload(cloudConfig, uid);

  try {
    await setDoc(doc(db, 'site', 'config'), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, SITE_CONFIG_PATH);
  }

  // Clean up orphaned media documents that are no longer referenced anywhere
  if (previousConfig) {
    const oldRefs = collectMediaRefs(previousConfig);
    const nextRefs = new Set(collectMediaRefs(cloudConfig));
    const removed = oldRefs.filter((id) => !nextRefs.has(id));
    await Promise.all(removed.map((id) => deleteMediaFromCloud(`${MEDIA_REF_PREFIX}${id}`)));
  }

  return { cloudConfig, uploadedMedia };
}

export function serializeConfigForDiff(config: SiteContent): string {
  return JSON.stringify({
    brandTitle: config.brandTitle,
    brandSubtitle: config.brandSubtitle,
    heroVideoUrl: sanitizeHeroVideoUrl(config.heroVideoUrl) ?? '',
    aboutUs: config.aboutUs,
    sections: config.sections,
    albums: config.albums,
    rentalItems: config.rentalItems,
    ornamentItems: config.ornamentItems,
    khazItems: config.khazItems,
    makeoverServices: config.makeoverServices,
  });
}

export function subscribeCloudConfig(
  onConfig: (config: SiteContent | null) => void,
  onError?: (error: unknown) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'site', 'config'),
    (snapshot) => {
      if (!snapshot.exists()) {
        onConfig(null);
        return;
      }
      onConfig(normalizeSiteContent(snapshot.data() as Partial<SiteContent>));
    },
    (error) => {
      if (onError) {
        onError(error);
        return;
      }
      handleFirestoreError(error, OperationType.GET, SITE_CONFIG_PATH);
    }
  );
}

const ACCESS_ADMINS_PATH = 'access/admins';

export function normalizeEmailList(emails: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of emails) {
    const clean = raw.trim().toLowerCase();
    if (!clean || !clean.includes('@') || clean.length > 160) continue;
    if (seen.has(clean)) continue;
    seen.add(clean);
    out.push(clean);
    if (out.length >= 20) break;
  }
  return out;
}

export async function fetchAllowedAdminEmails(): Promise<string[]> {
  try {
    const snap = await getDoc(doc(db, 'access', 'admins'));
    if (!snap.exists()) return [];
    const data = snap.data() as { allowedEmails?: unknown };
    if (!Array.isArray(data.allowedEmails)) return [];
    return normalizeEmailList(
      data.allowedEmails.filter((item): item is string => typeof item === 'string')
    );
  } catch {
    return [];
  }
}

export async function saveAllowedAdminEmails(emails: string[], uid: string): Promise<string[]> {
  const cleanList = normalizeEmailList(emails);
  try {
    await setDoc(doc(db, 'access', 'admins'), {
      allowedEmails: cleanList,
      updatedAt: serverTimestamp(),
      updatedBy: uid,
    });
    return cleanList;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, ACCESS_ADMINS_PATH);
  }
}


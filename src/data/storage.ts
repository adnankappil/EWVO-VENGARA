import { normalizeSiteContent, saveSiteContent, type SiteContent } from './boutiqueData';

const DB_NAME = 'ewvo_vengara_db';
const DB_VERSION = 1;
const STORE_NAME = 'site';
const CONTENT_KEY = 'content';
const CHANNEL_NAME = 'ewvo_vengara_sync';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !('indexedDB' in window)) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Failed to open IndexedDB'));
  });
}

export async function loadContentFromDb(): Promise<SiteContent | null> {
  try {
    const db = await openDb();
    return await new Promise<SiteContent | null>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(CONTENT_KEY);
      req.onsuccess = () => {
        const result = req.result;
        if (!result || typeof result !== 'object') {
          resolve(null);
          return;
        }
        resolve(normalizeSiteContent(result as Partial<SiteContent>));
      };
      req.onerror = () => reject(req.error ?? new Error('Failed to read IndexedDB'));
      tx.oncomplete = () => db.close();
      tx.onabort = () => db.close();
    });
  } catch {
    return null;
  }
}

export async function saveContentToDb(content: SiteContent): Promise<boolean> {
  try {
    const db = await openDb();
    const ok = await new Promise<boolean>((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(content, CONTENT_KEY);
      req.onsuccess = () => {
        // Wait for transaction completion to guarantee durability
      };
      req.onerror = () => resolve(false);
      tx.oncomplete = () => {
        db.close();
        resolve(true);
      };
      tx.onerror = () => {
        db.close();
        resolve(false);
      };
      tx.onabort = () => {
        db.close();
        resolve(false);
      };
    });

    if (ok) {
      broadcastContentUpdate();
      return true;
    }
  } catch {
    // Fall back to localStorage below if IndexedDB fails
  }

  return saveSiteContent(content);
}

export function broadcastContentUpdate(): void {
  try {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return;
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.postMessage({ type: 'updated', at: Date.now() });
    channel.close();
  } catch {
    // Ignore BroadcastChannel errors
  }
}

export function subscribeContentUpdates(onUpdate: () => void): () => void {
  if (typeof window === 'undefined' || !('BroadcastChannel' in window)) {
    return () => {};
  }
  try {
    const channel = new BroadcastChannel(CHANNEL_NAME);
    channel.onmessage = () => onUpdate();
    return () => channel.close();
  } catch {
    return () => {};
  }
}

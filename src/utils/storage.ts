import type {
  AppSettings,
  LibraryItem,
  ProjectCollection,
  StoryboardProduction,
} from '../types';

const SETTINGS_KEY = 'pixelmind_settings_v1';
const INTRO_KEY = 'pixelmind_intro_completed';
const LEGACY_HISTORY_KEY = 'pixelmind_history_v1';

const DB_NAME = 'pixelmind_studio_db';
const DB_VERSION = 2;
const STORE_LIBRARY = 'library_items';
const STORE_PROJECTS = 'projects';
const STORE_PRODUCTIONS = 'video_productions';

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'dark',
  performanceMode: 'auto',
  animationsEnabled: true,
  backgroundParticles: true,
  language: 'English',
  preferredTextProvider: 'gemini',
  preferredImageProvider: 'gemini-image',
  preferredVideoProvider: 'gemini-video',
};

export function loadIntroCompleted(): boolean {
  try {
    return localStorage.getItem(INTRO_KEY) === 'true';
  } catch {
    return false;
  }
}

export function saveIntroCompleted(done: boolean): void {
  try {
    if (done) {
      localStorage.setItem(INTRO_KEY, 'true');
    } else {
      localStorage.removeItem(INTRO_KEY);
    }
  } catch {
    // Ignore storage failures
  }
}

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_SETTINGS, ...parsed };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures
  }
}

export function resolveEffectiveQuality(mode: AppSettings['performanceMode']): 'high' | 'balanced' | 'low' {
  if (mode === 'high') return 'high';
  if (mode === 'balanced') return 'balanced';
  if (mode === 'low') return 'low';

  if (typeof window === 'undefined') return 'balanced';
  try {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return 'low';

    const cores = navigator.hardwareConcurrency || 4;
    const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 8;
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    let isSoftwareOrIntegrated = false;
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const rendererName = String(
        gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) || ''
      );
      isSoftwareOrIntegrated = /SwiftShader|llvmpipe|softpipe|Intel|UHD|Iris/i.test(rendererName);
      gl.getExtension('WEBGL_lose_context')?.loseContext();
    }

    if (cores <= 2 || mem <= 4) return 'low';
    if (isSoftwareOrIntegrated || mem <= 8) return 'balanced';
    return 'high';
  } catch {
    return 'balanced';
  }
}

function openStudioDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB is unavailable in this browser.'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_LIBRARY)) {
        const store = db.createObjectStore(STORE_LIBRARY, { keyPath: 'id' });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_PROJECTS)) {
        db.createObjectStore(STORE_PROJECTS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PRODUCTIONS)) {
        db.createObjectStore(STORE_PRODUCTIONS, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('Failed to open IndexedDB.'));
  });
}

async function migrateLegacyHistoryIfNeeded(): Promise<void> {
  try {
    const raw = localStorage.getItem(LEGACY_HISTORY_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      localStorage.removeItem(LEGACY_HISTORY_KEY);
      return;
    }

    const db = await openStudioDb();
    const tx = db.transaction(STORE_LIBRARY, 'readwrite');
    const store = tx.objectStore(STORE_LIBRARY);

    for (const old of parsed) {
      if (!old?.id || !old?.analysis) continue;
      const converted: LibraryItem = {
        id: String(old.id),
        type: 'image-to-prompt',
        title: String(old.fileName || 'Migrated Image'),
        createdAt: String(old.createdAt || new Date().toISOString()),
        isFavorite: false,
        thumbnailDataUrl: String(old.thumbnailDataUrl || ''),
        width: Number(old.width || 0),
        height: Number(old.height || 0),
        focusMode: old.focusMode || 'balanced',
        promptText: String(old.analysis.detailedPrompt || ''),
        negativePrompt: String(old.analysis.negativePrompt || ''),
        analysis: {
          detailedPrompt: old.analysis.detailedPrompt || '',
          shortPrompt: old.analysis.shortPrompt || '',
          photorealisticPrompt: old.analysis.detailedPrompt || '',
          cinematicPrompt: old.analysis.detailedPrompt || '',
          render3DPrompt: old.analysis.detailedPrompt || '',
          artisticPrompt: old.analysis.detailedPrompt || '',
          negativePrompt: old.analysis.negativePrompt || '',
          photographyStyle: old.analysis.photographyStyle || '',
          cameraSettings: old.analysis.cameraSettings || '',
          imageDescription: old.analysis.imageDescription || '',
        },
      };
      store.put(converted);
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
    localStorage.removeItem(LEGACY_HISTORY_KEY);
  } catch {
    // Ignore migration errors cleanly
  }
}

export async function getAllLibraryItems(): Promise<LibraryItem[]> {
  await migrateLegacyHistoryIfNeeded();
  try {
    const db = await openStudioDb();
    const tx = db.transaction(STORE_LIBRARY, 'readonly');
    const store = tx.objectStore(STORE_LIBRARY);
    const items = await new Promise<LibraryItem[]>((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as LibraryItem[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function putLibraryItem(item: LibraryItem): Promise<void> {
  const db = await openStudioDb();
  const tx = db.transaction(STORE_LIBRARY, 'readwrite');
  tx.objectStore(STORE_LIBRARY).put(item);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
  await autoCleanupMediaCache();
}

export async function deleteLibraryItemById(id: string): Promise<void> {
  const db = await openStudioDb();
  const tx = db.transaction(STORE_LIBRARY, 'readwrite');
  tx.objectStore(STORE_LIBRARY).delete(id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function clearAllLibraryItems(keepFavorites = false): Promise<void> {
  const db = await openStudioDb();
  const tx = db.transaction(STORE_LIBRARY, 'readwrite');
  const store = tx.objectStore(STORE_LIBRARY);
  if (!keepFavorites) {
    store.clear();
  } else {
    const all = await new Promise<LibraryItem[]>((resolve, reject) => {
      const req = store.getAll();
      req.onsuccess = () => resolve((req.result as LibraryItem[]) || []);
      req.onerror = () => reject(req.error);
    });
    for (const item of all) {
      if (!item.isFavorite) {
        store.delete(item.id);
      }
    }
  }
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getAllProjects(): Promise<ProjectCollection[]> {
  try {
    const db = await openStudioDb();
    const tx = db.transaction(STORE_PROJECTS, 'readonly');
    const items = await new Promise<ProjectCollection[]>((resolve, reject) => {
      const req = tx.objectStore(STORE_PROJECTS).getAll();
      req.onsuccess = () => resolve((req.result as ProjectCollection[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function putProject(project: ProjectCollection): Promise<void> {
  const db = await openStudioDb();
  const tx = db.transaction(STORE_PROJECTS, 'readwrite');
  tx.objectStore(STORE_PROJECTS).put(project);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteProjectById(id: string): Promise<void> {
  const db = await openStudioDb();
  const tx = db.transaction(STORE_PROJECTS, 'readwrite');
  tx.objectStore(STORE_PROJECTS).delete(id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function getAllVideoProductions(): Promise<StoryboardProduction[]> {
  try {
    const db = await openStudioDb();
    if (!db.objectStoreNames.contains(STORE_PRODUCTIONS)) {
      db.close();
      return [];
    }
    const tx = db.transaction(STORE_PRODUCTIONS, 'readonly');
    const items = await new Promise<StoryboardProduction[]>((resolve, reject) => {
      const req = tx.objectStore(STORE_PRODUCTIONS).getAll();
      req.onsuccess = () => resolve((req.result as StoryboardProduction[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return items.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

export async function putVideoProduction(production: StoryboardProduction): Promise<void> {
  const db = await openStudioDb();
  if (!db.objectStoreNames.contains(STORE_PRODUCTIONS)) {
    db.close();
    return;
  }
  const tx = db.transaction(STORE_PRODUCTIONS, 'readwrite');
  tx.objectStore(STORE_PRODUCTIONS).put(production);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function deleteVideoProductionById(id: string): Promise<void> {
  const db = await openStudioDb();
  if (!db.objectStoreNames.contains(STORE_PRODUCTIONS)) {
    db.close();
    return;
  }
  const tx = db.transaction(STORE_PRODUCTIONS, 'readwrite');
  tx.objectStore(STORE_PRODUCTIONS).delete(id);
  await new Promise<void>((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

export async function autoCleanupMediaCache(): Promise<{
  clearedBytes: number;
  trimmedCount: number;
}> {
  let clearedBytes = 0;
  let trimmedCount = 0;
  try {
    const items = await getAllLibraryItems();
    const nonFavoritesWithMedia = items.filter(
      (item) => !item.isFavorite && item.fullMediaDataUrl
    );
    let totalMediaChars = items.reduce(
      (acc, it) => acc + (it.fullMediaDataUrl?.length || 0) + (it.thumbnailDataUrl?.length || 0),
      0
    );

    const db = await openStudioDb();
    const tx = db.transaction(STORE_LIBRARY, 'readwrite');
    const store = tx.objectStore(STORE_LIBRARY);

    for (let i = 0; i < nonFavoritesWithMedia.length; i++) {
      const item = nonFavoritesWithMedia[i];
      if (i >= 20 || totalMediaChars > 35 * 1024 * 1024) {
        const len = item.fullMediaDataUrl?.length || 0;
        totalMediaChars -= len;
        clearedBytes += len;
        trimmedCount += 1;
        store.put({ ...item, fullMediaDataUrl: undefined });
      }
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore cleanup errors
  }
  return { clearedBytes, trimmedCount };
}

export async function clearTemporaryMediaCache(): Promise<number> {
  let clearedCount = 0;
  try {
    const items = await getAllLibraryItems();
    const db = await openStudioDb();
    const tx = db.transaction(STORE_LIBRARY, 'readwrite');
    const store = tx.objectStore(STORE_LIBRARY);

    for (const item of items) {
      if (!item.isFavorite && item.fullMediaDataUrl) {
        store.put({ ...item, fullMediaDataUrl: undefined });
        clearedCount += 1;
      }
    }

    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore
  }
  return clearedCount;
}

export async function estimateStorageStats(): Promise<{
  itemCount: number;
  favoriteCount: number;
  approxMb: number;
}> {
  const items = await getAllLibraryItems();
  const totalBytes = items.reduce((sum, item) => {
    return (
      sum +
      JSON.stringify(item.analysis || '').length +
      JSON.stringify(item.storyboardData || '').length +
      (item.thumbnailDataUrl?.length || 0) +
      (item.fullMediaDataUrl?.length || 0)
    );
  }, 0);
  return {
    itemCount: items.length,
    favoriteCount: items.filter((i) => i.isFavorite).length,
    approxMb: Number((totalBytes / (1024 * 1024)).toFixed(2)),
  };
}

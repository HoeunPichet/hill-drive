import { SAVE_DB_NAME, SAVE_SLOT, SAVE_STORE } from '../shared/config';
import type { SaveData } from '../shared/types';
import { defaultSave, migrateSave } from './schema';

export interface SaveStore {
  load: () => Promise<SaveData>;
  save: (data: SaveData) => Promise<void>;
  readonly available: boolean;
  readonly warning: string | null;
}

export const READ_FAILED_WARNING =
  'Your saved progress could not be read, so this session will not overwrite it. Reload the page to try again.';

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(SAVE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(SAVE_STORE)) {
        db.createObjectStore(SAVE_STORE);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

function idbGet(db: IDBDatabase): Promise<unknown> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SAVE_STORE, 'readonly');
    const store = tx.objectStore(SAVE_STORE);
    const request = store.get(SAVE_SLOT);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB read failed'));
  });
}

function idbPut(db: IDBDatabase, data: SaveData): Promise<void> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(SAVE_STORE, 'readwrite');
    const store = tx.objectStore(SAVE_STORE);
    store.put(data, SAVE_SLOT);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error('IndexedDB write failed'));
    // A quota failure aborts the transaction without firing onerror.
    tx.onabort = () => reject(tx.error ?? new Error('IndexedDB write aborted'));
  });
}

export function createMemoryStore(initial?: SaveData): SaveStore {
  let data = initial ? migrateSave(initial) : defaultSave();
  return {
    available: false,
    warning: 'Progress is stored in memory only and will be lost if this tab closes.',
    async load() {
      return migrateSave(data);
    },
    async save(next) {
      data = migrateSave(next);
    },
  };
}

export async function createSaveStore(): Promise<SaveStore> {
  try {
    if (typeof indexedDB === 'undefined') {
      return createMemoryStore();
    }
    const db = await openDb();
    // Once a read fails, the stored slot is unknown. Writing defaults over it would erase real progress.
    let readFailed = false;
    return {
      get available() {
        return !readFailed;
      },
      get warning() {
        return readFailed ? READ_FAILED_WARNING : null;
      },
      async load() {
        try {
          const raw = await idbGet(db);
          readFailed = false;
          return migrateSave(raw ?? defaultSave());
        } catch {
          readFailed = true;
          return defaultSave();
        }
      },
      async save(data) {
        if (readFailed) return;
        await idbPut(db, migrateSave(data));
      },
    };
  } catch {
    return createMemoryStore();
  }
}

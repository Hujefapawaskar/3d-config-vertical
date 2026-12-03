import { createStore, get, set } from 'idb-keyval';

/**
 * Persistence of the mock backend: a dedicated IndexedDB database standing in for the
 * real backend's database and object storage (saved designs, uploads, PDFs).
 */
const db = createStore('canopy-configurator-mock-backend', 'records');

export type RecordKind = 'configuration' | 'upload' | 'production-document';

export function putRecord<T>(kind: RecordKind, id: string, value: T): Promise<void> {
  return set(`${kind}:${id}`, value, db);
}

export function getRecord<T>(kind: RecordKind, id: string): Promise<T | undefined> {
  return get<T>(`${kind}:${id}`, db);
}

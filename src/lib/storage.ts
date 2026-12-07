// localStorage that never throws: blocked or full storage just means nothing is remembered.

const PREFIX = 'ghumo.v2.';

export function load<T>(key: string, fallback: T, clean: (raw: unknown) => T): T {
  try {
    const raw = localStorage.getItem(PREFIX + key);
    return raw == null ? fallback : clean(JSON.parse(raw));
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(PREFIX + key, JSON.stringify(value));
  } catch {
    /* storage full or blocked */
  }
}

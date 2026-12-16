import { getDatabase, isDatabaseReady } from '../client';

export const settingsRepository = {
  get<T>(key: string, fallback: T): T {
    if (!isDatabaseReady()) return fallback;
    try {
      const db = getDatabase();
      const row = db.getFirstSync<{ value: string }>(
        'SELECT value FROM app_settings WHERE key = ?;',
        [key]
      );
      if (!row) return fallback;
      return JSON.parse(row.value) as T;
    } catch {
      return fallback;
    }
  },

  set<T>(key: string, value: T): void {
    if (!isDatabaseReady()) return;
    try {
      const db = getDatabase();
      const now = new Date().toISOString();
      db.runSync(
        `INSERT INTO app_settings (key, value, updated_at)
         VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at;`,
        [key, JSON.stringify(value), now]
      );
    } catch (err) {
      console.warn(`[settingsRepository] Failed to persist setting "${key}":`, err);
    }
  },

  getAll(): Record<string, unknown> {
    if (!isDatabaseReady()) return {};
    try {
      const db = getDatabase();
      const rows = db.getAllSync<{ key: string; value: string }>(
        'SELECT key, value FROM app_settings;'
      );
      const result: Record<string, unknown> = {};
      for (const row of rows) {
        try {
          result[row.key] = JSON.parse(row.value);
        } catch {
          result[row.key] = row.value;
        }
      }
      return result;
    } catch {
      return {};
    }
  },
};

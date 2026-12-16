import { Migration } from './types';
import { DatabaseAdapter } from '../client';

export const v3SettingsAndValuationFields: Migration = {
  version: 3,
  name: 'settings_and_valuation_fields',
  up: (db: DatabaseAdapter) => {
    db.execSync(`
      CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );
    `);

    const cols = db.getAllSync<{ name: string }>('PRAGMA table_info(valuation_records);');
    const colNames = new Set(cols.map((c) => c.name));

    if (!colNames.has('melt_value')) {
      db.execSync('ALTER TABLE valuation_records ADD COLUMN melt_value REAL;');
    }
    if (!colNames.has('numismatic_premium')) {
      db.execSync('ALTER TABLE valuation_records ADD COLUMN numismatic_premium REAL;');
    }

    db.execSync(`
      CREATE INDEX IF NOT EXISTS idx_identification_specimen
      ON identification_records(specimen_id, created_at DESC);
    `);
  },
};

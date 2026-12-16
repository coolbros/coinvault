import { resetDatabaseForTesting } from '../db/nodeAdapter';
import { getDatabase } from '../db/client';
import { runMigrations, getUserVersion, setUserVersion, MIGRATIONS } from '../db/migrations';

describe('Database Migrations with PRAGMA user_version', () => {
  beforeEach(() => {
    resetDatabaseForTesting();
  });

  it('initializes database to latest migration version', () => {
    const db = getDatabase();
    const currentVersion = getUserVersion(db);
    const expectedLatest = Math.max(...MIGRATIONS.map((m) => m.version));
    expect(currentVersion).toBe(expectedLatest);
    expect(currentVersion).toBeGreaterThanOrEqual(3);
  });

  it('runs migrations incrementally from an older version', () => {
    const db = getDatabase();
    setUserVersion(db, 1);
    expect(getUserVersion(db)).toBe(1);

    const expectedLatest = Math.max(...MIGRATIONS.map((m) => m.version));
    const result = runMigrations(db);
    expect(result.fromVersion).toBe(1);
    expect(result.toVersion).toBe(expectedLatest);
    expect(result.appliedCount).toBe(expectedLatest - 1);
    expect(getUserVersion(db)).toBe(expectedLatest);
  });

  it('is idempotent when already at target version', () => {
    const db = getDatabase();
    const result = runMigrations(db);
    expect(result.appliedCount).toBe(0);
  });

  it('creates composite indexes and v3 settings/valuation columns', () => {
    const db = getDatabase();
    const indexRows = db.getAllSync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'index' AND name = 'idx_valuation_specimen_date_desc';"
    );
    expect(indexRows.length).toBe(1);

    const settingsTable = db.getAllSync<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'app_settings';"
    );
    expect(settingsTable.length).toBe(1);

    const valCols = db.getAllSync<{ name: string }>('PRAGMA table_info(valuation_records);');
    const names = valCols.map((c) => c.name);
    expect(names).toContain('melt_value');
    expect(names).toContain('numismatic_premium');
  });
});

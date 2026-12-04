import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LanguageCode } from '../../src/shared/languages.js';
import type { GuessResult, ProductId } from '../../src/shared/types.js';

const require = createRequire(import.meta.url);

/**
 * Data directory: always <repo>/server/data, whether the code runs from
 * src/ (tsx dev) or dist/server/src/ (compiled build). Never under dist/,
 * so `npm run build` (rm -rf dist) can never wipe the database.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = HERE.includes(`${sep}dist${sep}`)
  ? join(HERE, '..', '..', '..', 'data')
  : join(HERE, '..', 'data');

/**
 * Storage for users, daily plays, purchases and reminder opt-ins.
 *
 * Primary backend: Node's built-in SQLite (node:sqlite). If it cannot be
 * loaded (old Node), falls back to a JSON file store under server/data/.
 * The rest of the server only talks to the `Store` interface.
 */

export interface PlayRow {
  userId: number;
  date: string; // YYYY-MM-DD (UTC)
  /**
   * Language this play is in — a user has one play per (date, lang).
   * Optional only so plays built by older code/tests (pre-i18n) still
   * type-check; missing always means 'fa' (see playLang in game.ts and
   * the store normalizing it to 'fa' on save/read).
   */
  lang?: LanguageCode;
  guesses: GuessResult[];
  won: boolean;
  finished: boolean;
  /** Positions (0-based) revealed by paid hints. */
  hints: number[];
  shared: boolean;
  /** Telegram chat_instance when the game was opened from a group. */
  chatInstance: string | null;
}

export interface PurchaseRow {
  id: number;
  userId: number;
  product: ProductId;
  /** Theme id for product=theme, the date for product=hint, 'restore' otherwise. */
  payload: string;
  status: 'pending' | 'paid' | 'consumed';
  createdAt: string;
}

export interface TodayPlayEntry {
  userId: number;
  firstName: string;
  username: string | null;
  attempts: number;
  won: boolean;
  currentStreak: number;
}

export interface Store {
  upsertUser(user: { id: number; firstName: string; username?: string | null }): void;
  getPlay(userId: number, date: string, lang?: LanguageCode): PlayRow | null;
  savePlay(play: PlayRow): void;
  /** All plays of a user, newest first. */
  getPlays(userId: number, limit?: number): PlayRow[];
  /** Today's plays in one chat (or all chats when chatInstance is null), in one language. */
  getTodayPlays(date: string, chatInstance?: string | null, lang?: LanguageCode): TodayPlayEntry[];
  addPurchase(p: Omit<PurchaseRow, 'id' | 'createdAt'>): number;
  getPurchase(id: number): PurchaseRow | null;
  updatePurchaseStatus(id: number, status: PurchaseRow['status']): void;
  updatePurchase(id: number, patch: Partial<Pick<PurchaseRow, 'status' | 'payload'>>): void;
  findUnusedPurchase(
    userId: number,
    product: ProductId,
    payload: string,
  ): PurchaseRow | null;
  hasTheme(userId: number, themeId: string): boolean;
  setReminder(chatId: number, userId: number, enabled: boolean): void;
  getReminders(): Array<{ chatId: number; userId: number }>;
  /** Dates the user restored with a paid streak restore (treated as won). */
  getRestoredDates(userId: number, lang?: LanguageCode): string[];
  close(): void;
}

// ---------------------------------------------------------------------------
// SQLite backend
// ---------------------------------------------------------------------------

class SqliteStore implements Store {
  private db: import('node:sqlite').DatabaseSync;

  constructor(path: string) {
    // Imported via require so the JSON fallback can take over on old Node.
    const { DatabaseSync } = require('node:sqlite') as typeof import('node:sqlite');
    mkdirSync(dirname(path), { recursive: true });
    this.db = new DatabaseSync(path);
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY,
        first_name TEXT NOT NULL,
        username TEXT,
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS plays (
        user_id INTEGER NOT NULL,
        date TEXT NOT NULL,
        lang TEXT NOT NULL DEFAULT 'fa',
        guesses TEXT NOT NULL DEFAULT '[]',
        won INTEGER NOT NULL DEFAULT 0,
        finished INTEGER NOT NULL DEFAULT 0,
        hints TEXT NOT NULL DEFAULT '[]',
        shared INTEGER NOT NULL DEFAULT 0,
        chat_instance TEXT,
        PRIMARY KEY (user_id, date, lang)
      );
      CREATE TABLE IF NOT EXISTS purchases (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        product TEXT NOT NULL,
        payload TEXT NOT NULL DEFAULT '',
        status TEXT NOT NULL DEFAULT 'pending',
        created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS reminders (
        chat_id INTEGER PRIMARY KEY,
        user_id INTEGER NOT NULL,
        enabled INTEGER NOT NULL DEFAULT 1
      );
    `);
    // Migration: plays created before the i18n pass have no `lang`
    // column and a (user_id, date) primary key. Rebuild the table so
    // old rows become Persian plays under the (user_id, date, lang) key.
    const cols = this.db.prepare('PRAGMA table_info(plays)').all() as Array<{
      name: string;
    }>;
    if (!cols.some((c) => c.name === 'lang')) {
      this.db.exec(`
        CREATE TABLE plays_new (
          user_id INTEGER NOT NULL,
          date TEXT NOT NULL,
          lang TEXT NOT NULL DEFAULT 'fa',
          guesses TEXT NOT NULL DEFAULT '[]',
          won INTEGER NOT NULL DEFAULT 0,
          finished INTEGER NOT NULL DEFAULT 0,
          hints TEXT NOT NULL DEFAULT '[]',
          shared INTEGER NOT NULL DEFAULT 0,
          chat_instance TEXT,
          PRIMARY KEY (user_id, date, lang)
        );
        INSERT INTO plays_new (user_id, date, lang, guesses, won, finished, hints, shared, chat_instance)
          SELECT user_id, date, 'fa', guesses, won, finished, hints, shared, chat_instance FROM plays;
        DROP TABLE plays;
        ALTER TABLE plays_new RENAME TO plays;
      `);
    }
  }

  upsertUser(user: { id: number; firstName: string; username?: string | null }): void {
    this.db
      .prepare(
        `INSERT INTO users (id, first_name, username, created_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET first_name = excluded.first_name,
           username = excluded.username`,
      )
      .run(user.id, user.firstName, user.username ?? null, new Date().toISOString());
  }

  getPlay(userId: number, date: string, lang: LanguageCode = 'fa'): PlayRow | null {
    const row = this.db
      .prepare('SELECT * FROM plays WHERE user_id = ? AND date = ? AND lang = ?')
      .get(userId, date, lang) as Record<string, unknown> | undefined;
    return row ? this.rowToPlay(row) : null;
  }

  savePlay(play: PlayRow): void {
    this.db
      .prepare(
        `INSERT INTO plays (user_id, date, lang, guesses, won, finished, hints, shared, chat_instance)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, date, lang) DO UPDATE SET
           guesses = excluded.guesses, won = excluded.won,
           finished = excluded.finished, hints = excluded.hints,
           shared = excluded.shared, chat_instance = excluded.chat_instance`,
      )
      .run(
        play.userId,
        play.date,
        play.lang ?? 'fa',
        JSON.stringify(play.guesses),
        play.won ? 1 : 0,
        play.finished ? 1 : 0,
        JSON.stringify(play.hints),
        play.shared ? 1 : 0,
        play.chatInstance,
      );
  }

  getPlays(userId: number, limit = 400): PlayRow[] {
    const rows = this.db
      .prepare('SELECT * FROM plays WHERE user_id = ? ORDER BY date DESC LIMIT ?')
      .all(userId, limit) as Array<Record<string, unknown>>;
    return rows.map((r) => this.rowToPlay(r));
  }

  getTodayPlays(date: string, chatInstance?: string | null, lang: LanguageCode = 'fa'): TodayPlayEntry[] {
    const rows = (
      chatInstance
        ? this.db
            .prepare(
              `SELECT p.user_id, u.first_name, u.username, p.guesses, p.won
               FROM plays p JOIN users u ON u.id = p.user_id
               WHERE p.date = ? AND p.lang = ? AND p.chat_instance = ?`,
            )
            .all(date, lang, chatInstance)
        : this.db
            .prepare(
              `SELECT p.user_id, u.first_name, u.username, p.guesses, p.won
               FROM plays p JOIN users u ON u.id = p.user_id
               WHERE p.date = ? AND p.lang = ?`,
            )
            .all(date, lang)
    ) as Array<Record<string, unknown>>;
    return rows.map((r) => ({
      userId: r.user_id as number,
      firstName: r.first_name as string,
      username: (r.username as string | null) ?? null,
      attempts: (JSON.parse(r.guesses as string) as unknown[]).length,
      won: (r.won as number) === 1,
      currentStreak: 0, // filled in by the caller (needs full history)
    }));
  }

  addPurchase(p: Omit<PurchaseRow, 'id' | 'createdAt'>): number {
    const info = this.db
      .prepare(
        'INSERT INTO purchases (user_id, product, payload, status, created_at) VALUES (?, ?, ?, ?, ?)',
      )
      .run(p.userId, p.product, p.payload, p.status, new Date().toISOString());
    return Number(info.lastInsertRowid);
  }

  getPurchase(id: number): PurchaseRow | null {
    const row = this.db.prepare('SELECT * FROM purchases WHERE id = ?').get(id) as
      | Record<string, unknown>
      | undefined;
    return row ? this.rowToPurchase(row) : null;
  }

  updatePurchaseStatus(id: number, status: PurchaseRow['status']): void {
    this.db.prepare('UPDATE purchases SET status = ? WHERE id = ?').run(status, id);
  }

  updatePurchase(id: number, patch: Partial<Pick<PurchaseRow, 'status' | 'payload'>>): void {
    if (patch.status !== undefined && patch.payload !== undefined) {
      this.db
        .prepare('UPDATE purchases SET status = ?, payload = ? WHERE id = ?')
        .run(patch.status, patch.payload, id);
    } else if (patch.status !== undefined) {
      this.updatePurchaseStatus(id, patch.status);
    } else if (patch.payload !== undefined) {
      this.db.prepare('UPDATE purchases SET payload = ? WHERE id = ?').run(patch.payload, id);
    }
  }

  findUnusedPurchase(
    userId: number,
    product: ProductId,
    payload: string,
  ): PurchaseRow | null {
    const row = this.db
      .prepare(
        `SELECT * FROM purchases
         WHERE user_id = ? AND product = ? AND payload = ? AND status = 'paid'
         ORDER BY id ASC LIMIT 1`,
      )
      .get(userId, product, payload) as Record<string, unknown> | undefined;
    return row ? this.rowToPurchase(row) : null;
  }

  hasTheme(userId: number, themeId: string): boolean {
    const row = this.db
      .prepare(
        `SELECT 1 AS ok FROM purchases
         WHERE user_id = ? AND product = 'theme' AND payload = ? AND status IN ('paid', 'consumed')`,
      )
      .get(userId, themeId) as Record<string, unknown> | undefined;
    return Boolean(row);
  }

  setReminder(chatId: number, userId: number, enabled: boolean): void {
    this.db
      .prepare(
        `INSERT INTO reminders (chat_id, user_id, enabled) VALUES (?, ?, ?)
         ON CONFLICT(chat_id) DO UPDATE SET user_id = excluded.user_id, enabled = excluded.enabled`,
      )
      .run(chatId, userId, enabled ? 1 : 0);
  }

  getReminders(): Array<{ chatId: number; userId: number }> {
    const rows = this.db
      .prepare('SELECT chat_id, user_id FROM reminders WHERE enabled = 1')
      .all() as Array<Record<string, unknown>>;
    return rows.map((r) => ({ chatId: r.chat_id as number, userId: r.user_id as number }));
  }

  getRestoredDates(userId: number, lang: LanguageCode = 'fa'): string[] {
    const rows = this.db
      .prepare(
        `SELECT payload FROM purchases
         WHERE user_id = ? AND product = 'streak_restore' AND status = 'consumed'`,
      )
      .all(userId) as Array<Record<string, unknown>>;
    return rows
      .map((r) => r.payload as string)
      .filter((p) => {
        // New restores store "YYYY-MM-DD:lang"; legacy ones store just the
        // date and count as Persian ('fa').
        const parts = p.split(':');
        return parts.length === 1 ? lang === 'fa' : parts[1] === lang;
      })
      .map((p) => p.split(':')[0]);
  }

  close(): void {
    this.db.close();
  }

  private rowToPlay(row: Record<string, unknown>): PlayRow {
    return {
      userId: row.user_id as number,
      date: row.date as string,
      lang: (row.lang as LanguageCode | undefined) ?? 'fa',
      guesses: JSON.parse(row.guesses as string) as GuessResult[],
      won: (row.won as number) === 1,
      finished: (row.finished as number) === 1,
      hints: JSON.parse(row.hints as string) as number[],
      shared: (row.shared as number) === 1,
      chatInstance: (row.chat_instance as string | null) ?? null,
    };
  }

  private rowToPurchase(row: Record<string, unknown>): PurchaseRow {
    return {
      id: row.id as number,
      userId: row.user_id as number,
      product: row.product as ProductId,
      payload: row.payload as string,
      status: row.status as PurchaseRow['status'],
      createdAt: row.created_at as string,
    };
  }
}

// ---------------------------------------------------------------------------
// JSON file backend (fallback when node:sqlite is unavailable)
// ---------------------------------------------------------------------------

interface JsonData {
  users: Record<string, { firstName: string; username: string | null; createdAt: string }>;
  plays: Record<string, PlayRow>;
  purchases: PurchaseRow[];
  reminders: Record<string, { userId: number; enabled: boolean }>;
  nextPurchaseId: number;
}

class JsonStore implements Store {
  private file: string;
  private data: JsonData;

  constructor(file: string) {
    this.file = file;
    mkdirSync(dirname(file), { recursive: true });
    if (existsSync(file)) {
      this.data = JSON.parse(readFileSync(file, 'utf8')) as JsonData;
      // Migration: plays stored before the i18n pass are keyed
      // `userId:date` with no `lang` — they become Persian plays.
      for (const [key, play] of Object.entries(this.data.plays)) {
        if (key.split(':').length === 2) {
          delete this.data.plays[key];
          this.data.plays[`${key}:fa`] = { ...play, lang: 'fa' };
        }
      }
      this.flush();
    } else {
      this.data = { users: {}, plays: {}, purchases: [], reminders: {}, nextPurchaseId: 1 };
      this.flush();
    }
  }

  private flush(): void {
    writeFileSync(this.file, JSON.stringify(this.data, null, 2), 'utf8');
  }

  upsertUser(user: { id: number; firstName: string; username?: string | null }): void {
    this.data.users[String(user.id)] = {
      firstName: user.firstName,
      username: user.username ?? null,
      createdAt: this.data.users[String(user.id)]?.createdAt ?? new Date().toISOString(),
    };
    this.flush();
  }

  getPlay(userId: number, date: string, lang: LanguageCode = 'fa'): PlayRow | null {
    return this.data.plays[`${userId}:${date}:${lang}`] ?? null;
  }

  savePlay(play: PlayRow): void {
    this.data.plays[`${play.userId}:${play.date}:${play.lang ?? 'fa'}`] = {
      ...play,
      lang: play.lang ?? 'fa',
    };
    this.flush();
  }

  getPlays(userId: number, limit = 400): PlayRow[] {
    return Object.values(this.data.plays)
      .filter((p) => p.userId === userId)
      .sort((a, b) => (a.date < b.date ? 1 : -1))
      .slice(0, limit);
  }

  getTodayPlays(date: string, chatInstance?: string | null, lang: LanguageCode = 'fa'): TodayPlayEntry[] {
    return Object.values(this.data.plays)
      .filter(
        (p) =>
          p.date === date &&
          (p.lang ?? 'fa') === lang &&
          (chatInstance ? p.chatInstance === chatInstance : true),
      )
      .map((p) => {
        const u = this.data.users[String(p.userId)];
        return {
          userId: p.userId,
          firstName: u?.firstName ?? '',
          username: u?.username ?? null,
          attempts: p.guesses.length,
          won: p.won,
          currentStreak: 0,
        };
      });
  }

  addPurchase(p: Omit<PurchaseRow, 'id' | 'createdAt'>): number {
    const id = this.data.nextPurchaseId++;
    this.data.purchases.push({ ...p, id, createdAt: new Date().toISOString() });
    this.flush();
    return id;
  }

  getPurchase(id: number): PurchaseRow | null {
    return this.data.purchases.find((p) => p.id === id) ?? null;
  }

  updatePurchaseStatus(id: number, status: PurchaseRow['status']): void {
    const p = this.data.purchases.find((x) => x.id === id);
    if (p) {
      p.status = status;
      this.flush();
    }
  }

  updatePurchase(id: number, patch: Partial<Pick<PurchaseRow, 'status' | 'payload'>>): void {
    const p = this.data.purchases.find((x) => x.id === id);
    if (!p) return;
    if (patch.status !== undefined) p.status = patch.status;
    if (patch.payload !== undefined) p.payload = patch.payload;
    this.flush();
  }

  findUnusedPurchase(
    userId: number,
    product: ProductId,
    payload: string,
  ): PurchaseRow | null {
    return (
      this.data.purchases.find(
        (p) => p.userId === userId && p.product === product && p.payload === payload && p.status === 'paid',
      ) ?? null
    );
  }

  hasTheme(userId: number, themeId: string): boolean {
    return this.data.purchases.some(
      (p) =>
        p.userId === userId &&
        p.product === 'theme' &&
        p.payload === themeId &&
        (p.status === 'paid' || p.status === 'consumed'),
    );
  }

  setReminder(chatId: number, userId: number, enabled: boolean): void {
    this.data.reminders[String(chatId)] = { userId, enabled };
    this.flush();
  }

  getReminders(): Array<{ chatId: number; userId: number }> {
    return Object.entries(this.data.reminders)
      .filter(([, v]) => v.enabled)
      .map(([chatId, v]) => ({ chatId: Number(chatId), userId: v.userId }));
  }

  getRestoredDates(userId: number, lang: LanguageCode = 'fa'): string[] {
    return this.data.purchases
      .filter((p) => p.userId === userId && p.product === 'streak_restore' && p.status === 'consumed')
      .map((p) => p.payload)
      .filter((p) => {
        const parts = p.split(':');
        return parts.length === 1 ? lang === 'fa' : parts[1] === lang;
      })
      .map((p) => p.split(':')[0]);
  }

  close(): void {
    // nothing to close for the JSON backend
  }
}

// ---------------------------------------------------------------------------
// Factory
// ---------------------------------------------------------------------------

export function createStore(dataDir: string = DATA_DIR): Store {
  try {
    // node:sqlite is built into Node >= 22.5 (experimental) / 24 (stable).
    require('node:sqlite');
    return new SqliteStore(join(dataDir, 'kalameh.db'));
  } catch {
    console.warn('[kalameh] node:sqlite unavailable — using JSON file store');
    return new JsonStore(join(dataDir, 'store.json'));
  }
}

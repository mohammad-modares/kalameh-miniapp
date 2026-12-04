import { mkdtempSync, rmSync } from 'node:fs';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { utcDateString } from '../../src/shared/daily.js';
import type { LanguageCode } from '../../src/shared/languages.js';
import type { LetterState } from '../../src/shared/types.js';
import { EN_SOLUTIONS } from '../../src/shared/words/en.js';
import { ES_EXTRA_GUESSES, ES_SOLUTIONS } from '../../src/shared/words/es.js';
import { FA_SOLUTIONS } from '../../src/shared/words/fa.js';
import { WORD_LISTS } from '../../src/shared/words/index.js';
import { createApp } from '../src/app.js';
import type { Config } from '../src/config.js';
import { answerFor, currentStreak, statsFor, submitGuess } from '../src/game.js';
import { createStore, type PlayRow, type Store } from '../src/store.js';

const LANGS: LanguageCode[] = ['fa', 'ar', 'tr', 'es', 'en'];

function winPlay(userId: number, date: string, lang: LanguageCode, attempts = 3): PlayRow {
  const answer = answerFor(date, lang);
  const colors: LetterState[] = ['correct', 'correct', 'correct', 'correct', 'correct'];
  return {
    userId,
    date,
    lang,
    guesses: Array.from({ length: attempts }, () => ({ guess: answer, colors: [...colors] })),
    won: true,
    finished: true,
    hints: [],
    shared: false,
    chatInstance: null,
  };
}

describe('per-language daily words', () => {
  it('is deterministic per (date, lang) and comes from that language list', () => {
    for (const lang of LANGS) {
      for (const date of ['2026-12-04', '2026-12-05', '2026-12-06']) {
        const first = answerFor(date, lang);
        expect(answerFor(date, lang)).toBe(first); // same call twice
        expect(WORD_LISTS[lang].solutions).toContain(first);
      }
    }
    // Persian and English words can never coincide (different scripts) …
    expect(answerFor('2026-12-04', 'fa')).not.toBe(answerFor('2026-12-04', 'en'));
    // … and Arabic vs Persian differ on at least one day in a month.
    const dates = Array.from({ length: 30 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`);
    expect(dates.some((d) => answerFor(d, 'fa') !== answerFor(d, 'ar'))).toBe(true);
  });
});

describe('per-language guesses (store-backed)', () => {
  let dir: string;
  let store: Store;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'kalameh-lang-test-'));
    store = createStore(dir);
  });

  afterEach(() => {
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  it('validates a guess against the requested language dictionary', () => {
    const today = utcDateString();
    const enAnswer = answerFor(today, 'en');
    const faAnswer = answerFor(today, 'fa');
    // An English word is legal in English …
    const enRes = submitGuess(store, 7, enAnswer, null, today, 'en');
    expect('colors' in enRes).toBe(true);
    // … but not in Persian, and vice versa.
    expect(submitGuess(store, 8, enAnswer, null, today, 'fa')).toEqual({
      error: 'not_in_dictionary',
    });
    expect(submitGuess(store, 9, faAnswer, null, today, 'en')).toEqual({
      error: 'not_in_dictionary',
    });
  });

  it('accepts accented Spanish words in canonical form', () => {
    const today = utcDateString();
    const accented = [...ES_SOLUTIONS, ...ES_EXTRA_GUESSES].find((w) =>
      /[áéíóú]/.test(w),
    );
    expect(accented).toBeDefined();
    // 'árbol' and 'arbol' are the same guess after normalization.
    const first = submitGuess(store, 7, accented!, null, today, 'es');
    expect('colors' in first).toBe(true);
    const stripped = accented!.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    expect(submitGuess(store, 7, stripped, null, today, 'es')).toEqual({
      error: 'duplicate_guess',
    });
  });

  it('keeps one play per (user, date, lang)', () => {
    const today = utcDateString();
    const faWrong = FA_SOLUTIONS.find((w) => w !== answerFor(today, 'fa')) ?? 'مدرسه';
    const enWrong = EN_SOLUTIONS.find((w) => w !== answerFor(today, 'en')) ?? 'apple';
    expect('colors' in submitGuess(store, 7, faWrong, null, today, 'fa')).toBe(true);
    expect('colors' in submitGuess(store, 7, enWrong, null, today, 'en')).toBe(true);
    expect(store.getPlay(7, today, 'fa')?.guesses).toHaveLength(1);
    expect(store.getPlay(7, today, 'en')?.guesses).toHaveLength(1);
    // No lang = Persian, as before.
    expect(store.getPlay(7, today)?.guesses).toHaveLength(1);
  });

  it('keeps stats and streaks separate per language', () => {
    store.savePlay(winPlay(7, '2026-12-01', 'en'));
    store.savePlay(winPlay(7, '2026-12-02', 'en'));
    expect(currentStreak(store, 7, '2026-12-02', 'en')).toBe(2);
    expect(currentStreak(store, 7, '2026-12-02', 'fa')).toBe(0);
    expect(statsFor(store, 7, 'en').played).toBe(2);
    expect(statsFor(store, 7, 'fa').played).toBe(0);
  });

  it('treats plays saved without lang as Persian (backward compat)', () => {
    const legacy = winPlay(7, '2026-12-01', 'fa');
    delete legacy.lang;
    store.savePlay(legacy);
    expect(statsFor(store, 7, 'fa').played).toBe(1);
    expect(statsFor(store, 7, 'en').played).toBe(0);
    expect(store.getPlay(7, '2026-12-01', 'fa')).not.toBeNull();
    expect(store.getPlay(7, '2026-12-01', 'en')).toBeNull();
  });
});

describe('lang parameter on the HTTP API', () => {
  let dir: string;
  let store: Store;
  let base: string;
  let server: Server;

  const testConfig: Config = {
    port: 0,
    botToken: '',
    publicUrl: 'http://localhost:3000',
    corsOrigins: [],
    adminUserIds: [],
    devBypassAuth: true,
    webhookSecret: '',
    reminderHourUtc: 6,
    runBot: false,
    webAppUrl: 'http://localhost:3000',
  };

  beforeEach(async () => {
    dir = mkdtempSync(join(tmpdir(), 'kalameh-lang-http-'));
    store = createStore(dir);
    const app = createApp(testConfig, store);
    server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterEach(async () => {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    store.close();
    rmSync(dir, { recursive: true, force: true });
  });

  async function call(path: string, init?: RequestInit) {
    const res = await fetch(`${base}${path}`, init);
    return { status: res.status, body: (await res.json()) as Record<string, unknown> };
  }

  it('GET /api/today echoes the resolved lang; unknown lang falls back to fa', async () => {
    expect((await call('/api/today?lang=en')).body.lang).toBe('en');
    expect((await call('/api/today?lang=en-US')).body.lang).toBe('en');
    expect((await call('/api/today?lang=xx')).body.lang).toBe('fa');
    expect((await call('/api/today')).body.lang).toBe('fa');
  });

  it('POST /api/guess honors lang', async () => {
    const today = utcDateString();
    const enAnswer = answerFor(today, 'en');
    const faAnswer = answerFor(today, 'fa');
    const win = await call('/api/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guess: enAnswer, lang: 'en' }),
    });
    expect(win.status).toBe(200);
    expect((win.body.state as Record<string, unknown>).status).toBe('won');
    expect((win.body.state as Record<string, unknown>).lang).toBe('en');
    // The Persian answer is not a legal English guess.
    const bad = await call('/api/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guess: faAnswer, lang: 'en' }),
    });
    expect(bad.status).toBe(400);
    expect(bad.body.error).toBe('not_in_dictionary');
  });

  it('stats and leaderboard are separated by lang', async () => {
    const today = utcDateString();
    const esWrong = ES_SOLUTIONS.find((w) => w !== answerFor(today, 'es')) ?? 'mesas';
    const guess = await call('/api/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guess: esWrong, lang: 'es' }),
    });
    expect(guess.status).toBe(200);

    const esStats = await call('/api/stats?lang=es');
    expect(esStats.body.played).toBe(1);
    const faStats = await call('/api/stats?lang=fa');
    expect(faStats.body.played).toBe(0);

    const esBoard = await call('/api/leaderboard?lang=es');
    const esEntries = esBoard.body.entries as Array<Record<string, unknown>>;
    expect(esEntries).toHaveLength(1);
    expect(esEntries[0].userId).toBe(1);
    expect(esEntries[0].todayAttempts).toBe(1);
    const faBoard = await call('/api/leaderboard?lang=fa');
    expect(faBoard.body.entries).toEqual([]);
  });

  it('GET /api/today returns the saved state for that lang only', async () => {
    const today = utcDateString();
    const trWrong = WORD_LISTS.tr.solutions.find((w) => w !== answerFor(today, 'tr')) ?? 'kitap';
    await call('/api/guess', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ guess: trWrong, lang: 'tr' }),
    });
    const trToday = await call('/api/today?lang=tr');
    expect(trToday.body.played).toBe(true);
    expect((trToday.body.state as Record<string, unknown>).lang).toBe('tr');
    const faToday = await call('/api/today?lang=fa');
    expect(faToday.body.played).toBe(false);
    expect(faToday.body.state).toBeUndefined();
  });
});

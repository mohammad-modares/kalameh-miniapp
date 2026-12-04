import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { computeInitDataHash, validateInitData } from '../src/auth.js';

const BOT_TOKEN = '123456:ABC-DEF1234ghIkl-zyx57W2v1u123ew11';

/**
 * Independent implementation of Telegram's algorithm, written directly in
 * this test file (not reusing src/auth.ts), so the test is not circular.
 */
function independentHash(initData: string, token: string): string {
  const params = new URLSearchParams(initData);
  const pairs: Array<[string, string]> = [];
  for (const [k, v] of params.entries()) {
    if (k === 'hash') continue;
    pairs.push([k, v]);
  }
  pairs.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
  const dcs = pairs.map(([k, v]) => `${k}=${v}`).join('\n');
  const secret = createHmac('sha256', 'WebAppData').update(token, 'utf8').digest();
  return createHmac('sha256', secret).update(dcs, 'utf8').digest('hex');
}

function makeInitData(authDate: number, userId = 279058397): string {
  const params = new URLSearchParams({
    query_id: 'AAHdF6IQAAAAAN0XohDhrOrc',
    user: JSON.stringify({
      id: userId,
      first_name: 'Vladislav',
      last_name: 'Kibenko',
      username: 'vdkfrost',
      language_code: 'ru',
      is_premium: true,
    }),
    auth_date: String(authDate),
  });
  const raw = params.toString();
  const hash = independentHash(raw, BOT_TOKEN);
  return `${raw}&hash=${hash}`;
}

describe('initData validation', () => {
  it('matches the independently computed hash for the known vector', () => {
    // Known vector (Telegram docs example, auth_date 1662771648):
    // hash 7a789370203900df724df4b8b4945aaefb7ce5898c70be807cf76c2426ffec49
    const initData =
      'query_id=AAHdF6IQAAAAAN0XohDhrOrc&user=%7B%22id%22%3A279058397%2C%22first_name%22%3A%22Vladislav%22%2C%22last_name%22%3A%22Kibenko%22%2C%22username%22%3A%22vdkfrost%22%2C%22language_code%22%3A%22ru%22%2C%22is_premium%22%3Atrue%7D&auth_date=1662771648';
    expect(computeInitDataHash(initData, BOT_TOKEN)).toBe(
      '7a789370203900df724df4b8b4945aaefb7ce5898c70be807cf76c2426ffec49',
    );
  });

  it('accepts a fresh, correctly signed initData', () => {
    const authDate = Math.floor(Date.now() / 1000);
    const valid = validateInitData(makeInitData(authDate), BOT_TOKEN);
    expect(valid).not.toBeNull();
    expect(valid?.user.id).toBe(279058397);
    expect(valid?.user.firstName).toBe('Vladislav');
    expect(valid?.user.username).toBe('vdkfrost');
  });

  it('rejects a tampered initData (user id changed after signing)', () => {
    const authDate = Math.floor(Date.now() / 1000);
    const tampered = makeInitData(authDate, 999999999).replace('999999999', '111111111');
    expect(validateInitData(tampered, BOT_TOKEN)).toBeNull();
  });

  it('rejects a wrong bot token', () => {
    const authDate = Math.floor(Date.now() / 1000);
    expect(validateInitData(makeInitData(authDate), '000000:WRONG')).toBeNull();
  });

  it('rejects missing hash and stale auth_date', () => {
    const authDate = Math.floor(Date.now() / 1000);
    const noHash = makeInitData(authDate).split('&hash=')[0];
    expect(validateInitData(noHash, BOT_TOKEN)).toBeNull();
    const stale = makeInitData(authDate - 90_000); // 25h ago
    expect(validateInitData(stale, BOT_TOKEN)).toBeNull();
  });
});

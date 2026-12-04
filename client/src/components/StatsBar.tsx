import { fmt, type UiStrings } from '../i18n';
import { formatCountdown, toDigits } from '../lib/format';
import type { LanguageCode } from '../../../src/shared/languages.js';
import { PRICES } from '../../../src/shared/pricing.js';
import type { StatsResponse } from '../../../src/shared/types.js';

interface StatsBarProps {
  stats: StatsResponse | null;
  countdownMs: number;
  onRestoreStreak: () => void;
  restoring: boolean;
  strings: UiStrings;
  lang: LanguageCode;
}

export default function StatsBar({
  stats,
  countdownMs,
  onRestoreStreak,
  restoring,
  strings,
  lang,
}: StatsBarProps): React.ReactElement {
  const showRestore = stats !== null && stats.currentStreak === 0 && stats.maxStreak > 0;

  return (
    <section className="stats-bar" aria-label={strings.statsLabel}>
      <div className="stat">
        <span className="stat-value">
          {stats ? `🔥 ${toDigits(stats.currentStreak, lang)}` : '—'}
        </span>
        <span className="stat-label">{strings.streakLabel}</span>
      </div>
      <div className="stat">
        <span className="stat-value">{stats ? toDigits(stats.played, lang) : '—'}</span>
        <span className="stat-label">{strings.playedLabel}</span>
      </div>
      <div className="stat">
        <span className="stat-value">
          {stats ? `${toDigits(stats.winPct, lang)}${strings.percentSign}` : '—'}
        </span>
        <span className="stat-label">{strings.winLabel}</span>
      </div>
      <div className="stat">
        <span className="stat-value">⏳ {formatCountdown(countdownMs, lang)}</span>
        <span className="stat-label">{strings.nextWordLabel}</span>
      </div>
      {showRestore && (
        <button
          type="button"
          className="restore-btn"
          onClick={onRestoreStreak}
          disabled={restoring}
        >
          {restoring
            ? strings.paying
            : fmt(strings.restoreStreak, {
                n: toDigits(PRICES.streak_restore, lang),
              })}
        </button>
      )}
    </section>
  );
}

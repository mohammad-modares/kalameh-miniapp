import { formatCountdown, toFaDigits } from '../lib/format';
import { PRICES } from '../../../src/shared/pricing.js';
import type { StatsResponse } from '../../../src/shared/types.js';

interface StatsBarProps {
  stats: StatsResponse | null;
  countdownMs: number;
  onRestoreStreak: () => void;
  restoring: boolean;
}

export default function StatsBar({
  stats,
  countdownMs,
  onRestoreStreak,
  restoring,
}: StatsBarProps): React.ReactElement {
  const showRestore = stats !== null && stats.currentStreak === 0 && stats.maxStreak > 0;

  return (
    <section className="stats-bar" aria-label="آمار">
      <div className="stat">
        <span className="stat-value">
          {stats ? `🔥 ${toFaDigits(stats.currentStreak)}` : '—'}
        </span>
        <span className="stat-label">رکورد روزها</span>
      </div>
      <div className="stat">
        <span className="stat-value">{stats ? toFaDigits(stats.played) : '—'}</span>
        <span className="stat-label">بازی‌ها</span>
      </div>
      <div className="stat">
        <span className="stat-value">
          {stats ? `${toFaDigits(stats.winPct)}٪` : '—'}
        </span>
        <span className="stat-label">برد</span>
      </div>
      <div className="stat">
        <span className="stat-value">⏳ {formatCountdown(countdownMs)}</span>
        <span className="stat-label">کلمه‌ی بعد</span>
      </div>
      {showRestore && (
        <button
          type="button"
          className="restore-btn"
          onClick={onRestoreStreak}
          disabled={restoring}
        >
          {restoring
            ? 'در حال پرداخت…'
            : `بازگردانی رکورد — ${toFaDigits(PRICES.streak_restore)} ستاره`}
        </button>
      )}
    </section>
  );
}

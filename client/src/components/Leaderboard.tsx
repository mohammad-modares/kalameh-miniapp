import { toFaDigits } from '../lib/format';
import type { LeaderboardResponse } from '../../../src/shared/types.js';

interface LeaderboardProps {
  data: LeaderboardResponse | null;
  loading: boolean;
}

export default function Leaderboard({ data, loading }: LeaderboardProps): React.ReactElement {
  if (loading && !data) {
    return (
      <section className="leaderboard" aria-label="جدول امتیاز گروه">
        <h2>🏆 جدول امتیاز گروه</h2>
        <p className="muted">در حال بارگذاری…</p>
      </section>
    );
  }

  if (!data || data.entries.length === 0) {
    return (
      <section className="leaderboard" aria-label="جدول امتیاز گروه">
        <h2>🏆 جدول امتیاز گروه</h2>
        <p className="muted">هنوز کسی در این گروه بازی نکرده است — اولین نفر باشید!</p>
      </section>
    );
  }

  return (
    <section className="leaderboard" aria-label="جدول امتیاز گروه">
      <h2>🏆 جدول امتیاز گروه</h2>
      <ol className="leaderboard-list">
        {data.entries.slice(0, 10).map((entry, index) => {
          const isMe = entry.userId === data.meUserId;
          return (
            <li
              key={entry.userId}
              className={`leaderboard-row${isMe ? ' leaderboard-me' : ''}`}
            >
              <span className="leaderboard-rank">{toFaDigits(index + 1)}</span>
              <span className="leaderboard-name">
                {entry.firstName}
                {entry.username ? ` (@${entry.username})` : ''}
                {isMe ? ' ← شما' : ''}
              </span>
              <span className="leaderboard-today">
                {entry.todayWon
                  ? `✅ ${toFaDigits(entry.todayAttempts ?? 0)}/۶`
                  : entry.todayAttempts !== null
                    ? `${toFaDigits(entry.todayAttempts)}/۶`
                    : '—'}
              </span>
              <span className="leaderboard-stats">
                🔥 {toFaDigits(entry.currentStreak)} · 🏆 {toFaDigits(entry.wins)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

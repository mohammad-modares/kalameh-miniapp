import type { UiStrings } from '../i18n';
import { toDigits } from '../lib/format';
import type { LanguageCode } from '../../../src/shared/languages.js';
import type { LeaderboardResponse } from '../../../src/shared/types.js';

interface LeaderboardProps {
  data: LeaderboardResponse | null;
  loading: boolean;
  strings: UiStrings;
  lang: LanguageCode;
}

export default function Leaderboard({
  data,
  loading,
  strings,
  lang,
}: LeaderboardProps): React.ReactElement {
  if (loading && !data) {
    return (
      <section className="leaderboard" aria-label={strings.leaderboardTitle}>
        <h2>{strings.leaderboardTitle}</h2>
        <p className="muted">{strings.leaderboardLoading}</p>
      </section>
    );
  }

  if (!data || data.entries.length === 0) {
    return (
      <section className="leaderboard" aria-label={strings.leaderboardTitle}>
        <h2>{strings.leaderboardTitle}</h2>
        <p className="muted">{strings.leaderboardEmpty}</p>
      </section>
    );
  }

  return (
    <section className="leaderboard" aria-label={strings.leaderboardTitle}>
      <h2>{strings.leaderboardTitle}</h2>
      <ol className="leaderboard-list">
        {data.entries.slice(0, 10).map((entry, index) => {
          const isMe = entry.userId === data.meUserId;
          return (
            <li
              key={entry.userId}
              className={`leaderboard-row${isMe ? ' leaderboard-me' : ''}`}
            >
              <span className="leaderboard-rank">{toDigits(index + 1, lang)}</span>
              <span className="leaderboard-name">
                {entry.firstName}
                {entry.username ? ` (@${entry.username})` : ''}
                {isMe ? ` ${strings.leaderboardYou}` : ''}
              </span>
              <span className="leaderboard-today">
                {entry.todayWon
                  ? `✅ ${toDigits(entry.todayAttempts ?? 0, lang)}/${toDigits(6, lang)}`
                  : entry.todayAttempts !== null
                    ? `${toDigits(entry.todayAttempts, lang)}/${toDigits(6, lang)}`
                    : '—'}
              </span>
              <span className="leaderboard-stats">
                🔥 {toDigits(entry.currentStreak, lang)} · 🏆{' '}
                {toDigits(entry.wins, lang)}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

import { toDigits } from '../lib/format';
import type { UiStrings } from '../i18n';
import type { LanguageCode } from '../../../src/shared/languages.js';
import type { GameStatus } from '../../../src/shared/types.js';

interface EndScreenProps {
  status: Extract<GameStatus, 'won' | 'lost'>;
  /** Current streak, when stats have loaded; hidden otherwise. */
  streak: number | null;
  strings: UiStrings;
  lang: LanguageCode;
  onShare: () => void;
}

/**
 * Win/lose end screen, shown when the game ends instead of only a
 * toast: the day's result, the current streak, and a prominent share
 * button. The answer itself stays on the board just above (Board's
 * answer line), so it is not repeated here.
 */
export default function EndScreen({
  status,
  streak,
  strings,
  lang,
  onShare,
}: EndScreenProps): React.ReactElement {
  return (
    <section className="end-screen" data-testid="end-screen">
      <h2 className="end-title">
        {status === 'won' ? strings.wonToast : strings.lostToast}
      </h2>
      {streak !== null && (
        <p className="end-streak">
          🔥 {toDigits(streak, lang)} {strings.streakLabel}
        </p>
      )}
      <button
        type="button"
        className="action-btn share-btn end-share"
        onClick={onShare}
      >
        {strings.shareButton}
      </button>
    </section>
  );
}

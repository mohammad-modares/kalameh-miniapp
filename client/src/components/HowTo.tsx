import type { UiStrings } from '../i18n';
import { lettersFor } from '../lib/game-utils';
import type { LanguageCode } from '../../../src/shared/languages.js';
import type { LetterState } from '../../../src/shared/types.js';

interface HowToProps {
  open: boolean;
  onClose: () => void;
  strings: UiStrings;
  lang: LanguageCode;
}

interface ExampleRow {
  state: LetterState;
  label: string;
}

/**
 * First-visit how-to overlay: short and visual, with one example row
 * per color (green = right letter in the right place, yellow = right
 * letter in the wrong place, gray = letter not in the word). Each row
 * shows a single sample letter in a colored tile so no real word is
 * ever hinted at — the example must never be able to match the answer.
 */
export default function HowTo({ open, onClose, strings, lang }: HowToProps): React.ReactElement | null {
  if (!open) return null;

  const sample = lettersFor(lang)[2] ?? lettersFor(lang)[0] ?? '?';
  const examples: ExampleRow[] = [
    { state: 'correct', label: strings.howToCorrect },
    { state: 'present', label: strings.howToPresent },
    { state: 'absent', label: strings.howToAbsent },
  ];

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        className="modal howto-modal"
        role="dialog"
        aria-label={strings.howToTitle}
        data-testid="how-to-overlay"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{strings.howToTitle}</h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label={strings.closeLabel}
          >
            ✕
          </button>
        </div>
        <p className="howto-intro">{strings.howToIntro}</p>
        <div className="howto-examples">
          {examples.map((ex) => (
            <div key={ex.state} className="howto-row">
              <div className="howto-tiles" aria-hidden="true">
                <span className={`howto-tile howto-tile-${ex.state}`}>{sample}</span>
                <span className="howto-tile" />
                <span className="howto-tile" />
                <span className="howto-tile" />
                <span className="howto-tile" />
              </div>
              <span className="howto-label">{ex.label}</span>
            </div>
          ))}
        </div>
        <button
          type="button"
          className="action-btn share-btn howto-close-btn"
          onClick={onClose}
        >
          {strings.closeLabel}
        </button>
      </div>
    </div>
  );
}

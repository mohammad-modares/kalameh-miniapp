import { FA_LETTERS } from '../lib/game-utils';
import type { LetterState } from '../../../src/shared/types.js';

interface KeyboardProps {
  letterStates: Record<string, LetterState>;
  onLetter: (letter: string) => void;
  onEnter: () => void;
  onBackspace: () => void;
  disabled: boolean;
  /** A guess is in flight: the submit key shows a sending state. */
  submitting?: boolean;
}

/** Keyboard rows follow the FA_LETTERS order from shared/normalize.ts. */
const ROWS: string[][] = [
  [...FA_LETTERS.slice(0, 11)],
  [...FA_LETTERS.slice(11, 22)],
  [...FA_LETTERS.slice(22)],
];

export default function Keyboard({
  letterStates,
  onLetter,
  onEnter,
  onBackspace,
  disabled,
  submitting = false,
}: KeyboardProps): React.ReactElement {
  return (
    <div className="keyboard" aria-label="صفحه‌کلید فارسی">
      {ROWS.map((row, rowIndex) => (
        <div key={rowIndex} className="keyboard-row">
          {rowIndex === ROWS.length - 1 && (
            <button
              type="button"
              className="key key-wide"
              onClick={onEnter}
              disabled={disabled}
              aria-label="ثبت حدس"
            >
              {submitting ? '…' : 'ثبت'}
            </button>
          )}
          {row.map((letter) => {
            const state = letterStates[letter];
            return (
              <button
                key={letter}
                type="button"
                className={`key${state ? ` key-${state}` : ''}`}
                onClick={() => onLetter(letter)}
                disabled={disabled}
                aria-label={`حرف ${letter}`}
              >
                {letter}
              </button>
            );
          })}
          {rowIndex === ROWS.length - 1 && (
            <button
              type="button"
              className="key key-wide"
              onClick={onBackspace}
              disabled={disabled}
              aria-label="پاک کردن حرف"
            >
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

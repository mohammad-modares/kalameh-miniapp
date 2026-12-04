import { fmt, type UiStrings } from '../i18n';
import type { LetterState } from '../../../src/shared/types.js';

interface KeyboardProps {
  /** Per-language rows (KEYBOARD_ROWS[lang]); submit/backspace wrap the last row. */
  rows: string[][];
  strings: UiStrings;
  letterStates: Record<string, LetterState>;
  onLetter: (letter: string) => void;
  onEnter: () => void;
  onBackspace: () => void;
  disabled: boolean;
  /** A guess is in flight: the submit key shows a sending state. */
  submitting?: boolean;
}

export default function Keyboard({
  rows,
  strings,
  letterStates,
  onLetter,
  onEnter,
  onBackspace,
  disabled,
  submitting = false,
}: KeyboardProps): React.ReactElement {
  return (
    <div className="keyboard" aria-label={strings.keyboardLabel}>
      {rows.map((row, rowIndex) => (
        <div key={rowIndex} className="keyboard-row">
          {rowIndex === rows.length - 1 && (
            <button
              type="button"
              className="key key-wide"
              onClick={onEnter}
              disabled={disabled}
              aria-label={strings.submitLabel}
            >
              {submitting ? '…' : strings.submit}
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
                aria-label={fmt(strings.letterKeyLabel, { letter })}
              >
                {letter}
              </button>
            );
          })}
          {rowIndex === rows.length - 1 && (
            <button
              type="button"
              className="key key-wide"
              onClick={onBackspace}
              disabled={disabled}
              aria-label={strings.backspaceLabel}
            >
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  );
}

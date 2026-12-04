import type { CSSProperties } from 'react';
import type { UiStrings } from '../i18n';
import { lettersOf } from '../lib/game-utils';
import type { LanguageCode } from '../../../src/shared/languages.js';
import type { GameStatus, GuessResult, LetterState } from '../../../src/shared/types.js';

export interface Hint {
  letter: string;
  position: number;
}

interface BoardProps {
  guesses: GuessResult[];
  /** Current in-progress guess; null = empty slot. */
  currentSlots: Array<string | null>;
  hint: Hint | null;
  wordLength: number;
  maxAttempts: number;
  status: GameStatus;
  answer?: string;
  /** Toggled to re-trigger the shake animation on the current row. */
  shake: boolean;
  strings: UiStrings;
  lang: LanguageCode;
}

type TileKind = LetterState | 'filled' | 'empty' | 'hint';

function tileClass(kind: TileKind): string {
  return `tile tile-${kind}`;
}

export default function Board({
  guesses,
  currentSlots,
  hint,
  wordLength,
  maxAttempts,
  status,
  answer,
  shake,
  strings,
  lang,
}: BoardProps): React.ReactElement {
  const rows: React.ReactElement[] = [];

  for (let r = 0; r < maxAttempts; r++) {
    const submitted = guesses[r];
    const isCurrentRow = r === guesses.length && status === 'playing';
    const tiles: React.ReactElement[] = [];

    for (let c = 0; c < wordLength; c++) {
      let kind: TileKind = 'empty';
      let letter = '';
      let revealed = false;

      if (submitted) {
        kind = submitted.colors[c];
        letter = lettersOf(submitted.guess, lang)[c] ?? '';
        revealed = true;
      } else if (isCurrentRow) {
        if (hint && hint.position === c) {
          kind = 'hint';
          letter = hint.letter;
        } else if (currentSlots[c]) {
          kind = 'filled';
          letter = currentSlots[c] as string;
        }
      }

      const style = { '--i': c } as CSSProperties;
      tiles.push(
        <div
          key={c}
          className={`${tileClass(kind)}${revealed ? ' revealed' : ''}`}
          style={style}
        >
          {letter}
        </div>,
      );
    }

    rows.push(
      <div
        key={r}
        className={`board-row${isCurrentRow ? ' board-row-current' : ''}${isCurrentRow && shake ? ' shake' : ''}`}
      >
        {tiles}
      </div>,
    );
  }

  return (
    <div className="board" role="grid" aria-label={strings.boardLabel}>
      {rows}
      {status !== 'playing' && answer && (
        <p className="answer-line">
          {status === 'won' ? strings.answerWon : strings.answerLost}
          <strong>{answer}</strong>
        </p>
      )}
    </div>
  );
}

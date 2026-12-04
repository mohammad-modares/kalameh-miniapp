import type { CSSProperties } from 'react';
import { lettersOf } from '../lib/game-utils';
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
        letter = lettersOf(submitted.guess)[c] ?? '';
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
      <div key={r} className={`board-row${isCurrentRow && shake ? ' shake' : ''}`}>
        {tiles}
      </div>,
    );
  }

  return (
    <div className="board" role="grid" aria-label="صفحه‌ی بازی">
      {rows}
      {status !== 'playing' && answer && (
        <p className="answer-line">
          {status === 'won' ? '🎉 آفرین! کلمه‌ی امروز: ' : 'کلمه‌ی امروز: '}
          <strong>{answer}</strong>
        </p>
      )}
    </div>
  );
}

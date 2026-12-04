import { fmt, themeDisplayName, type UiStrings } from '../i18n';
import { toDigits } from '../lib/format';
import { LANGUAGES, type LanguageCode } from '../../../src/shared/languages.js';
import type { ThemeDef } from '../../../src/shared/types.js';

interface ThemePickerProps {
  open: boolean;
  themes: ThemeDef[];
  owned: string[];
  activeId: string;
  purchasingId: string | null;
  onApply: (id: string) => void;
  onPurchase: (id: string) => void;
  onClose: () => void;
  strings: UiStrings;
  lang: LanguageCode;
  onLanguageChange: (lang: LanguageCode) => void;
}

export default function ThemePicker({
  open,
  themes,
  owned,
  activeId,
  purchasingId,
  onApply,
  onPurchase,
  onClose,
  strings,
  lang,
  onLanguageChange,
}: ThemePickerProps): React.ReactElement | null {
  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-label={strings.themesTitle}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>{strings.themesTitle}</h2>
          <button
            type="button"
            className="modal-close"
            onClick={onClose}
            aria-label={strings.closeLabel}
          >
            ✕
          </button>
        </div>
        <section className="language-section" aria-label={strings.languageLabel}>
          <h3>{strings.languageLabel}</h3>
          <div className="language-list">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                className={`language-btn${l.code === lang ? ' language-active' : ''}`}
                onClick={() => onLanguageChange(l.code)}
                aria-pressed={l.code === lang}
              >
                {l.name}
              </button>
            ))}
          </div>
        </section>
        <ul className="theme-list">
          {themes.map((theme) => {
            const isOwned = theme.free || owned.includes(theme.id);
            const isActive = theme.id === activeId;
            const isPurchasing = purchasingId === theme.id;
            return (
              <li key={theme.id} className={`theme-item${isActive ? ' theme-active' : ''}`}>
                <div className="theme-swatches" aria-hidden="true">
                  <span style={{ background: theme.colors.background }} />
                  <span style={{ background: theme.colors.correct }} />
                  <span style={{ background: theme.colors.present }} />
                  <span style={{ background: theme.colors.accent }} />
                </div>
                <div className="theme-info">
                  <span className="theme-name">{themeDisplayName(theme, lang)}</span>
                  <span className="theme-price">
                    {theme.free
                      ? strings.themeFree
                      : fmt(strings.themeStars, {
                          n: toDigits(theme.priceStars, lang),
                        })}
                  </span>
                </div>
                {isActive ? (
                  <span className="theme-badge">{strings.themeActive}</span>
                ) : isOwned ? (
                  <button
                    type="button"
                    className="theme-btn"
                    onClick={() => onApply(theme.id)}
                  >
                    {strings.themeSelect}
                  </button>
                ) : (
                  <button
                    type="button"
                    className="theme-btn theme-buy"
                    onClick={() => onPurchase(theme.id)}
                    disabled={isPurchasing}
                  >
                    {isPurchasing
                      ? strings.paying
                      : fmt(strings.themeBuy, {
                          n: toDigits(theme.priceStars, lang),
                        })}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="modal-note">{strings.themeNote}</p>
      </div>
    </div>
  );
}

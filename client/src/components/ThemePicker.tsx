import { toFaDigits } from '../lib/format';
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
}: ThemePickerProps): React.ReactElement | null {
  if (!open) return null;

  return (
    <div className="modal-overlay" onClick={onClose} role="presentation">
      <div
        className="modal"
        role="dialog"
        aria-label="انتخاب تم"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header">
          <h2>تم‌ها</h2>
          <button type="button" className="modal-close" onClick={onClose} aria-label="بستن">
            ✕
          </button>
        </div>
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
                  <span className="theme-name">{theme.nameFa}</span>
                  <span className="theme-price">
                    {theme.free ? 'رایگان' : `${toFaDigits(theme.priceStars)} ستاره`}
                  </span>
                </div>
                {isActive ? (
                  <span className="theme-badge">فعال ✓</span>
                ) : isOwned ? (
                  <button
                    type="button"
                    className="theme-btn"
                    onClick={() => onApply(theme.id)}
                  >
                    انتخاب
                  </button>
                ) : (
                  <button
                    type="button"
                    className="theme-btn theme-buy"
                    onClick={() => onPurchase(theme.id)}
                    disabled={isPurchasing}
                  >
                    {isPurchasing
                      ? 'در حال پرداخت…'
                      : `خرید — ${toFaDigits(theme.priceStars)} ⭐`}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="modal-note">
          تم‌های پولی با ستاره‌های تلگرام خریده می‌شوند؛ تم‌های رایگان فوراً اعمال می‌شوند.
        </p>
      </div>
    </div>
  );
}

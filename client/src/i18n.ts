/**
 * UI strings for all supported languages.
 *
 * Every string the user sees lives here, keyed by language — no Persian
 * (or any language) is hardcoded in the components. Templates use
 * {n} / {m} placeholders, filled by `fmt`.
 *
 * The how-to strings are not rendered yet (the how-to overlay is part of
 * the pending UX pass) but are translated now so that pass needs no
 * new translations.
 */
import {
  DEFAULT_LANGUAGE,
  isSupportedLanguage,
  matchLanguageCode,
  type LanguageCode,
} from '../../src/shared/languages.js';
import { telegramLanguageCode } from './lib/telegram';
import type { ThemeDef } from '../../src/shared/types.js';

export const LANG_STORAGE_KEY = 'kalameh:lang';

export interface UiStrings {
  title: string;
  previewBanner: string;
  settingsLabel: string;
  loadingLabel: string;
  loadErrorNetwork: string;
  loadErrorGeneric: string;
  retry: string;
  statsLabel: string;
  streakLabel: string;
  playedLabel: string;
  winLabel: string;
  percentSign: string;
  nextWordLabel: string;
  restoreStreak: string;
  paying: string;
  hintButton: string;
  hintAlreadyShown: string;
  hintRevealed: string;
  hintUnavailable: string;
  hintError: string;
  shareButton: string;
  shareCopied: string;
  shareAttempts: string;
  attemptCounter: string;
  submit: string;
  submitLabel: string;
  letterKeyLabel: string;
  backspaceLabel: string;
  keyboardLabel: string;
  lengthToast: string;
  wonToast: string;
  lostToast: string;
  allAbsentToast: string;
  notInDictionary: string;
  duplicateToast: string;
  sendError: string;
  starsOnly: string;
  paymentIncomplete: string;
  streakRestored: string;
  streakRestoreFailed: string;
  themeActivated: string;
  networkError: string;
  paymentError: string;
  answerWon: string;
  answerLost: string;
  boardLabel: string;
  distributionTitle: string;
  leaderboardTitle: string;
  leaderboardLoading: string;
  leaderboardEmpty: string;
  leaderboardYou: string;
  languageLabel: string;
  themesTitle: string;
  closeLabel: string;
  themeFree: string;
  themeStars: string;
  themeActive: string;
  themeSelect: string;
  themeBuy: string;
  themeNote: string;
  howToTitle: string;
  howToIntro: string;
  howToCorrect: string;
  howToPresent: string;
  howToAbsent: string;
}

const FA: UiStrings = {
  title: 'کلمه‌ی روز',
  previewBanner:
    'خارج از تلگرام — حالت پیش‌نمایش؛ برای بازی کامل، از داخل تلگرام باز کنید.',
  settingsLabel: 'تنظیمات و تم‌ها',
  loadingLabel: 'در حال بارگذاری',
  loadErrorNetwork:
    'به سرور وصل نشد — اتصال اینترنت را بررسی کنید و دوباره تلاش کنید.',
  loadErrorGeneric: 'خطا در بارگذاری بازی — دوباره تلاش کنید.',
  retry: 'تلاش دوباره',
  statsLabel: 'آمار',
  streakLabel: 'رکورد روزها',
  playedLabel: 'بازی‌ها',
  winLabel: 'برد',
  percentSign: '٪',
  nextWordLabel: 'کلمه‌ی بعد',
  restoreStreak: 'بازگردانی رکورد — {n} ستاره',
  paying: 'در حال پرداخت…',
  hintButton: '💡 راهنما — {n} ستاره',
  hintAlreadyShown: 'راهنما قبلاً نمایش داده شده است',
  hintRevealed: '💡 یک حرف آشکار شد',
  hintUnavailable: 'راهنما در دسترس نیست — دوباره تلاش کنید',
  hintError: 'خطا در دریافت راهنما — دوباره تلاش کنید',
  shareButton: '📤 اشتراک‌گذاری نتیجه',
  shareCopied: 'متن اشتراک‌گذاری کپی شد 📋',
  shareAttempts: '{n} از {m}',
  attemptCounter: 'تلاش {n} از {m}',
  submit: 'ثبت',
  submitLabel: 'ثبت حدس',
  backspaceLabel: 'پاک کردن حرف',
  keyboardLabel: 'صفحه‌کلید فارسی',
  letterKeyLabel: 'حرف {letter}',
  lengthToast: 'کلمه باید {n} حرف باشد',
  wonToast: '🎉 آفرین! حدس زدی',
  lostToast: 'این بار نشد — فردا دوباره تلاش کن',
  allAbsentToast: 'هیچ‌یک از حروف در کلمه نیست',
  notInDictionary: 'این کلمه در فرهنگ لغت نیست',
  duplicateToast: 'این کلمه را قبلاً حدس زده‌ای',
  sendError: 'خطا در ارسال حدس — دوباره تلاش کنید',
  starsOnly: 'پرداخت با ستاره فقط داخل تلگرام ممکن است',
  paymentIncomplete: 'پرداخت کامل نشد',
  streakRestored: '🔥 رکورد شما بازگردانده شد',
  streakRestoreFailed: 'بازگردانی رکورد انجام نشد',
  themeActivated: '🎨 تم فعال شد',
  networkError: 'خطا در اتصال به سرور',
  paymentError: 'خطا در ایجاد پرداخت',
  answerWon: '🎉 آفرین! کلمه‌ی امروز: ',
  answerLost: 'کلمه‌ی امروز: ',
  boardLabel: 'صفحه‌ی بازی',
  distributionTitle: 'توزیع بردها',
  leaderboardTitle: '🏆 جدول امتیاز گروه',
  leaderboardLoading: 'در حال بارگذاری…',
  leaderboardEmpty: 'هنوز کسی در این گروه بازی نکرده است — اولین نفر باشید!',
  leaderboardYou: '← شما',
  languageLabel: 'زبان',
  themesTitle: 'تم‌ها',
  closeLabel: 'بستن',
  themeFree: 'رایگان',
  themeStars: '{n} ستاره',
  themeActive: 'فعال ✓',
  themeSelect: 'انتخاب',
  themeBuy: 'خرید — {n} ⭐',
  themeNote:
    'تم‌های پولی با ستاره‌های تلگرام خریده می‌شوند؛ تم‌های رایگان فوراً اعمال می‌شوند.',
  howToTitle: 'چطور بازی کنیم؟',
  howToIntro: 'کلمه‌ی پنج‌حرفی امروز را در ۶ تلاش حدس بزن.',
  howToCorrect: 'حرف درست در جای درست',
  howToPresent: 'حرف درست در جای اشتباه',
  howToAbsent: 'حرف در کلمه نیست',
};

const AR: UiStrings = {
  title: 'كلمة اليوم',
  previewBanner:
    'خارج تيليجرام — وضع المعاينة؛ للعب الكامل، افتح من داخل تيليجرام.',
  settingsLabel: 'الإعدادات والسمات',
  loadingLabel: 'جارٍ التحميل',
  loadErrorNetwork:
    'تعذّر الاتصال بالخادم — تحقّق من اتصال الإنترنت وحاول مجددًا.',
  loadErrorGeneric: 'خطأ في تحميل اللعبة — حاول مجددًا.',
  retry: 'حاول مجددًا',
  statsLabel: 'الإحصائيات',
  streakLabel: 'سلسلة الأيام',
  playedLabel: 'المباريات',
  winLabel: 'الفوز',
  percentSign: '٪',
  nextWordLabel: 'الكلمة التالية',
  restoreStreak: 'استعادة السلسلة — {n} نجمة',
  paying: 'جارٍ الدفع…',
  hintButton: '💡 تلميح — {n} نجمة',
  hintAlreadyShown: 'تم عرض التلميح مسبقًا',
  hintRevealed: '💡 تم الكشف عن حرف',
  hintUnavailable: 'التلميح غير متاح — حاول مجددًا',
  hintError: 'خطأ في الحصول على التلميح — حاول مجددًا',
  shareButton: '📤 مشاركة النتيجة',
  shareCopied: 'تم نسخ نص المشاركة 📋',
  shareAttempts: '{n} من {m}',
  attemptCounter: 'المحاولة {n} من {m}',
  submit: 'إرسال',
  submitLabel: 'إرسال التخمين',
  backspaceLabel: 'حذف حرف',
  keyboardLabel: 'لوحة المفاتيح العربية',
  letterKeyLabel: 'حرف {letter}',
  lengthToast: 'يجب أن تكون الكلمة {n} أحرف',
  wonToast: '🎉 أحسنت! خمّنتها',
  lostToast: 'لم تنجح هذه المرة — حاول مجددًا غدًا',
  allAbsentToast: 'لا يوجد أي حرف من الكلمة',
  notInDictionary: 'هذه الكلمة ليست في القاموس',
  duplicateToast: 'لقد خمّنت هذه الكلمة من قبل',
  sendError: 'خطأ في إرسال التخمين — حاول مجددًا',
  starsOnly: 'الدفع بالنجوم ممكن فقط داخل تيليجرام',
  paymentIncomplete: 'لم يكتمل الدفع',
  streakRestored: '🔥 تمت استعادة سلسلتك',
  streakRestoreFailed: 'تعذّرت استعادة السلسلة',
  themeActivated: '🎨 تم تفعيل السمة',
  networkError: 'خطأ في الاتصال بالخادم',
  paymentError: 'خطأ في إنشاء الدفع',
  answerWon: '🎉 أحسنت! كلمة اليوم: ',
  answerLost: 'كلمة اليوم: ',
  boardLabel: 'لوحة اللعب',
  distributionTitle: 'توزيع الفوز',
  leaderboardTitle: '🏆 لوحة صدارة المجموعة',
  leaderboardLoading: 'جارٍ التحميل…',
  leaderboardEmpty: 'لم يلعب أحد في هذه المجموعة بعد — كن أول من يلعب!',
  leaderboardYou: '← أنت',
  languageLabel: 'اللغة',
  themesTitle: 'السمات',
  closeLabel: 'إغلاق',
  themeFree: 'مجاني',
  themeStars: '{n} نجمة',
  themeActive: 'مفعّلة ✓',
  themeSelect: 'اختيار',
  themeBuy: 'شراء — {n} ⭐',
  themeNote:
    'تُشترى السمات المدفوعة بنجوم تيليجرام؛ السمات المجانية تُطبَّق فورًا.',
  howToTitle: 'كيف تلعب؟',
  howToIntro: 'خمّن كلمة اليوم المكوّنة من ٥ أحرف في ٦ محاولات.',
  howToCorrect: 'حرف صحيح في المكان الصحيح',
  howToPresent: 'حرف صحيح في المكان الخطأ',
  howToAbsent: 'الحرف غير موجود في الكلمة',
};

const TR: UiStrings = {
  title: 'Günün Kelimesi',
  previewBanner:
    'Telegram dışında — önizleme modu; tam oyun için Telegram içinden açın.',
  settingsLabel: 'Ayarlar ve temalar',
  loadingLabel: 'Yükleniyor',
  loadErrorNetwork:
    'Sunucuya bağlanılamadı — internet bağlantınızı kontrol edip tekrar deneyin.',
  loadErrorGeneric: 'Oyun yüklenirken hata oluştu — tekrar deneyin.',
  retry: 'Tekrar dene',
  statsLabel: 'İstatistikler',
  streakLabel: 'Gün serisi',
  playedLabel: 'Oyunlar',
  winLabel: 'Galibiyet',
  percentSign: '%',
  nextWordLabel: 'Sonraki kelime',
  restoreStreak: 'Seriyi geri yükle — {n} Yıldız',
  paying: 'Ödeniyor…',
  hintButton: '💡 İpucu — {n} Yıldız',
  hintAlreadyShown: 'İpucu zaten gösterildi',
  hintRevealed: '💡 Bir harf açığa çıktı',
  hintUnavailable: 'İpucu mevcut değil — tekrar deneyin',
  hintError: 'İpucu alınırken hata oluştu — tekrar deneyin',
  shareButton: '📤 Sonucu paylaş',
  shareCopied: 'Paylaşım metni kopyalandı 📋',
  shareAttempts: '{n}/{m} deneme',
  attemptCounter: 'Deneme {n}/{m}',
  submit: 'Gönder',
  submitLabel: 'Tahmini gönder',
  backspaceLabel: 'Harfi sil',
  keyboardLabel: 'Türkçe klavye',
  letterKeyLabel: 'Harf {letter}',
  lengthToast: 'Kelime {n} harf olmalı',
  wonToast: '🎉 Tebrikler! Bildin',
  lostToast: 'Bu sefer olmadı — yarın tekrar dene',
  allAbsentToast: 'Harflerin hiçbiri kelimede yok',
  notInDictionary: 'Bu kelime sözlükte yok',
  duplicateToast: 'Bu kelimeyi zaten tahmin ettin',
  sendError: 'Tahmin gönderilirken hata oluştu — tekrar deneyin',
  starsOnly: 'Yıldız ile ödeme yalnızca Telegram içinde mümkündür',
  paymentIncomplete: 'Ödeme tamamlanmadı',
  streakRestored: '🔥 Serin geri yüklendi',
  streakRestoreFailed: 'Seri geri yüklenemedi',
  themeActivated: '🎨 Tema etkinleştirildi',
  networkError: 'Sunucuya bağlanırken hata oluştu',
  paymentError: 'Ödeme oluşturulurken hata oluştu',
  answerWon: '🎉 Tebrikler! Bugünün kelimesi: ',
  answerLost: 'Bugünün kelimesi: ',
  boardLabel: 'Oyun tahtası',
  distributionTitle: 'Galibiyet dağılımı',
  leaderboardTitle: '🏆 Grup sıralaması',
  leaderboardLoading: 'Yükleniyor…',
  leaderboardEmpty: 'Bu grupta henüz kimse oynamadı — ilk sen ol!',
  leaderboardYou: '← sen',
  languageLabel: 'Dil',
  themesTitle: 'Temalar',
  closeLabel: 'Kapat',
  themeFree: 'Ücretsiz',
  themeStars: '{n} Yıldız',
  themeActive: 'Etkin ✓',
  themeSelect: 'Seç',
  themeBuy: 'Satın al — {n} ⭐',
  themeNote:
    'Ücretli temalar Telegram Yıldızları ile alınır; ücretsiz temalar hemen uygulanır.',
  howToTitle: 'Nasıl oynanır?',
  howToIntro: 'Bugünün 5 harfli kelimesini 6 denemede tahmin et.',
  howToCorrect: 'Doğru harf, doğru yerde',
  howToPresent: 'Doğru harf, yanlış yerde',
  howToAbsent: 'Harf kelimede yok',
};

const ES: UiStrings = {
  title: 'Palabra del día',
  previewBanner:
    'Fuera de Telegram — modo vista previa; para jugar completo, ábrelo desde Telegram.',
  settingsLabel: 'Ajustes y temas',
  loadingLabel: 'Cargando',
  loadErrorNetwork:
    'No se pudo conectar con el servidor — revisa tu conexión a internet e inténtalo de nuevo.',
  loadErrorGeneric: 'Error al cargar el juego — inténtalo de nuevo.',
  retry: 'Reintentar',
  statsLabel: 'Estadísticas',
  streakLabel: 'Racha',
  playedLabel: 'Partidas',
  winLabel: 'Victorias',
  percentSign: '%',
  nextWordLabel: 'Próxima palabra',
  restoreStreak: 'Restaurar racha — {n} estrellas',
  paying: 'Pagando…',
  hintButton: '💡 Pista — {n} estrellas',
  hintAlreadyShown: 'La pista ya se mostró',
  hintRevealed: '💡 Se reveló una letra',
  hintUnavailable: 'Pista no disponible — inténtalo de nuevo',
  hintError: 'Error al obtener la pista — inténtalo de nuevo',
  shareButton: '📤 Compartir resultado',
  shareCopied: 'Texto para compartir copiado 📋',
  shareAttempts: '{n} de {m}',
  attemptCounter: 'Intento {n} de {m}',
  submit: 'Enviar',
  submitLabel: 'Enviar intento',
  backspaceLabel: 'Borrar letra',
  keyboardLabel: 'Teclado español',
  letterKeyLabel: 'Letra {letter}',
  lengthToast: 'La palabra debe tener {n} letras',
  wonToast: '🎉 ¡Enhorabuena! ¡Acertaste!',
  lostToast: 'Esta vez no — inténtalo mañana',
  allAbsentToast: 'Ninguna letra está en la palabra',
  notInDictionary: 'Esta palabra no está en el diccionario',
  duplicateToast: 'Ya intentaste esta palabra',
  sendError: 'Error al enviar el intento — inténtalo de nuevo',
  starsOnly: 'El pago con estrellas solo es posible dentro de Telegram',
  paymentIncomplete: 'El pago no se completó',
  streakRestored: '🔥 Tu racha fue restaurada',
  streakRestoreFailed: 'No se pudo restaurar la racha',
  themeActivated: '🎨 Tema activado',
  networkError: 'Error de conexión con el servidor',
  paymentError: 'Error al crear el pago',
  answerWon: '🎉 ¡Enhorabuena! La palabra de hoy: ',
  answerLost: 'La palabra de hoy: ',
  boardLabel: 'Tablero de juego',
  distributionTitle: 'Distribución de victorias',
  leaderboardTitle: '🏆 Clasificación del grupo',
  leaderboardLoading: 'Cargando…',
  leaderboardEmpty: 'Nadie ha jugado aún en este grupo — ¡sé el primero!',
  leaderboardYou: '← tú',
  languageLabel: 'Idioma',
  themesTitle: 'Temas',
  closeLabel: 'Cerrar',
  themeFree: 'Gratis',
  themeStars: '{n} estrellas',
  themeActive: 'Activo ✓',
  themeSelect: 'Elegir',
  themeBuy: 'Comprar — {n} ⭐',
  themeNote:
    'Los temas de pago se compran con Estrellas de Telegram; los gratuitos se aplican al instante.',
  howToTitle: '¿Cómo se juega?',
  howToIntro: 'Adivina la palabra de hoy, de 5 letras, en 6 intentos.',
  howToCorrect: 'Letra correcta en el lugar correcto',
  howToPresent: 'Letra correcta en el lugar equivocado',
  howToAbsent: 'La letra no está en la palabra',
};

const EN: UiStrings = {
  title: 'Word of the Day',
  previewBanner:
    'Outside Telegram — preview mode; open from inside Telegram to play the full game.',
  settingsLabel: 'Settings and themes',
  loadingLabel: 'Loading',
  loadErrorNetwork:
    'Could not reach the server — check your internet connection and try again.',
  loadErrorGeneric: 'Error loading the game — try again.',
  retry: 'Try again',
  statsLabel: 'Stats',
  streakLabel: 'Streak',
  playedLabel: 'Played',
  winLabel: 'Win %',
  percentSign: '%',
  nextWordLabel: 'Next word',
  restoreStreak: 'Restore streak — {n} Stars',
  paying: 'Paying…',
  hintButton: '💡 Hint — {n} Stars',
  hintAlreadyShown: 'Hint already shown',
  hintRevealed: '💡 A letter was revealed',
  hintUnavailable: 'Hint unavailable — try again',
  hintError: 'Error getting the hint — try again',
  shareButton: '📤 Share result',
  shareCopied: 'Share text copied 📋',
  shareAttempts: '{n} of {m}',
  attemptCounter: 'Attempt {n} of {m}',
  submit: 'Enter',
  submitLabel: 'Submit guess',
  backspaceLabel: 'Delete letter',
  keyboardLabel: 'English keyboard',
  letterKeyLabel: 'Letter {letter}',
  lengthToast: 'The word must be {n} letters',
  wonToast: '🎉 Well done! You guessed it',
  lostToast: 'Not this time — try again tomorrow',
  allAbsentToast: 'None of the letters are in the word',
  notInDictionary: 'This word is not in the dictionary',
  duplicateToast: 'You already guessed this word',
  sendError: 'Error sending the guess — try again',
  starsOnly: 'Stars payment is only possible inside Telegram',
  paymentIncomplete: 'Payment did not complete',
  streakRestored: '🔥 Your streak was restored',
  streakRestoreFailed: 'Streak restore failed',
  themeActivated: '🎨 Theme activated',
  networkError: 'Error connecting to the server',
  paymentError: 'Error creating the payment',
  answerWon: "🎉 Well done! Today's word: ",
  answerLost: "Today's word: ",
  boardLabel: 'Game board',
  distributionTitle: 'Win distribution',
  leaderboardTitle: '🏆 Group leaderboard',
  leaderboardLoading: 'Loading…',
  leaderboardEmpty: 'Nobody has played in this group yet — be the first!',
  leaderboardYou: '← you',
  languageLabel: 'Language',
  themesTitle: 'Themes',
  closeLabel: 'Close',
  themeFree: 'Free',
  themeStars: '{n} Stars',
  themeActive: 'Active ✓',
  themeSelect: 'Select',
  themeBuy: 'Buy — {n} ⭐',
  themeNote:
    'Paid themes are bought with Telegram Stars; free themes apply instantly.',
  howToTitle: 'How to play?',
  howToIntro: 'Guess today’s 5-letter word in 6 tries.',
  howToCorrect: 'Right letter in the right place',
  howToPresent: 'Right letter in the wrong place',
  howToAbsent: 'Letter is not in the word',
};

export const STRINGS: Record<LanguageCode, UiStrings> = {
  fa: FA,
  ar: AR,
  tr: TR,
  es: ES,
  en: EN,
};

/** Fill {name} placeholders in a template string. */
export function fmt(
  template: string,
  vars: Record<string, string | number>,
): string {
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    key in vars ? String(vars[key]) : `{${key}}`,
  );
}

/**
 * Initial language, in priority order: an explicit choice stored from a
 * previous visit, Telegram's language for this user, then the default (fa).
 */
export function resolveInitialLanguage(): LanguageCode {
  try {
    const stored = localStorage.getItem(LANG_STORAGE_KEY);
    if (stored && isSupportedLanguage(stored)) return stored;
  } catch {
    /* Storage unavailable — fall through to detection. */
  }
  return matchLanguageCode(telegramLanguageCode()) ?? DEFAULT_LANGUAGE;
}

export function persistLanguage(lang: LanguageCode): void {
  try {
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  } catch {
    /* Storage unavailable — the choice just won't survive a reload. */
  }
}

/**
 * Localized display names for the 6 theme packs. The server sends
 * Persian-only names (nameFa) plus an English name, so non-Persian
 * users would otherwise see Persian theme names in the picker.
 */
export const THEME_NAMES: Record<string, Record<LanguageCode, string>> = {
  default: {
    fa: 'پیش‌فرض',
    ar: 'افتراضي',
    tr: 'Varsayılan',
    es: 'Predeterminado',
    en: 'Default',
  },
  light: {
    fa: 'روشن',
    ar: 'فاتح',
    tr: 'Açık',
    es: 'Claro',
    en: 'Light',
  },
  ocean: {
    fa: 'اقیانوس',
    ar: 'محيط',
    tr: 'Okyanus',
    es: 'Océano',
    en: 'Ocean',
  },
  forest: {
    fa: 'جنگل',
    ar: 'غابة',
    tr: 'Orman',
    es: 'Bosque',
    en: 'Forest',
  },
  sunset: {
    fa: 'غروب',
    ar: 'غروب',
    tr: 'Gün batımı',
    es: 'Atardecer',
    en: 'Sunset',
  },
  midnight: {
    fa: 'نیمه‌شب',
    ar: 'منتصف الليل',
    tr: 'Gece yarısı',
    es: 'Medianoche',
    en: 'Midnight',
  },
};

/** Theme display name in the UI language; falls back to the server's names. */
export function themeDisplayName(theme: ThemeDef, lang: LanguageCode): string {
  return THEME_NAMES[theme.id]?.[lang] ?? theme.name ?? theme.nameFa;
}

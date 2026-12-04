/**
 * Turkish (tr) word lists for Kalameh.
 *
 * Method: hand-curated common everyday 5-letter Turkish words, written
 * in standard Turkish lowercase spelling (dotted i vs dotless ı kept
 * distinct; ş ğ ü ö ç are distinct letters). No proper nouns; derived
 * adjectives that are standard dictionary words (sütlü, karlı) included.
 *
 * Rules every entry must satisfy (enforced by tests in server/tests):
 * - exactly 5 letters after Turkish normalization (İ -> i, I -> ı)
 * - common everyday vocabulary
 * - no duplicates inside SOLUTIONS, no overlap SOLUTIONS / EXTRA_GUESSES
 *
 * SOLUTIONS: words that can be the word of the day (~170).
 * EXTRA_GUESSES: additional valid words players may guess with.
 * The full guess dictionary = SOLUTIONS + EXTRA_GUESSES (deduped in code).
 */

export const TR_SOLUTIONS: string[] = [
  'evler', 'kitap', 'kalem', 'masal', 'okuma', 'yazar', 'deniz', 'güneş',
  'sabah', 'akşam', 'öğlen', 'bugün', 'yarın', 'hafta', 'kışın', 'yazın',
  'bahar', 'çiçek', 'orman', 'nehir', 'bulut', 'yağış', 'karlı', 'taşlı',
  'kumlu', 'çimen', 'meyve', 'armut', 'kiraz', 'ekmek', 'sütlü', 'balık',
  'tavuk', 'köpek', 'aslan', 'yılan', 'koyun', 'katır', 'kirpi', 'tilki',
  'karga', 'şahin', 'serçe', 'tavus', 'hindi', 'ördek', 'teyze', 'bebek',
  'çocuk', 'kadın',
  'erkek', 'insan', 'komşu', 'asker', 'polis', 'şoför', 'terzi', 'kasap',
  'müzik', 'şarkı', 'türkü', 'yüzme', 'araba', 'taksi', 'vapur', 'metro',
  'yolcu', 'cadde', 'sokak', 'köprü', 'bahçe', 'salon', 'banyo', 'yatak',
  'dolap', 'duvar', 'lamba', 'radyo', 'dergi', 'posta', 'bilet', 'kilit',
  'kapak', 'tabak', 'kaşık', 'çatal', 'bıçak', 'fırın', 'sabun', 'havlu',
  'tarak', 'fırça', 'kulak', 'burun', 'bacak', 'sakal', 'kemik', 'sevgi',
  'korku',
  'huzur', 'sakin', 'hayal', 'dilek', 'kader', 'hayat', 'doğum', 'demir',
  'altın', 'gümüş', 'elmas', 'yakut', 'pamuk', 'kumaş', 'dikiş', 'düğme',
  'ceket', 'şapka', 'çorap', 'kemer', 'yüzük', 'kolye', 'çorba', 'pilav',
  'börek', 'kebap', 'döner', 'köfte', 'reçel', 'şeker', 'biber', 'kahve',
  'limon', 'kavun', 'çilek', 'incir', 'ceviz', 'badem', 'güzel', 'büyük',
  'küçük', 'geniş', 'alçak', 'derin', 'kalın', 'hafif', 'sıcak', 'soğuk',
  'ıslak', 'temiz', 'kirli',
  'hızlı', 'yavaş', 'erken', 'kolay', 'güçlü', 'zayıf', 'fakir', 'mutlu',
  'üzgün', 'susuz', 'hasta', 'aptal', 'komik', 'ciddi', 'ferah', 'siyah',
  'beyaz', 'yeşil', 'pembe',
];

/** Additional valid words players may guess with (not daily answers). */
export const TR_EXTRA_GUESSES: string[] = [
  'geyik', 'zebra', 'rakun', 'koala', 'panda', 'goril', 'martı', 'horoz',
  'yunus', 'midye', 'hamsi', 'sazan', 'turna', 'çakal', 'sinek', 'hamam',
  'pazar', 'çarşı', 'durak', 'garaj', 'liman', 'sahil', 'şehir', 'dünya',
  'vatan', 'tarih', 'sanat', 'bilim', 'roman', 'fıkra', 'parti', 'düğün',
  'mezar', 'şubat', 'nisan', 'mayıs', 'eylül', 'kasım', 'sekiz', 'dokuz',
  'tünel', 'viraj', 'fener', 'gölge', 'resim', 'video', 'sayfa', 'satır',
  'cümle', 'cevap', 'sınav', 'sınıf', 'tahta', 'silgi', 'makas', 'kağıt',
  'poşet', 'çanta', 'valiz', 'palto', 'kazak', 'hırka', 'yelek', 'iplik',
  'boğaz', 'plato', 'pınar', 'ırmak', 'söğüt', 'kavak',
];

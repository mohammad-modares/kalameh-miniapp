/**
 * Spanish (es) word lists for Kalameh.
 *
 * Method: hand-curated from common everyday 5-letter Spanish words
 * (nouns, verbs, adjectives and adverbs in everyday use), filtered to
 * one unambiguous spelling. Words are stored in their normal display
 * form, with accents where natural (árbol, lápiz, melón); evaluation
 * strips accents (á -> a, é -> e, í -> i, ó -> o, ú -> u, ü -> u)
 * while ñ stays ñ, per normalizeEs in ../normalize.js.
 *
 * Rules every entry must satisfy (enforced by tests in server/tests):
 * - exactly 5 letters after normalization
 * - common everyday vocabulary
 * - no proper nouns, no duplicates inside SOLUTIONS, no overlap
 *   SOLUTIONS / EXTRA_GUESSES
 *
 * SOLUTIONS: words that can be the word of the day (~160).
 * EXTRA_GUESSES: additional valid words players may guess with.
 * The full guess dictionary = SOLUTIONS + EXTRA_GUESSES (deduped in code).
 */

export const ES_SOLUTIONS: string[] = [
  'abajo', 'abeja', 'abrir', 'actor', 'ahora', 'ajeno', 'amiga', 'amigo',
  'ancho', 'andar', 'antes', 'araña', 'árbol', 'arena', 'aroma', 'arroz',
  'avión', 'ayuda', 'baile', 'bajar', 'banco', 'barco', 'barro', 'beber',
  'besar', 'bolso', 'brazo', 'breve', 'burro', 'cabra', 'calle', 'calma',
  'calor', 'campo', 'canal', 'canto', 'carne', 'carta', 'cazar', 'cebra',
  'cenar', 'cerdo', 'cerca', 'cielo', 'civil', 'clase', 'claro', 'coche',
  'coger', 'color', 'comer', 'común', 'corto', 'costa', 'costo', 'creer',
  'cuero', 'curar', 'curso', 'deber', 'débil', 'decir', 'dedos', 'dejar',
  'deseo', 'deuda', 'doble', 'dolor', 'dudar', 'dulce', 'durar', 'echar',
  'error', 'estar', 'éxito', 'falda', 'falso', 'fecha', 'feliz', 'final',
  'forma', 'frase', 'fresa', 'fruta', 'fuego', 'fuera', 'gafas', 'gallo',
  'ganar', 'gente', 'girar', 'gorra', 'gozar', 'grave', 'grito', 'grupo',
  'haber', 'hacer', 'hojas', 'hotel', 'huevo', 'ideal', 'ideas', 'igual',
  'joven', 'juego', 'jugar', 'jurar', 'justo', 'labio', 'lápiz', 'largo',
  'lavar', 'leche', 'legal', 'lejos', 'lento', 'letra', 'libre', 'libro',
  'limón', 'listo', 'llave', 'lleno', 'local', 'lugar', 'madre', 'magia',
  'medir', 'mejor', 'melón', 'mente', 'meter', 'miedo', 'mirar', 'monte',
  'moral', 'morir', 'mosca', 'mover', 'móvil', 'mujer', 'mundo', 'museo',
  'nacer', 'nadar', 'nariz', 'negar', 'negro', 'nieve', 'noche', 'norte',
  'novia', 'novio', 'nubes', 'nuevo', 'nunca', 'odiar', 'oeste', 'otoño',
];

/** Additional valid words players may guess with (not daily answers). */
export const ES_EXTRA_GUESSES: string[] = [
  'adiós', 'astro', 'atrás', 'conde', 'coral', 'culpa', 'culto', 'datos',
  'dieta', 'disco', 'donde', 'enojo', 'finca', 'firma', 'gasto', 'globo',
  'golpe', 'gusto', 'hasta', 'héroe', 'honor', 'jalar', 'junto', 'líder',
  'marca', 'mayor', 'medio', 'mismo', 'motor', 'mucho',
  'nadie', 'naval', 'nivel', 'orden', 'oreja', 'palco', 'parte', 'pasta',
  'piano', 'pista', 'plato', 'poeta', 'prado', 'presa', 'pulso', 'punto',
  'queja', 'razón', 'regla', 'resto', 'rubio', 'sabor', 'salón', 'santo',
  'siglo', 'sudor', 'tabla', 'talla', 'tanto', 'todos',
];

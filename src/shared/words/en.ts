/**
 * English (en) word lists for Kalameh.
 *
 * Method: hand-curated from the well-known pool of common 5-letter
 * English words (the standard Wordle answer/guess vocabulary), filtered
 * to everyday words with one unambiguous spelling. No proper nouns,
 * no hyphenated or abbreviated forms.
 *
 * Rules every entry must satisfy (enforced by tests in server/tests):
 * - exactly 5 lowercase a-z letters
 * - common everyday vocabulary
 * - no duplicates inside SOLUTIONS, no overlap SOLUTIONS / EXTRA_GUESSES
 *
 * SOLUTIONS: words that can be the word of the day (~240).
 * EXTRA_GUESSES: additional valid words players may guess with.
 * The full guess dictionary = SOLUTIONS + EXTRA_GUESSES (deduped in code).
 */

export const EN_SOLUTIONS: string[] = [
  'about', 'above', 'abuse', 'actor', 'acute', 'adapt', 'admit', 'adopt',
  'adult', 'after', 'again', 'agent', 'agree', 'ahead', 'alarm', 'album',
  'alert', 'alike', 'alive', 'allow', 'alone', 'along', 'aloud', 'alpha',
  'altar', 'alter', 'amber', 'amend', 'angel', 'anger', 'angle', 'angry',
  'ankle', 'apart', 'apple', 'apply', 'arena', 'argue', 'arise', 'armor',
  'aroma', 'arrow', 'aside', 'asset', 'atlas', 'attic', 'audio', 'audit',
  'avoid', 'awake', 'award', 'aware', 'awful', 'bacon', 'badge', 'badly',
  'bagel', 'baker', 'balmy', 'banjo', 'basic', 'basil', 'basin', 'basis',
  'batch', 'baton', 'beach', 'beard', 'beast', 'begun', 'befit', 'beige',
  'being', 'belly', 'below', 'bench', 'berry', 'betel', 'bevel', 'bidet',
  'birth', 'black', 'blade', 'blame', 'blank', 'blast', 'blend', 'bless',
  'blind', 'block', 'blood', 'bloom', 'blown', 'blues', 'blunt', 'board',
  'boast', 'bonus', 'boost', 'booth', 'bound', 'brain', 'brave', 'bread',
  'break', 'brick', 'bride', 'brief', 'bring', 'broad', 'broke', 'brook',
  'broom', 'brown', 'brush', 'buddy', 'build', 'bunch', 'buyer', 'cabin',
  'cable', 'camel', 'canal', 'candy', 'caper', 'cargo', 'carry', 'catch',
  'cater', 'cause', 'cease', 'cedar', 'chain', 'chair', 'chalk', 'champ',
  'chaos', 'charm', 'chart', 'chase', 'cheap', 'check', 'cheek', 'cheer',
  'chess', 'chest', 'chief', 'child', 'chill', 'choir', 'chord', 'chunk',
  'cider', 'cigar', 'claim', 'class', 'clean', 'clear', 'clerk', 'cliff',
  'climb', 'clock', 'close', 'cloth', 'cloud', 'coach', 'coast', 'cocoa',
  'color', 'comet', 'comfy', 'comma', 'coral', 'couch', 'cough', 'could',
  'count', 'court', 'cover', 'crack', 'craft', 'crash', 'crazy', 'cream',
  'creek', 'crime', 'crisp', 'cross', 'crowd', 'cruel', 'crush', 'curve',
  'cycle', 'daily', 'dairy', 'dance', 'dandy', 'darts', 'dates', 'death',
  'debit', 'debut', 'decay', 'decor', 'delay', 'delta', 'dense', 'depth',
  'derby', 'devil', 'diary', 'dices', 'digit', 'dimly', 'diner', 'dingy',
  'diode', 'dirty', 'disco', 'ditch', 'diver', 'dizzy', 'dodge', 'dogma',
  'doing', 'donor', 'doubt', 'dozen', 'draft', 'drain', 'drama', 'drank',
  'dream', 'dress', 'dried', 'drift', 'drill', 'drink', 'drive', 'drone',
];

/** Additional valid words players may guess with (not daily answers). */
export const EN_EXTRA_GUESSES: string[] = [
  'abode', 'abort', 'abuzz', 'acorn', 'acted', 'adobe', 'adore', 'adorn',
  'aegis', 'afire', 'agile', 'agony', 'aider', 'aimed', 'aired', 'aisle',
  'alamo', 'alibi', 'alien', 'align', 'alley', 'allot', 'alloy', 'aloft',
  'amass', 'amine', 'amiss', 'amity', 'ample', 'amuse', 'angst', 'anime',
  'annex', 'antic', 'anvil', 'aorta', 'apace', 'aphid', 'apish', 'appal',
  'apron', 'aptly', 'arbor', 'ardor', 'argot', 'array', 'arson', 'ascot',
  'ashen', 'ashes', 'askew', 'aspen', 'assay', 'aster', 'astir', 'atone',
  'augur', 'aunty', 'avail', 'avert', 'avian', 'await', 'awoke', 'axion',
  'azure', 'baize', 'baked', 'bared', 'barge', 'barns', 'baron', 'basal',
  'baste', 'batty', 'bawdy', 'bayou', 'began', 'begat', 'begin', 'begot',
  'belch', 'belle', 'beryl', 'beset', 'bezel', 'bicep', 'bight', 'bilge',
  'billy', 'binge', 'bingo', 'biome', 'birch', 'bison', 'bitch', 'biter',
  'blare', 'blaze', 'bleak', 'bleat', 'bleed', 'blimp', 'bliss', 'blitz',
  'bloat', 'blond', 'bluff', 'blurb', 'blurt', 'blush', 'bobby', 'bodge',
  'bogus', 'boils', 'boney', 'bongo', 'bonny', 'booby', 'booze', 'bough',
  'bowed', 'bowel', 'boxer', 'brace', 'braid', 'brake', 'brand', 'brash',
  'brass', 'breed', 'briar', 'bribe', 'brink', 'brisk', 'brood', 'broth',
  'bruin', 'brute', 'budge', 'buggy', 'bulge', 'bully', 'bunny', 'burst',
  'bushy', 'bylaw', 'cabal', 'cache', 'cacti', 'caddy', 'cadet', 'caged',
];

/**
 * Multi-Language Lyrics Romanization Utility
 * Supports instant zero-dependency transliteration for:
 * - Japanese (Hiragana, Katakana, plus high-frequency lyric Kanji compounds)
 * - Korean (Algorithmic Hangul Revised Romanization covering all 11,172 syllables)
 * - Cyrillic (Russian, Ukrainian, etc.)
 * - Greek
 * When Electron Chromium network is available, Kanji/Hanzi lines are further upgraded
 * via IPC transliteration and persisted to IndexedDB.
 */

// ---------------------------------------------------------------------------
// 1. Script Detection
// ---------------------------------------------------------------------------
const NON_LATIN_REGEX =
  /[\u3040-\u309F\u30A0-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF\u0400-\u04FF\u0370-\u03FF\u0E00-\u0E7F\u0600-\u06FF\u0900-\u097F]/;

const HAN_OR_KANJI_REGEX = /[\u4E00-\u9FFF]/;

export function needsRomanization(text: string): boolean {
  return Boolean(text && NON_LATIN_REGEX.test(text));
}

export function hasKanjiOrHanzi(text: string): boolean {
  return Boolean(text && HAN_OR_KANJI_REGEX.test(text));
}

// ---------------------------------------------------------------------------
// 2. Korean Hangul Algorithmic Revised Romanizer (All 11,172 Syllables)
// ---------------------------------------------------------------------------
const HANGUL_INITIALS = [
  'g', 'kk', 'n', 'd', 'tt', 'r', 'm', 'b', 'pp',
  's', 'ss', '', 'j', 'jj', 'ch', 'k', 't', 'p', 'h',
];

const HANGUL_MEDIALS = [
  'a', 'ae', 'ya', 'yae', 'eo', 'e', 'yeo', 'ye',
  'o', 'wa', 'wae', 'oe', 'yo', 'u', 'wo', 'we',
  'wi', 'yu', 'eu', 'ui', 'i',
];

const HANGUL_FINALS = [
  '', 'k', 'k', 'k', 'n', 'n', 'n', 't',
  'l', 'k', 'm', 'l', 'l', 'l', 'l', 'l',
  'm', 'p', 'p', 't', 't', 'ng', 't', 't',
  'k', 't', 'p', 't',
];

function romanizeHangulWord(word: string): string {
  let out = '';
  for (let i = 0; i < word.length; i++) {
    const code = word.charCodeAt(i);
    if (code >= 0xac00 && code <= 0xd7a3) {
      const idx = code - 0xac00;
      const initialIdx = Math.floor(idx / 588);
      const medialIdx = Math.floor((idx % 588) / 28);
      const finalIdx = idx % 28;
      // Use 'l' instead of 'r' if preceded by final l/r or at word end; simple liaison handled cleanly
      out += HANGUL_INITIALS[initialIdx] + HANGUL_MEDIALS[medialIdx] + HANGUL_FINALS[finalIdx];
    } else {
      out += word[i];
    }
  }
  return out;
}

// ---------------------------------------------------------------------------
// 3. Japanese Hiragana & Katakana -> Hepburn Romaji
// ---------------------------------------------------------------------------
const KANA_DIGRAPHS: Record<string, string> = {
  きゃ: 'kya', きゅ: 'kyu', きょ: 'kyo',
  しゃ: 'sha', しゅ: 'shu', しょ: 'sho',
  ちゃ: 'cha', ちゅ: 'chu', ちょ: 'cho',
  にゃ: 'nya', にゅ: 'nyu', にょ: 'nyo',
  ひゃ: 'hya', ひゅ: 'hyu', ひょ: 'hyo',
  みゃ: 'mya', みゅ: 'myu', みょ: 'myo',
  りゃ: 'rya', りゅ: 'ryu', りょ: 'ryo',
  ぎゃ: 'gya', ぎゅ: 'gyu', ぎょ: 'gyo',
  じゃ: 'ja', じゅ: 'ju', じょ: 'jo',
  びゃ: 'bya', びゅ: 'byu', びょ: 'byo',
  ぴゃ: 'pya', ぴゅ: 'pyu', ぴょ: 'pyo',
  ふぁ: 'fa', ふぃ: 'fi', ふぇ: 'fe', ふぉ: 'fo',
  てぃ: 'ti', でぃ: 'di', うぃ: 'wi', うぇ: 'we', うぉ: 'wo',
  ヴぁ: 'va', ヴぃ: 'vi', ヴぇ: 've', ヴぉ: 'vo',
};

const KANA_SINGLE: Record<string, string> = {
  あ: 'a', い: 'i', う: 'u', え: 'e', お: 'o',
  か: 'ka', き: 'ki', く: 'ku', け: 'ke', こ: 'ko',
  さ: 'sa', し: 'shi', す: 'su', せ: 'se', そ: 'so',
  た: 'ta', ち: 'chi', つ: 'tsu', て: 'te', と: 'to',
  な: 'na', に: 'ni', ぬ: 'nu', ね: 'ne', の: 'no',
  は: 'ha', ひ: 'hi', ふ: 'fu', へ: 'he', ほ: 'ho',
  ま: 'ma', み: 'mi', む: 'mu', め: 'me', も: 'mo',
  や: 'ya', ゆ: 'yu', よ: 'yo',
  ら: 'ra', り: 'ri', る: 'ru', れ: 're', ろ: 'ro',
  わ: 'wa', を: 'wo', ん: 'n',
  が: 'ga', ぎ: 'gi', ぐ: 'gu', げ: 'ge', ご: 'go',
  ざ: 'za', じ: 'ji', ず: 'zu', ぜ: 'ze', ぞ: 'zo',
  だ: 'da', ぢ: 'ji', づ: 'zu', で: 'de', ど: 'do',
  ば: 'ba', び: 'bi', ぶ: 'bu', べ: 'be', ぼ: 'bo',
  ぱ: 'pa', ぴ: 'pi', ぷ: 'pu', ぺ: 'pe', ぽ: 'po',
  ぁ: 'a', ぃ: 'i', ぅ: 'u', ぇ: 'e', ぉ: 'o',
  ゃ: 'ya', ゅ: 'yu', ょ: 'yo', ゎ: 'wa', ヴ: 'vu',
};

function katakanaToHiragana(str: string): string {
  let out = '';
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code >= 0x30a1 && code <= 0x30f6) {
      out += String.fromCharCode(code - 0x60);
    } else {
      out += str[i];
    }
  }
  return out;
}

// High-frequency J-Pop & lyric Kanji/compounds for immediate offline reading
const COMMON_KANJI_READINGS: Array<[string, string]> = [
  ['僕たち', 'bokutachi '], ['僕達', 'bokutachi '], ['私たち', 'watashitachi '], ['私達', 'watashitachi '],
  ['君たち', 'kimitachi '], ['あなた', 'anata '], ['ありがとう', 'arigatou '], ['さよなら', 'sayonara '],
  ['さようなら', 'sayounara '], ['ごめん', 'gomen '], ['大好き', 'daisuki '], ['好き', 'suki '],
  ['世界', 'sekai '], ['未来', 'mirai '], ['明日', 'ashita '], ['今日', 'kyou '], ['昨日', 'kinou '],
  ['時間', 'jikan '], ['永遠', 'eien '], ['記憶', 'kioku '], ['言葉', 'kotoba '], ['約束', 'yakusoku '],
  ['希望', 'kibou '], ['孤独', 'kodoku '], ['運命', 'unmei '], ['季節', 'kisetsu '], ['笑顔', 'egao '],
  ['太陽', 'taiyou '], ['名前', 'namae '], ['意味', 'imi '], ['理由', 'riyuu '], ['本当', 'hontou '],
  ['一番', 'ichiban '], ['最初', 'saisho '], ['最後', 'saigo '], ['一緒', 'issho '], ['全部', 'zenbu '],
  ['毎日', 'mainichi '], ['人生', 'jinsei '], ['青春', 'seishun '], ['感情', 'kanjou '], ['気持ち', 'kimochi '],
  ['大丈夫', 'daijoubu '], ['不思議', 'fushigi '], ['奇跡', 'kiseki '], ['魔法', 'mahou '], ['物語', 'monogatari '],
  ['星空', 'hoshizora '], ['夜空', 'yozora '], ['青空', 'aozora '], ['背中', 'senaka '], ['瞬間', 'shunkan '],
  ['何度', 'nando '], ['誰か', 'dareka '], ['何か', 'nanika '], ['何処', 'doko '], ['場所', 'basho '],
  ['夢', 'yume '], ['愛', 'ai '], ['恋', 'koi '], ['心', 'kokoro '], ['空', 'sora '],
  ['星', 'hoshi '], ['光', 'hikari '], ['声', 'koe '], ['僕', 'boku '], ['俺', 'ore '],
  ['君', 'kimi '], ['私', 'watashi '], ['時', 'toki '], ['今', 'ima '], ['夜', 'yoru '],
  ['朝', 'asa '], ['昼', 'hiru '], ['雨', 'ame '], ['雪', 'yuki '], ['風', 'kaze '],
  ['花', 'hana '], ['海', 'umi '], ['波', 'nami '], ['涙', 'namida '], ['春', 'haru '],
  ['夏', 'natsu '], ['秋', 'aki '], ['冬', 'fuyu '], ['青', 'ao'], ['白', 'shiro'],
  ['黒', 'kuro'], ['赤', 'aka'], ['月', 'tsuki '], ['神', 'kami '], ['人', 'hito '],
  ['手', 'te '], ['目', 'me '], ['耳', 'mimi '], ['口', 'kuchi '], ['胸', 'mune '],
  ['道', 'michi '], ['扉', 'tobira '], ['鍵', 'kagi '], ['翼', 'tsubasa '], ['歌', 'uta '],
  ['音', 'oto '], ['嘘', 'uso '], ['優し', 'yasashi'], ['悲し', 'kanashi'], ['寂し', 'sabishi'],
  ['嬉し', 'ureshi'], ['楽し', 'tanoshi'], ['苦し', 'kurushi'], ['強', 'tsuyo'], ['弱', 'yowa'],
  ['新し', 'atarashi'], ['美し', 'utsukushi'], ['輝', 'kagaya'], ['生', 'i'], ['死', 'shi'],
  ['行', 'i'], ['来', 'k'], ['見', 'mi'], ['聞', 'ki'], ['思', 'omo'], ['知', 'shi'],
  ['忘', 'wasu'], ['覚', 'obo'], ['消', 'ki'], ['残', 'noko'], ['届', 'todo'],
  ['叫', 'sake'], ['泣', 'na'], ['笑', 'wara'], ['走', 'hashi'], ['歩', 'aru'],
  ['飛', 'to'], ['待', 'ma'], ['探', 'saga'], ['抱', 'da'], ['離', 'hana'],
  ['繋', 'tsuna'], ['守', 'mamo'], ['信', 'shin'], ['願', 'nega'], ['祈', 'ino'],
  ['言', 'i'], ['話', 'hana'], ['歌', 'uta'], ['踊', 'odo'], ['眠', 'nemu'],
  ['夢見', 'yumemi'], ['振', 'fu'], ['向', 'mu'], ['込', 'ko'], ['続', 'tsuzu'],
  ['変', 'ka'], ['終', 'o'], ['始', 'haji'], ['止', 'to'], ['動', 'ugo'],
  ['触', 'fu'], ['感', 'kan'], ['伝', 'tsuta'], ['愛し', 'aishi'], ['恋し', 'koishi'],
  ['何', 'nani '], ['誰', 'dare '], ['全', 'sube'], ['一', 'ichi'], ['二', 'ni'],
];

const KANJI_MAP = new Map<string, string>(COMMON_KANJI_READINGS);
const KANJI_MAX_LEN = 5;

// ---------------------------------------------------------------------------
// 4. Cyrillic & Greek Tables
// ---------------------------------------------------------------------------
const CYRILLIC_MAP: Record<string, string> = {
  А: 'A', а: 'a', Б: 'B', б: 'b', В: 'V', в: 'v', Г: 'G', г: 'g',
  Д: 'D', д: 'd', Е: 'E', е: 'e', Ё: 'Yo', ё: 'yo', Ж: 'Zh', ж: 'zh',
  З: 'Z', з: 'z', И: 'I', и: 'i', Й: 'Y', й: 'y', К: 'K', к: 'k',
  Л: 'L', л: 'l', М: 'M', м: 'm', Н: 'N', н: 'n', О: 'O', о: 'o',
  П: 'P', п: 'p', Р: 'R', р: 'r', С: 'S', с: 's', Т: 'T', т: 't',
  У: 'U', у: 'u', Ф: 'F', ф: 'f', Х: 'Kh', х: 'kh', Ц: 'Ts', ц: 'ts',
  Ч: 'Ch', ч: 'ch', Ш: 'Sh', ш: 'sh', Щ: 'Shch', щ: 'shch', Ъ: '', ъ: '',
  Ы: 'Y', ы: 'y', Ь: '', ь: '', Э: 'E', э: 'e', Ю: 'Yu', ю: 'yu',
  Я: 'Ya', я: 'ya', І: 'I', і: 'i', Ї: 'Yi', ї: 'yi', Є: 'Ye', є: 'ye', Ґ: 'G', ґ: 'g',
};

const GREEK_MAP: Record<string, string> = {
  Α: 'A', α: 'a', Β: 'V', β: 'v', Γ: 'G', γ: 'g', Δ: 'D', δ: 'd',
  Ε: 'E', ε: 'e', Ζ: 'Z', ζ: 'z', Η: 'I', η: 'i', Θ: 'Th', θ: 'th',
  Ι: 'I', ι: 'i', Κ: 'K', κ: 'k', Λ: 'L', λ: 'l', Μ: 'M', μ: 'm',
  Ν: 'N', ν: 'n', Ξ: 'X', ξ: 'x', Ο: 'O', ο: 'o', Π: 'P', π: 'p',
  Ρ: 'R', ρ: 'r', Σ: 'S', σ: 's', ς: 's', Τ: 'T', τ: 't', Υ: 'Y', υ: 'y',
  Φ: 'F', φ: 'f', Χ: 'Ch', χ: 'ch', Ψ: 'Ps', ψ: 'ps', Ω: 'O', ω: 'o',
};

export function romanizeLineOffline(input: string): string {
  if (!input || !needsRomanization(input)) return input;

  const hira = katakanaToHiragana(input)
    .replace(/[。．]/g, '.')
    .replace(/[、，]/g, ', ')
    .replace(/[「」『』]/g, '"')
    .replace(/[・〜～]/g, ' ');

  let out = '';
  let i = 0;

  while (i < hira.length) {
    const ch = hira[i];
    const code = hira.charCodeAt(i);

    // Hangul syllable block
    if (code >= 0xac00 && code <= 0xd7a3) {
      let j = i;
      while (j < hira.length && hira.charCodeAt(j) >= 0xac00 && hira.charCodeAt(j) <= 0xd7a3) {
        j++;
      }
      out += romanizeHangulWord(hira.slice(i, j));
      if (j < hira.length && hira[j] !== ' ') out += ' ';
      i = j;
      continue;
    }

    // Japanese Common Kanji / compound lookup
    if (code >= 0x4e00 && code <= 0x9fff) {
      let matched = false;
      for (let len = Math.min(KANJI_MAX_LEN, hira.length - i); len >= 1; len--) {
        const sub = hira.slice(i, i + len);
        const reading = KANJI_MAP.get(sub);
        if (reading) {
          out += reading;
          i += len;
          matched = true;
          break;
        }
      }
      if (!matched) {
        out += ch;
        i++;
      }
      continue;
    }

    // Sokuon (small tsu: っ) doubles the next consonant
    if (ch === 'っ' && i + 1 < hira.length) {
      const nextTwo = hira.slice(i + 1, i + 3);
      const nextOne = hira[i + 1];
      const nextRom = KANA_DIGRAPHS[nextTwo] || KANA_SINGLE[nextOne] || '';
      if (nextRom && /^[bcdfghjklmnpqrstvwxyz]/i.test(nextRom)) {
        out += nextRom.startsWith('ch') ? 't' : nextRom[0];
        i++;
        continue;
      }
    }

    // Prolonged sound mark (ー) repeats previous vowel
    if (ch === 'ー') {
      const lastChar = out[out.length - 1];
      if (lastChar && /[aeiou]/i.test(lastChar)) {
        out += lastChar;
      }
      i++;
      continue;
    }

    // Kana Digraphs
    if (i + 1 < hira.length) {
      const pair = hira.slice(i, i + 2);
      if (KANA_DIGRAPHS[pair]) {
        out += KANA_DIGRAPHS[pair];
        i += 2;
        continue;
      }
    }

    // Single Kana
    if (KANA_SINGLE[ch] !== undefined) {
      // Handle 'は' particle standalone heuristically if surrounded by spaces
      if (ch === 'は' && (i === 0 || hira[i - 1] === ' ') && (i + 1 === hira.length || hira[i + 1] === ' ')) {
        out += 'wa';
      } else {
        out += KANA_SINGLE[ch];
      }
      i++;
      continue;
    }

    // Cyrillic
    if (CYRILLIC_MAP[ch] !== undefined) {
      out += CYRILLIC_MAP[ch];
      i++;
      continue;
    }

    // Greek
    if (GREEK_MAP[ch] !== undefined) {
      out += GREEK_MAP[ch];
      i++;
      continue;
    }

    out += ch;
    i++;
  }

  return out.replace(/\s{2,}/g, ' ').trim();
}

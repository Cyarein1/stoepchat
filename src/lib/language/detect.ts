/**
 * Guesses the language of a message with word lists, so that an English
 * question never waits for a translation. Only a guess: when it is unsure the
 * message goes to translate.ts, where the model says what language it is.
 */
// Not "my", "is", "in", "of" or "was": those are Afrikaans words too.
const ENGLISH = new Set(
  ("the a an are am were do does did can could will would how what when where which who why you your u r we our it this that " +
    "to for on at and or not have has any please with from be if there much many open price cost want need").split(" "),
);

const ISIZULU = new Set(
  ("malini ibiza yini nini kanjani kuphi nikuphi kusasa namhlanje namuhla manje futhi kodwa noma uma sini bani imali imoto umuntu " +
    "yami wami lami zami kwami yakho yenu wenu lenu zenu kwenu kakhulu ucingo usuku kabili kancane mubi kubi").split(" "),
);
/** How isiZulu words are built: Ngi-celile, ni-vala, uku-khokha, i-service. */
const ISIZULU_WORD = new RegExp(
  "^(?:ng[aeiou]\\w{2,}|(?:ang|as)[ikz]\\w{3,}|uku\\w{2,}|(?:umu|uma|aba|ama|izi|isi|imi|olu|ulw|emi|ezi|esi)\\w{3,}" +
    "|(?:ni|ku)(?:ya|yi|yo|zo|za|nga|be|sa|khu|khi|kho|vu|va|ku|na|nge|ni|li|bi)\\w+" +
    "|si(?:ya|yi|yo|zo|za|nga|khu|khi|kho|vu|va|ku|nge|ni)\\w+|(?:i|u|ama|izi|nge|ngo|nga|ye|ya|se|ku)-\\w+)$",
);
/** English words, and names on every garage's list, that are built the same way. */
const NOT_ISIZULU = /^(?:amaz\w+|amate\w+|aban\w+|isis|esim\w*|singapore|sizable|aski\w+|angi(?:e|na)|kuya|u-turns?|i-beam)$/;

const wordsIn = (text: string) =>
  text.toLowerCase().replace(/[‘’`]/g, "'").split(/[^\p{L}\p{N}'-]+/u).filter(Boolean);
const isIsiZuluWord = (word: string) => ISIZULU.has(word) || (ISIZULU_WORD.test(word) && !NOT_ISIZULU.test(word));

/** Also true for isiZulu mixed with English, which is how most people type. */
export const looksIsiZulu = (text: string) => wordsIn(text).some(isIsiZuluWord);

/** True when a rule or search made for English might misread the text. */
export const mayNotBeEnglish = (text: string) =>
  looksIsiZulu(text) || !wordsIn(text).some((word) => ENGLISH.has(word));

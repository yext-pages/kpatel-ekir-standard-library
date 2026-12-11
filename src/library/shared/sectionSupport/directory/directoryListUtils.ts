/**
 * Helpers for the directory list search bar and the alphabetical (A–Z) layout.
 */

/** Key used for labels that do not start with a letter. */
export const NON_LETTER_KEY = "#";

/**
 * Lowercases text and strips diacritics so that "koln" matches "Köln".
 * "ß" is expanded to "ss" so that "strasse" matches "Straße".
 */
export const normalizeSearchText = (text: string): string =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ß/g, "ss")
    .toLocaleLowerCase()
    .trim();

/** True when the label contains the query, ignoring case and diacritics. */
export const matchesSearchQuery = (label: string, query: string): boolean => {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return true;
  }
  return normalizeSearchText(label).includes(normalizedQuery);
};

/**
 * Returns the uppercase base letter a label is grouped under ("Ä" → "A"),
 * or NON_LETTER_KEY when the label does not start with A–Z.
 */
export const getLetterKey = (label: string): string => {
  const firstCharacter = label
    .trim()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .charAt(0)
    .toLocaleUpperCase();
  return /^[A-Z]$/.test(firstCharacter) ? firstCharacter : NON_LETTER_KEY;
};

/** All letters shown in the A–Z navigation. */
export const ALPHABET = Array.from({ length: 26 }, (_, i) =>
  String.fromCharCode(65 + i)
);

export type LetterGroup<T> = {
  letter: string;
  items: T[];
};

/**
 * Groups items by the first letter of their label. Groups are returned in
 * alphabetical order with NON_LETTER_KEY last; item order within a group is
 * preserved.
 */
export const groupByLetter = <T>(
  items: T[],
  getLabel: (item: T) => string
): LetterGroup<T>[] => {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const letter = getLetterKey(getLabel(item));
    const group = groups.get(letter);
    if (group) {
      group.push(item);
    } else {
      groups.set(letter, [item]);
    }
  }

  return [...ALPHABET, NON_LETTER_KEY]
    .filter((letter) => groups.has(letter))
    .map((letter) => ({ letter, items: groups.get(letter)! }));
};

/** The element id of a letter section, used by the A–Z anchor links. */
export const getLetterSectionId = (letter: string): string =>
  `directory-letter-${letter === NON_LETTER_KEY ? "other" : letter.toLowerCase()}`;

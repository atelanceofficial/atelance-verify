/*
 * What a symbol font draws in place of a private code. Word writes its bullets, ticks and boxes like this,
 * and a PDF made from such a document has them too.
 */
const SYMBOLS = {
  "\uf0fe": "☒", "\uf0fd": "☒", "\uf078": "☒", "\uf0a8": "☐", "\uf06f": "☐", "\uf0fc": "✓", "\uf0fb": "✗", "\uf0e0": "→",
  "\uf0b7": "•", "\uf0a7": "▪", "\uf06e": "■", "\uf06c": "●", "\uf076": "❖", "\uf0d8": "➢",
};
/** Several in a row are the letters of a font that nobody else can read, so only a single one is drawn. */
export const drawn = (text) => text.replace(/\p{Co}+/gu, (own) => SYMBOLS[own] || own);

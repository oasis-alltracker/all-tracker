// Picks the last emoji out of whatever was typed, so the "any emoji" tile can
// take input straight from the phone's emoji keyboard. Letters, digits and
// other plain text are ignored. Handles multi-part emoji: ZWJ sequences
// (👨‍👩‍👧), skin tones, variation selectors and flags.
//
// Hermes has no Intl.Segmenter, so this walks code points by hand.
const ZWJ = 0x200d;

const isExtender = (cp) =>
  cp === 0xfe0f || // emoji presentation
  cp === 0xfe0e ||
  cp === 0x20e3 || // keycap
  (cp >= 0x1f3fb && cp <= 0x1f3ff) || // skin tones
  (cp >= 0xe0020 && cp <= 0xe007f); // tag sequences (subdivision flags)

const isRegionalIndicator = (cp) => cp >= 0x1f1e6 && cp <= 0x1f1ff;

const isEmojiBase = (cp) =>
  cp >= 0x1f000 || // most emoji, incl. regional indicators
  (cp >= 0x2190 && cp <= 0x21ff) || // arrows
  (cp >= 0x2300 && cp <= 0x23ff) || // ⌚ ⏰ …
  (cp >= 0x25a0 && cp <= 0x27bf) || // ☀️ ✍️ ⛰️ ✨ …
  (cp >= 0x2900 && cp <= 0x297f) ||
  (cp >= 0x2b00 && cp <= 0x2bff) || // ⭐ ⬛ …
  cp === 0x00a9 ||
  cp === 0x00ae ||
  cp === 0x2122 ||
  cp === 0x3030 ||
  cp === 0x303d ||
  cp === 0x3297 ||
  cp === 0x3299;

export function lastEmoji(text) {
  if (typeof text !== "string") return null;
  const clusters = [];
  let current = null; // { text, joinNext, ri }

  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp === ZWJ) {
      if (current) {
        current.text += ch;
        current.joinNext = true;
      }
    } else if (isExtender(cp)) {
      if (current) current.text += ch;
    } else if (isEmojiBase(cp)) {
      const pairsFlag = isRegionalIndicator(cp) && current?.ri === 1;
      if (current && (current.joinNext || pairsFlag)) {
        current.text += ch;
        current.joinNext = false;
        current.ri = pairsFlag ? 2 : 0;
      } else {
        current = {
          text: ch,
          joinNext: false,
          ri: isRegionalIndicator(cp) ? 1 : 0,
        };
        clusters.push(current);
      }
    } else {
      current = null; // plain text breaks any sequence
    }
  }

  const last = clusters[clusters.length - 1];
  return last ? last.text : null;
}

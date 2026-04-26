import React from "react";

const BASE = "https://cdnjs.cloudflare.com/ajax/libs/twemoji/14.0.2/svg/";

// Converts an emoji string to its Twemoji CDN SVG URL.
// Strips variation selectors (U+FE0F) before building the codepoint string,
// which is what Twemoji filenames expect.
function toTwemojiUrl(emoji) {
  const codepoints = [...emoji]
    .map((c) => c.codePointAt(0))
    .filter((cp) => cp !== 0xfe0f) // drop variation selector-16
    .map((cp) => cp.toString(16))
    .join("-");
  return `${BASE}${codepoints}.svg`;
}

export default function Twemoji({ emoji, size = "1em", style = {} }) {
  return (
    <img
      src={toTwemojiUrl(emoji)}
      alt={emoji}
      draggable={false}
      style={{
        width: size,
        height: size,
        verticalAlign: "middle",
        display: "inline-block",
        ...style,
      }}
    />
  );
}

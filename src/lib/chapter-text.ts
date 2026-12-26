export function splitChapterParagraphs(content: string): string[] {
  return content
    .split(/\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export function formatChapterText(
  number: number,
  title: string,
  content: string | readonly string[],
): string {
  const paragraphs =
    typeof content === "string"
      ? splitChapterParagraphs(content)
      : content.map((p) => p.trim()).filter(Boolean);
  const heading = `第${number}章　${title.trim()}`;
  return paragraphs.length
    ? `${heading}\n\n${paragraphs.join("\n\n")}`
    : heading;
}

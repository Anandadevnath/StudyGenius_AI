/** Plain-text version of a summary, for sharing and for building a quiz from it. */
export function summaryToText(summary) {
  const lines = [summary.title, '', summary.executiveSummary, ''];
  summary.keyPoints.forEach((point, index) => {
    lines.push(`${point.n ?? index + 1}. ${point.title}`, point.body);
    if (point.formula) lines.push(point.formula);
    lines.push('');
  });
  if (summary.definition) lines.push(`${summary.definition.term}: ${summary.definition.body}`);
  return lines.join('\n').trim();
}

/** Word count and a rough reading time (200 words a minute). */
export function readingStats(summary) {
  const words = summaryToText(summary).split(/\s+/).filter(Boolean).length;
  return { words, minutes: Math.max(1, Math.ceil(words / 200)) };
}

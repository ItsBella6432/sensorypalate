// Parse only source-labelled durations. Per-batch, approximate and ranged values
// remain evidence for review; they do not establish whole-recipe durations.
export function durationMinutes(raw) {
  if (typeof raw !== 'string') return null;
  const match = raw
    .trim()
    .match(
      /^(?:(\d+)\s*(?:hours?|hrs?|h)\s*,?\s*)?(?:(\d+)\s*(?:minutes?|mins?|min|m))?$/i
    );
  if (!match || (!match[1] && !match[2])) return null;
  const value = Number(match[1] ?? 0) * 60 + Number(match[2] ?? 0);
  return Number.isSafeInteger(value) && value > 0 && value <= 32767 * 60
    ? value
    : null;
}

export function sourceTimes(raw) {
  const text = typeof raw === 'string' ? raw : '';
  const labels = [
    ...text.matchAll(
      /(prep(?:aration)?(?:\s+time)?|cook(?:ing)?(?:\s+time)?|baking|total(?:\s+time)?|chilling|refrigeration|soaking|resting|marinating)\s*:/gi
    ),
  ];
  const evidence = labels.map((match, index) => ({
    label: match[1].toLowerCase(),
    text: text
      .slice(
        match.index + match[0].length,
        labels[index + 1]?.index ?? text.length
      )
      .trim(),
  }));
  // Multiple cooking labels may describe separate phases. Do not choose one.
  const one = (pattern) => {
    const entries = evidence.filter((entry) => pattern.test(entry.label));
    return entries.length === 1 ? durationMinutes(entries[0].text) : null;
  };
  return {
    prep: one(/^prep/),
    cook: one(/^(?:cook|baking)/),
    total: labels.length ? one(/^total/) : durationMinutes(text),
    evidence,
  };
}

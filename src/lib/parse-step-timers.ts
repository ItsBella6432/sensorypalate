export type ParsedTimer = {
  /** Seconds until the user should check. */
  seconds: number;
  /** Full window. Equals `seconds` when the step gives one time. */
  windowSeconds: number;
  label: string;
};

export type ParsedStep = {
  timers: ParsedTimer[];
  /** Step asks the cook to watch the food, with or without a set time. */
  needsWatch: boolean;
};

const UNICODE_FRACTIONS: Record<string, number> = {
  '½': 1 / 2,
  '¼': 1 / 4,
  '¾': 3 / 4,
  '⅓': 1 / 3,
  '⅔': 2 / 3,
  '⅛': 1 / 8,
};

const QUANTITY =
  '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?[½¼¾⅓⅔⅛]|\\d+(?:\\.\\d+)?|[½¼¾⅓⅔⅛])';
const UNIT = '(seconds?|secs?|minutes?|mins?|hours?|hrs?)';
const RANGE = new RegExp(
  `(${QUANTITY})\\s*(?:–|—|-|to)\\s*(${QUANTITY})\\s*${UNIT}\\b`,
  'gi'
);
const SINGLE = new RegExp(`(${QUANTITY})\\s+${UNIT}\\b`, 'gi');
const WATCH =
  /\b(bake|baking|boil|boiling|simmer|simmering|broil|broiling|roast|roasting|grill|grilling|steam|steaming|chill|chilling|refrigerate|marinate|marinating|preheat|preheating|microwave)\b/i;

const MAX_SECONDS = 24 * 60 * 60;

export function parseQuantity(raw: string): number | null {
  const value = raw.trim().replace(/\s+/g, ' ');
  const unicode = UNICODE_FRACTIONS[value];
  if (unicode) return unicode;

  const attached = value.match(/^(\d+(?:\.\d+)?)([½¼¾⅓⅔⅛])$/);
  if (attached) {
    return Number(attached[1]) + UNICODE_FRACTIONS[attached[2]];
  }

  const mixed = value.match(/^(\d+)\s+(\d+)\/(\d+)$/);
  if (mixed) {
    const denominator = Number(mixed[3]);
    if (denominator === 0) return null;
    return Number(mixed[1]) + Number(mixed[2]) / denominator;
  }

  const fraction = value.match(/^(\d+)\/(\d+)$/);
  if (fraction) {
    const denominator = Number(fraction[2]);
    if (denominator === 0) return null;
    return Number(fraction[1]) / denominator;
  }

  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;
  return number;
}

export function formatDuration(totalSeconds: number): string {
  const seconds = Math.max(0, Math.round(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const parts: string[] = [];

  if (hours) parts.push(hours === 1 ? '1 hour' : `${hours} hours`);
  if (minutes) parts.push(minutes === 1 ? '1 minute' : `${minutes} minutes`);
  if (remainder || parts.length === 0) {
    parts.push(
      remainder === 1 ? '1 second' : `${seconds === 0 ? 0 : remainder} seconds`
    );
  }
  return parts.join(' ');
}

export function formatClock(totalSeconds: number): string {
  const seconds = Math.max(0, Math.ceil(totalSeconds));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  const clock = `${String(minutes).padStart(2, '0')}:${String(remainder).padStart(2, '0')}`;
  return hours > 0 ? `${hours}:${clock}` : clock;
}

function toSeconds(amount: number, unit: string): number | null {
  const name = unit.toLowerCase();
  const seconds = name.startsWith('h')
    ? amount * 3600
    : name.startsWith('s')
      ? amount
      : amount * 60;
  const rounded = Math.round(seconds);
  if (rounded < 1 || rounded > MAX_SECONDS) return null;
  return rounded;
}

function rangeLabel(start: number, end: number, unit: string): string {
  const name = unit.toLowerCase();
  const unitName = name.startsWith('h')
    ? 'hours'
    : name.startsWith('s')
      ? 'seconds'
      : 'minutes';
  const singular = unitName.slice(0, -1);
  const formatAmount = (amount: number) => {
    const text = Number.isInteger(amount)
      ? String(amount)
      : String(Math.round(amount * 10) / 10);
    return `${text} ${amount === 1 ? singular : unitName}`;
  };
  return `${formatAmount(start)} to ${formatAmount(end)}`;
}

export function parseStep(text: string): ParsedStep {
  const timers: ParsedTimer[] = [];
  const covered: [number, number][] = [];

  for (const match of text.matchAll(RANGE)) {
    const start = parseQuantity(match[1]);
    const end = parseQuantity(match[2]);
    if (start === null || end === null || match.index === undefined) continue;
    const low = Math.min(start, end);
    const high = Math.max(start, end);
    const seconds = toSeconds(low, match[3]);
    const windowSeconds = toSeconds(high, match[3]);
    if (seconds === null || windowSeconds === null) continue;
    timers.push({
      seconds,
      windowSeconds,
      label: rangeLabel(low, high, match[3]),
    });
    covered.push([match.index, match.index + match[0].length]);
  }

  for (const match of text.matchAll(SINGLE)) {
    if (match.index === undefined) continue;
    const overlaps = covered.some(
      ([start, end]) => match.index! >= start && match.index! < end
    );
    if (overlaps) continue;
    const amount = parseQuantity(match[1]);
    if (amount === null) continue;
    const seconds = toSeconds(amount, match[2]);
    if (seconds === null) continue;
    timers.push({
      seconds,
      windowSeconds: seconds,
      label: formatDuration(seconds),
    });
  }

  return {
    timers,
    needsWatch: timers.length > 0 || WATCH.test(text),
  };
}

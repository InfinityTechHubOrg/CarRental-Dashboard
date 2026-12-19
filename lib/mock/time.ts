export const MIN = 60_000;
export const HOUR = 60 * MIN;
export const DAY = 24 * HOUR;

export interface Span {
  d?: number;
  h?: number;
  m?: number;
  s?: number;
}

export const spanMs = ({ d = 0, h = 0, m = 0, s = 0 }: Span) => d * DAY + h * HOUR + m * MIN + s * 1000;

/** Relative-time helpers anchored to the moment the demo is opened (or reset). */
export function clock(now: number) {
  return {
    ago: (span: Span) => now - spanMs(span),
    fromNow: (span: Span) => now + spanMs(span),
  };
}

export const MAX_SCHOOL_LOGOS = 6;

export function normalizeSchoolLogos(...sources: unknown[]): string[] {
  const result: string[] = [];
  for (const source of sources) {
    const values = Array.isArray(source) ? source : typeof source === 'string' && source.trim() ? [source] : [];
    for (const value of values) {
      if (typeof value !== 'string') continue;
      const clean = value.trim();
      if (clean && !result.includes(clean)) result.push(clean);
    }
  }
  return result.slice(0, MAX_SCHOOL_LOGOS);
}

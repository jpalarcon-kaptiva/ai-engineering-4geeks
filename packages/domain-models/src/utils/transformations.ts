export interface NumericSummary {
  count: number;
  total: number;
  average: number | null;
  minimum: number | null;
  maximum: number | null;
}

export function countBy<T, K>(items: readonly T[], select: (item: T) => K): Map<K, number> {
  return items.reduce((counts: Map<K, number>, item: T): Map<K, number> => {
    const key: K = select(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
    return counts;
  }, new Map<K, number>());
}

export function summarize<T>(items: readonly T[], select: (item: T) => number): NumericSummary {
  return items.reduce((summary: NumericSummary, item: T): NumericSummary => {
    const value: number = select(item);
    if (!Number.isFinite(value)) throw new RangeError("Non-finite numeric value");
    const count: number = summary.count + 1;
    const total: number = summary.total + value;
    if (!Number.isFinite(total)) throw new RangeError("Non-finite aggregate");
    return {
      count,
      total,
      average: total / count,
      minimum: summary.minimum === null ? value : Math.min(summary.minimum, value),
      maximum: summary.maximum === null ? value : Math.max(summary.maximum, value)
    };
  }, { count: 0, total: 0, average: null, minimum: null, maximum: null });
}

export function sumBy<T>(items: readonly T[], select: (item: T) => number): number {
  return summarize(items, select).total;
}

export function averageBy<T>(items: readonly T[], select: (item: T) => number): number | null {
  return summarize(items, select).average;
}

export function minBy<T>(items: readonly T[], select: (item: T) => number): number | null {
  return summarize(items, select).minimum;
}

export function maxBy<T>(items: readonly T[], select: (item: T) => number): number | null {
  return summarize(items, select).maximum;
}

export type Predicate<T> = (item: T) => boolean;
export type Comparator<T> = (left: T, right: T) => number;
export type Direction = "asc" | "desc";
export type SortValue = string | number | null | undefined;

export function filterBy<T>(
  items: readonly T[],
  ...conditions: readonly Predicate<T>[]
): T[] {
  return items.filter((item: T): boolean => conditions.every(
    (condition: Predicate<T>): boolean => condition(item)
  ));
}

export function compareValues(left: SortValue, right: SortValue, direction: Direction = "asc"): number {
  if (typeof left === "number" && !Number.isFinite(left) ||
      typeof right === "number" && !Number.isFinite(right)) {
    throw new RangeError("Non-finite sort value");
  }
  if (left == null) return right == null ? 0 : 1;
  if (right == null) return -1;
  if (typeof left !== typeof right) throw new TypeError("Incompatible sort values");
  const result: number = left < right ? -1 : left > right ? 1 : 0;
  return direction === "asc" ? result : -result;
}

export function byField<T>(
  select: (item: T) => SortValue,
  direction: Direction = "asc"
): Comparator<T> {
  return (left: T, right: T): number => compareValues(select(left), select(right), direction);
}

export function sortBy<T>(items: readonly T[], ...criteria: readonly Comparator<T>[]): T[] {
  return [...items].sort((left: T, right: T): number => {
    for (const compare of criteria) {
      const result: number = compare(left, right);
      if (result !== 0) return result;
    }
    return 0;
  });
}

export function groupBy<T, K>(items: readonly T[], select: (item: T) => K): Map<K, T[]> {
  const groups: Map<K, T[]> = new Map<K, T[]>();
  for (const item of items) {
    const key: K = select(item);
    const group: T[] | undefined = groups.get(key);
    if (group === undefined) groups.set(key, [item]);
    else group.push(item);
  }
  return groups;
}

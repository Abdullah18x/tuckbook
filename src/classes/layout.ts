export type Span = { start: number; end: number };
export type Placed<T> = T & { column: number; columns: number };

/** Minutes since midnight. */
export function toMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Puts things that overlap side by side. Each overlapping group shares the width equally. */
export function placeSideBySide<T extends Span>(items: T[]): Placed<T>[] {
  const placed: Placed<T>[] = [];
  let group: Placed<T>[] = [];
  let columnEnds: number[] = [];
  const closeGroup = () => {
    for (const item of group) item.columns = columnEnds.length;
    placed.push(...group);
    group = [];
    columnEnds = [];
  };
  for (const item of [...items].sort((a, b) => a.start - b.start || b.end - a.end)) {
    if (columnEnds.every((end) => end <= item.start)) closeGroup();
    const free = columnEnds.findIndex((end) => end <= item.start);
    const column = free === -1 ? columnEnds.length : free;
    columnEnds[column] = item.end;
    group.push({ ...item, column, columns: 1 });
  }
  closeGroup();
  return placed;
}

/** The hours to draw: 8 to 18, stretched to fit anything earlier or later. */
export function hourRange(items: Span[]): { first: number; last: number } {
  return {
    first: Math.min(8, ...items.map((item) => Math.floor(item.start / 60))),
    last: Math.max(18, ...items.map((item) => Math.ceil(item.end / 60))),
  };
}

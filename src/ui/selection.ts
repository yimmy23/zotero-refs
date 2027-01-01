/**
 * Which rows of a list are chosen and which one the keyboard is on. It knows
 * the rows only by what they stand for, so it outlives any redrawing.
 */
export class Selection<T> {
  /** The row the keyboard is on; where a click or a key went last. */
  active?: T;
  /** Where a range starts. */
  private anchor?: T;
  private readonly chosen = new Set<T>();

  /** Everything the list shows, in the order it shows it. */
  constructor(private readonly rows: () => readonly T[]) {}

  has(row: T) {
    return this.chosen.has(row);
  }

  get size() {
    return this.chosen.size;
  }

  /** In the order of the list, not in the order of the clicks. */
  all(): T[] {
    return this.rows().filter((row) => this.chosen.has(row));
  }

  clear() {
    this.chosen.clear();
    this.anchor = undefined;
  }

  only(...rows: T[]) {
    this.chosen.clear();
    for (const row of rows) this.chosen.add(row);
    this.active = this.anchor = rows[0];
  }

  toggle(row: T) {
    if (!this.chosen.delete(row)) this.chosen.add(row);
    this.active = this.anchor = row;
  }

  /** From where the range started up to this row, and nothing else. */
  extend(row: T) {
    const rows = this.rows();
    const start = rows.indexOf(this.anchor ?? this.active ?? row);
    const end = rows.indexOf(row);
    if (start < 0 || end < 0) return this.only(row);
    this.chosen.clear();
    for (let at = Math.min(start, end); at <= Math.max(start, end); at++)
      this.chosen.add(rows[at]);
    this.anchor = rows[start];
    this.active = row;
  }

  everything() {
    for (const row of this.rows()) this.chosen.add(row);
    this.active ??= this.rows()[0];
  }

  /** The row that many steps away, no further than the ends. */
  step(by: number): T | undefined {
    const rows = this.rows();
    if (!rows.length) return undefined;
    const at = this.active === undefined ? -1 : rows.indexOf(this.active);
    if (at < 0) return rows[by > 0 ? 0 : rows.length - 1];
    return rows[Math.min(rows.length - 1, Math.max(0, at + by))];
  }

  /** Forget the rows that are gone. True if a chosen one was among them. */
  prune(): boolean {
    const shown = new Set(this.rows());
    const before = this.chosen.size;
    for (const row of this.chosen) if (!shown.has(row)) this.chosen.delete(row);
    if (this.active !== undefined && !shown.has(this.active))
      this.active = undefined;
    if (this.anchor !== undefined && !shown.has(this.anchor))
      this.anchor = undefined;
    return this.chosen.size < before;
  }
}

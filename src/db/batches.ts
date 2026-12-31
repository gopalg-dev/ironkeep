/** SQLite takes a limited number of values in one statement; the widest row here has thirteen. */
const ROWS_AT_ONCE = 70

/** `rows` in as few inserts as the limit allows. */
export async function inBatches<T>(rows: T[], insert: (batch: T[]) => PromiseLike<unknown>): Promise<void> {
  for (let i = 0; i < rows.length; i += ROWS_AT_ONCE) await insert(rows.slice(i, i + ROWS_AT_ONCE))
}

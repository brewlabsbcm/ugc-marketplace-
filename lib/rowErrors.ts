/**
 * Turns react-hook-form's errors for a list field into { rowIndex: message }.
 *
 * react-hook-form keeps row errors in a sparse array: only rows with an
 * error are filled. `map()` keeps the holes, and `Object.fromEntries()` on
 * a hole throws, which crashed the creator form the moment a new, empty
 * social profile row was added. `forEach` skips holes.
 */
export function rowErrors<T>(
  list: unknown,
  message: (entry: T) => string | undefined
): Record<number, string | undefined> | undefined {
  if (!Array.isArray(list)) return undefined;
  const out: Record<number, string | undefined> = {};
  (list as T[]).forEach((entry, i) => {
    if (entry) out[i] = message(entry);
  });
  return out;
}

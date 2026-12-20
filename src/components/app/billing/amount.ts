/** "49.99" as cents, or null when it is not dollars and cents. */
export function toCents(text: string): number | null {
  const clean = text.trim();
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
  const [whole, part = ""] = clean.split(".");
  // Never through a float: 19.99 * 100 is not 1999.
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}

export const toText = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));

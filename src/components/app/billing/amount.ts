/**
 * "49.99" or "1,250" as cents, or null when it is not clearly dollars and
 * cents. "25,00" is refused rather than tidied: dropping the comma would make
 * twenty-five into two and a half thousand.
 */
export function toCents(text: string): number | null {
  const typed = text.trim().replace(/^\$\s*/, "");
  if (!/^(\d{1,7}|\d{1,3}(,\d{3})+)(\.\d{1,2})?$/.test(typed)) return null;
  const clean = typed.replace(/,/g, "");
  const [whole, part = ""] = clean.split(".");
  // Never through a float: 19.99 * 100 is not 1999.
  return Number(whole) * 100 + Number(part.padEnd(2, "0"));
}

export const toText = (cents: number) => (cents % 100 ? (cents / 100).toFixed(2) : String(cents / 100));

/** "4,500,000.00€" -> 4500000 */
export function parsePrice(text: string): number {
  const value = Number(text.replace(/[^\d.-]/g, ''));
  if (!/\d/.test(text) || Number.isNaN(value)) throw new Error(`Not a price: "${text}"`);
  return value;
}

// "49.50" → 4950. Returns null for anything that is not a number, so the server answers with a field error.
export function toCents(text) {
  const number = Number.parseFloat(String(text).replace(',', '.'));
  return Number.isFinite(number) ? Math.round(number * 100) : null;
}

export const toDollars = (cents) => (cents / 100).toFixed(2);

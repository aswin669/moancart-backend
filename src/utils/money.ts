export const storeCurrency = (): string => process.env.CURRENCY || 'INR';

/** Written as on the website: rupees without ".00". */
export function formatMoney(amount: number, currency = storeCurrency()): string {
  const rupees = currency === 'INR';
  return new Intl.NumberFormat(rupees ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    ...(rupees && Number.isInteger(amount) ? { maximumFractionDigits: 0 } : {}),
  }).format(amount);
}

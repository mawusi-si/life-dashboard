const UNITS = /(kg|km|steps|hours|hour|hrs|hr|h|litres|litre|l|pages|g)$/;
const MONEY = /^(gh₵|ghs|₵|\$|€|£|₦|₹|usd|eur|gbp)/;

// Reads what people type: 1,250 or 1 250, 79,5, 10k, 7:30 for seven and a half hours.
// Anything unclear is null, never a guess from part of it.
export function parseNumber(value) {
  let t = String(value ?? '').toLowerCase().replace(/\s/g, '').replace(MONEY, '').replace(UNITS, '');
  const time = /^(\d{1,2}):([0-5]\d)$/.exec(t);
  if (time) return Math.round((+time[1] + time[2] / 60) * 100) / 100;
  if (/^-?\d+,\d{1,2}$/.test(t)) t = t.replace(',', '.');
  else if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replaceAll(',', '');
  const thousands = /^(-?(?:\d+\.?\d*|\.\d+))k$/.exec(t);
  if (thousands) return Math.round(thousands[1] * 1000);
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : null;
}

const SIGNS = { GHS: 'GH₵', USD: '$', EUR: '€', GBP: '£', NGN: '₦', KES: 'KSh ', ZAR: 'R', CAD: 'CA$', AUD: 'A$', INR: '₹' };
export function formatMoney(amount, currency = 'GHS') {
  const size = Math.abs(amount), cents = size < 100 && size % 1 !== 0;
  const digits = size.toLocaleString('en-GB', { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
  return `${amount < 0 && digits !== '0' ? '−' : ''}${SIGNS[currency] ?? `${currency} `}${digits}`;
}

// Money is added in whole pesewas or cents, so 0.1 + 0.2 stays 0.3.
export const sumMoney = (amounts) => amounts.reduce((total, a) => total + Math.round((a || 0) * 100), 0) / 100;

// Doubles or halves the amount at the start of each line of a recipe: "1 1/2 cups", "250 g".
export function scaleRecipe(text, factor) {
  return text.split('\n').map((line) => line.replace(/^(\s*)(?:(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+(?:\.\d+)?))/, (all, space, whole, n1, d1, n2, d2, plain) => {
    const amount = whole ? +whole + n1 / d1 : n2 ? n2 / d2 : +plain;
    return Number.isFinite(amount) ? space + Number((amount * factor).toFixed(2)) : all;
  })).join('\n');
}

import { addMonths } from './dates.js';

// What to save when a bill is taken off the list from a month on. null deletes it.
// A bill that was ever paid is kept, so earlier months still add up.
export const endBill = (bill, month) => (Object.keys(bill.paid ?? {}).length ? { to: addMonths(month, -1) } : null);

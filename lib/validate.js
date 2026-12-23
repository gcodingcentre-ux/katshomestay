const DATE = /^\d{4}-\d{2}-\d{2}$/;

export const isDate = (s) =>
  typeof s === 'string' && DATE.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export const todayIST = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });

export const nightsBetween = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

// Returns an error message, or null when the stay is valid.
export function checkStay(checkIn, checkOut) {
  if (!isDate(checkIn) || !isDate(checkOut)) return 'Please choose valid dates.';
  if (checkIn < todayIST()) return 'Check-in cannot be in the past.';
  const n = nightsBetween(checkIn, checkOut);
  if (n < 1) return 'Check-out must be after check-in.';
  if (n > 30) return 'For stays longer than 30 nights, please message us directly.';
  return null;
}

export function cleanPhone(p) {
  const d = String(p ?? '').replace(/[^\d+]/g, '');
  return /^\+?\d{10,15}$/.test(d) ? d : null;
}

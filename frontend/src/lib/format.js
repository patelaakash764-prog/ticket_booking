/** Pure helpers shared by pages — kept free of React so they are easy to unit test. */

export const formatPrice = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(n);

export const formatDateTime = (iso) =>
  new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(iso));

export const dateParts = (iso) => {
  const d = new Date(iso);
  return {
    day: d.getDate(),
    month: d.toLocaleString('en-IN', { month: 'short' }),
    time: d.toLocaleString('en-IN', { hour: 'numeric', minute: '2-digit' }),
  };
};

export const hasStarted = (iso, now = new Date()) => new Date(iso) <= now;

/** Why the Book button is disabled, or null if booking is possible. */
export const bookBlockedReason = (event, now = new Date()) => {
  if (hasStarted(event.dateTime, now)) return 'Already started';
  if (event.seatsAvailable < 1) return 'Sold out';
  return null;
};

export const canCancel = (booking, now = new Date()) =>
  booking.status === 'confirmed' && !hasStarted(booking.event.dateTime, now);

/** ISO string -> value for <input type="datetime-local"> (local time). */
export const toLocalInput = (iso) => {
  const d = new Date(iso);
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 16);
};

export const CATEGORIES = ['concert', 'conference', 'sports', 'theatre', 'other'];

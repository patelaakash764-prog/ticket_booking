import { bookBlockedReason, dateParts, formatDateTime, formatPrice } from '../lib/format';

/** A ticket-shaped card: date block, perforation, details, price stub. */
export default function EventCard({ event, onBook }) {
  const { day, month, time } = dateParts(event.dateTime);
  const blocked = bookBlockedReason(event);
  const low = !blocked && event.seatsAvailable <= 10;
  return (
    <article className="ticket flex overflow-visible rounded-xl bg-white shadow-sm">
      <div className="flex w-[5.25rem] shrink-0 flex-col items-center justify-center rounded-l-xl bg-ink py-4 text-white">
        <span className="font-display text-4xl font-extrabold leading-none">{day}</span>
        <span className="mt-1 text-sm font-bold text-stub">{month}</span>
        <span className="mt-2 text-[11px] text-white/70">{time}</span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col border-l-2 border-dashed border-ink/20 p-4">
        <p className="text-xs font-bold capitalize text-violet">{event.category} · {event.code}</p>
        <h3 className="mt-0.5 text-xl font-bold leading-snug">{event.name}</h3>
        <p className="text-sm text-ink/70">{event.venue}</p>
        <p className="sr-only">{formatDateTime(event.dateTime)}</p>
        <div className="mt-auto flex flex-wrap items-end justify-between gap-3 pt-4">
          <div>
            <span className="inline-block rounded bg-stub px-2 py-0.5 font-display text-lg font-extrabold">{formatPrice(event.price)}</span>
            <p className={`mt-1 text-xs font-bold ${blocked === 'Sold out' ? 'text-danger' : low ? 'text-danger' : 'text-ink/60'}`}>
              {blocked === 'Sold out' ? 'No seats left' : `${event.seatsAvailable} seats left`}
            </p>
          </div>
          <button className="btn-primary" disabled={!!blocked} onClick={() => onBook(event)}>{blocked ?? 'Book'}</button>
        </div>
      </div>
    </article>
  );
}

import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useToast } from '../context';
import { canCancel, formatDateTime, formatPrice } from '../lib/format';

export default function MyBookings() {
  const toast = useToast();
  const [bookings, setBookings] = useState(null);
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try { setBookings(await api.myBookings()); } catch (err) { toast(err.message, 'error'); setBookings([]); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const cancel = async (b) => {
    setBusy(true);
    try { await api.cancelBooking(b.id); toast(`Cancelled your booking for ${b.event.name}`); setConfirming(null); await load(); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <>
      <h1 className="text-4xl font-extrabold sm:text-5xl">My bookings</h1>
      {bookings === null && <p className="mt-6 text-ink/60">Loading…</p>}
      {bookings?.length === 0 && (
        <div className="mt-6 rounded-xl border-2 border-dashed border-ink/20 p-10 text-center">
          <p className="font-display text-2xl font-bold">You haven't booked anything yet</p>
          <Link to="/" className="btn-primary mt-4">Browse events</Link>
        </div>
      )}
      <ul className="mt-6 space-y-4">
        {bookings?.map((b) => {
          const cancelled = b.status === 'cancelled';
          return (
            <li key={b.id} className={`rounded-xl bg-white p-5 shadow-sm ${cancelled ? 'opacity-70' : ''}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h2 className={`text-xl font-bold ${cancelled ? 'line-through' : ''}`}>{b.event.name}</h2>
                  <p className="text-sm text-ink/70">{b.event.venue} · {formatDateTime(b.event.dateTime)}</p>
                </div>
                <span className={`rounded-full px-3 py-1 text-xs font-bold ${cancelled ? 'bg-ink/10 text-ink/70' : 'bg-ok/15 text-ok'}`}>{cancelled ? 'Cancelled' : 'Confirmed'}</span>
              </div>
              <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-dashed border-ink/20 pt-4 text-sm sm:grid-cols-4">
                <div><dt className="text-ink/60">Tickets</dt><dd className="font-bold">{b.tickets}</dd></div>
                <div><dt className="text-ink/60">Total paid</dt><dd className="font-bold">{formatPrice(b.totalPrice)}</dd></div>
                <div><dt className="text-ink/60">Booked on</dt><dd className="font-bold">{formatDateTime(b.bookedAt)}</dd></div>
                <div className="flex items-end justify-end">
                  {canCancel(b) && (confirming === b.id ? (
                    <div className="flex gap-2">
                      <button className="btn-ghost" onClick={() => setConfirming(null)}>Keep</button>
                      <button className="btn-danger" disabled={busy} onClick={() => cancel(b)}>Yes, cancel</button>
                    </div>
                  ) : <button className="btn-ghost" onClick={() => setConfirming(b.id)}>Cancel booking</button>)}
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    </>
  );
}

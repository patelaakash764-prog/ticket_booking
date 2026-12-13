import { useState } from 'react';
import { api } from '../api';
import { useToast } from '../context';
import { formatPrice } from '../lib/format';
import Modal from './Modal';

export default function BookDialog({ event, onClose, onBooked }) {
  const toast = useToast();
  const [tickets, setTickets] = useState(1);
  const [busy, setBusy] = useState(false);
  const max = event.seatsAvailable;
  const clamp = (n) => Math.min(max, Math.max(1, Number.isFinite(n) ? n : 1));

  const confirm = async () => {
    setBusy(true);
    try {
      await api.book(event.id, tickets);
      toast(`Booked ${tickets} ticket${tickets > 1 ? 's' : ''} for ${event.name}`);
      onBooked();
    } catch (err) { toast(err.message, 'error'); setBusy(false); }
  };

  return (
    <Modal title="How many tickets?" onClose={onClose}>
      <p className="font-bold">{event.name}</p>
      <p className="mb-5 text-sm text-ink/70">{event.venue} · {formatPrice(event.price)} each · {max} left</p>
      <div className="flex items-center justify-center gap-3">
        <button className="btn-ghost h-11 w-11 !p-0 text-xl" aria-label="One fewer" onClick={() => setTickets(clamp(tickets - 1))} disabled={tickets <= 1}>−</button>
        <input aria-label="Number of tickets" type="number" min="1" max={max} value={tickets} onChange={(e) => setTickets(clamp(parseInt(e.target.value, 10)))} className="field w-20 text-center font-display text-2xl font-bold" />
        <button className="btn-ghost h-11 w-11 !p-0 text-xl" aria-label="One more" onClick={() => setTickets(clamp(tickets + 1))} disabled={tickets >= max}>+</button>
      </div>
      <p className="mt-5 flex items-baseline justify-between border-t border-dashed border-ink/20 pt-4">
        <span className="text-sm text-ink/70">Total</span>
        <span className="font-display text-3xl font-extrabold">{formatPrice(event.price * tickets)}</span>
      </p>
      <div className="mt-5 flex gap-2">
        <button className="btn-ghost flex-1" onClick={onClose}>Not now</button>
        <button className="btn-primary flex-1" onClick={confirm} disabled={busy}>{busy ? 'Booking…' : 'Confirm booking'}</button>
      </div>
    </Modal>
  );
}

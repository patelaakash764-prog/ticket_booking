import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import { useToast } from '../context';
import { CATEGORIES, formatDateTime, formatPrice, toLocalInput } from '../lib/format';

const blank = { code: '', name: '', venue: '', category: 'concert', dateTime: '', price: '', seats: '' };

export default function Admin() {
  const toast = useToast();
  const [events, setEvents] = useState([]);
  const [form, setForm] = useState(blank);
  const [editingId, setEditingId] = useState(null);
  const [seatInputs, setSeatInputs] = useState({});
  const [deleting, setDeleting] = useState(null);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const load = useCallback(async () => {
    try { setEvents(await api.searchEvents({})); } catch (err) { toast(err.message, 'error'); }
  }, [toast]);
  useEffect(() => { load(); }, [load]);

  const run = async (fn, okMessage) => {
    try { await fn(); toast(okMessage); await load(); return true; }
    catch (err) { toast(err.message, 'error'); return false; }
  };

  const submit = async (e) => {
    e.preventDefault();
    const payload = { ...form, dateTime: new Date(form.dateTime).toISOString(), price: Number(form.price), seats: Number(form.seats) };
    const ok = await run(() => (editingId ? api.updateEvent(editingId, payload) : api.createEvent(payload)), editingId ? 'Event updated' : 'Event created');
    if (ok) { setForm(blank); setEditingId(null); }
  };

  const edit = (ev) => {
    setEditingId(ev.id);
    setForm({ code: ev.code, name: ev.name, venue: ev.venue, category: ev.category, dateTime: toLocalInput(ev.dateTime), price: String(ev.price), seats: String(ev.seatsAvailable) });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <h1 className="text-4xl font-extrabold sm:text-5xl">Manage events</h1>

      <form onSubmit={submit} className="mt-6 grid gap-3 rounded-xl bg-white p-5 shadow-sm sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="text-xl font-bold sm:col-span-2 lg:col-span-4">{editingId ? 'Edit event' : 'Add an event'}</h2>
        <div><label className="label" htmlFor="a-code">Event code</label><input id="a-code" className="field" required value={form.code} onChange={set('code')} placeholder="CON-010" /></div>
        <div className="lg:col-span-2"><label className="label" htmlFor="a-name">Name</label><input id="a-name" className="field" required value={form.name} onChange={set('name')} /></div>
        <div><label className="label" htmlFor="a-cat">Category</label>
          <select id="a-cat" className="field capitalize" value={form.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="lg:col-span-2"><label className="label" htmlFor="a-venue">Venue</label><input id="a-venue" className="field" required value={form.venue} onChange={set('venue')} /></div>
        <div><label className="label" htmlFor="a-dt">Date and time</label><input id="a-dt" type="datetime-local" className="field" required value={form.dateTime} onChange={set('dateTime')} /></div>
        <div><label className="label" htmlFor="a-price">Ticket price (₹)</label><input id="a-price" type="number" min="0" step="0.01" className="field" required value={form.price} onChange={set('price')} /></div>
        <div><label className="label" htmlFor="a-seats">{editingId ? 'Seats available' : 'Seats'}</label><input id="a-seats" type="number" min="0" step="1" className="field" required value={form.seats} onChange={set('seats')} /></div>
        <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-3">
          <button className="btn-primary">{editingId ? 'Save changes' : 'Create event'}</button>
          {editingId && <button type="button" className="btn-ghost" onClick={() => { setEditingId(null); setForm(blank); }}>Cancel edit</button>}
        </div>
      </form>

      <h2 className="mt-10 text-2xl font-bold">Upcoming events ({events.length})</h2>
      {events.length === 0 && <p className="mt-2 text-ink/70">No upcoming events. Add one above.</p>}
      <ul className="mt-4 space-y-3">
        {events.map((ev) => (
          <li key={ev.id} className="rounded-xl bg-white p-4 shadow-sm">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-bold capitalize text-violet">{ev.category} · {ev.code}</p>
                <h3 className="text-lg font-bold">{ev.name}</h3>
                <p className="text-sm text-ink/70">{ev.venue} · {formatDateTime(ev.dateTime)} · {formatPrice(ev.price)} · <strong>{ev.seatsAvailable}</strong> seats left</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <label className="sr-only" htmlFor={`s-${ev.id}`}>Seats to add</label>
                <input id={`s-${ev.id}`} type="number" min="1" placeholder="Seats" className="field w-24" value={seatInputs[ev.id] ?? ''} onChange={(e) => setSeatInputs({ ...seatInputs, [ev.id]: e.target.value })} />
                <button className="btn-ghost" disabled={!seatInputs[ev.id]} onClick={() => run(() => api.addSeats(ev.id, Number(seatInputs[ev.id])), 'Seats added').then((ok) => ok && setSeatInputs({ ...seatInputs, [ev.id]: '' }))}>Add seats</button>
                <button className="btn-ghost" onClick={() => edit(ev)}>Edit</button>
                {deleting === ev.id ? (
                  <><button className="btn-danger" onClick={() => run(() => api.deleteEvent(ev.id), 'Event deleted').then(() => setDeleting(null))}>Confirm delete</button>
                    <button className="btn-ghost" onClick={() => setDeleting(null)}>Keep</button></>
                ) : <button className="btn-ghost text-danger" onClick={() => setDeleting(ev.id)}>Delete</button>}
              </div>
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

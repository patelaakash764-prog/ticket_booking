import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import BookDialog from '../components/BookDialog';
import EventCard from '../components/EventCard';
import { useToast } from '../context';
import { CATEGORIES } from '../lib/format';

const EMPTY = { q: '', venue: '', category: '', from: '', to: '', minPrice: '', maxPrice: '' };

export default function Events() {
  const toast = useToast();
  const [filters, setFilters] = useState(EMPTY);
  const [events, setEvents] = useState(null);
  const [booking, setBooking] = useState(null);
  const set = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });

  const load = useCallback(async (f) => {
    try { setEvents(await api.searchEvents(f)); }
    catch (err) { toast(err.message, 'error'); setEvents([]); }
  }, [toast]);

  // Debounce so typing does not fire a request per keystroke.
  useEffect(() => { const t = setTimeout(() => load(filters), 300); return () => clearTimeout(t); }, [filters, load]);

  const active = JSON.stringify(filters) !== JSON.stringify(EMPTY);

  return (
    <>
      <h1 className="text-4xl font-extrabold sm:text-5xl">What's on</h1>
      <p className="mt-1 text-ink/70">Upcoming events, soonest first.</p>

      <form className="mt-6 grid gap-3 rounded-xl bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-4" onSubmit={(e) => e.preventDefault()} role="search" aria-label="Filter events">
        <div className="lg:col-span-2"><label className="label" htmlFor="q">Event name</label><input id="q" className="field" placeholder="Try “jazz”" value={filters.q} onChange={set('q')} /></div>
        <div><label className="label" htmlFor="venue">Venue</label><input id="venue" className="field" value={filters.venue} onChange={set('venue')} /></div>
        <div><label className="label" htmlFor="cat">Category</label>
          <select id="cat" className="field capitalize" value={filters.category} onChange={set('category')}>
            <option value="">All categories</option>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select></div>
        <div><label className="label" htmlFor="from">From</label><input id="from" type="date" className="field" value={filters.from} onChange={set('from')} /></div>
        <div><label className="label" htmlFor="to">To</label><input id="to" type="date" className="field" value={filters.to} onChange={set('to')} /></div>
        <div><label className="label" htmlFor="min">Min price (₹)</label><input id="min" type="number" min="0" className="field" value={filters.minPrice} onChange={set('minPrice')} /></div>
        <div><label className="label" htmlFor="max">Max price (₹)</label>
          <div className="flex gap-2"><input id="max" type="number" min="0" className="field" value={filters.maxPrice} onChange={set('maxPrice')} />
            {active && <button type="button" className="btn-ghost shrink-0" onClick={() => setFilters(EMPTY)}>Clear</button>}</div></div>
      </form>

      <section className="mt-8" aria-live="polite">
        {events === null && <p className="text-ink/60">Loading events…</p>}
        {events?.length === 0 && (
          <div className="rounded-xl border-2 border-dashed border-ink/20 p-10 text-center">
            <p className="font-display text-2xl font-bold">{active ? 'Nothing matches those filters' : 'No upcoming events yet'}</p>
            <p className="mt-1 text-ink/70">{active ? 'Widen the dates or price range, or clear the filters.' : 'Check back soon.'}</p>
          </div>
        )}
        <div className="grid gap-6 lg:grid-cols-2">
          {events?.map((ev) => <EventCard key={ev.id} event={ev} onBook={setBooking} />)}
        </div>
      </section>

      {booking && <BookDialog event={booking} onClose={() => setBooking(null)} onBooked={() => { setBooking(null); load(filters); }} />}
    </>
  );
}

import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../context';

const link = ({ isActive }) =>
  `rounded-md px-3 py-1.5 text-sm font-bold transition ${isActive ? 'bg-white text-ink' : 'text-white/75 hover:text-white'}`;

export default function Navbar() {
  const { user, logout } = useAuth();
  return (
    <header className="bg-ink">
      <nav className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-3 sm:px-6" aria-label="Main">
        <Link to="/" className="font-display text-2xl font-extrabold text-stub">Stubby</Link>
        <div className="flex flex-wrap items-center gap-1">
          {user ? (
            <>
              <NavLink to="/" end className={link}>Events</NavLink>
              <NavLink to="/bookings" className={link}>My bookings</NavLink>
              {user.role === 'admin' && <NavLink to="/admin" className={link}>Manage events</NavLink>}
              <span className="ml-2 hidden text-sm text-white/60 sm:inline">{user.name}</span>
              <button onClick={logout} className="ml-1 rounded-md border border-white/30 px-3 py-1.5 text-sm font-bold text-white hover:bg-white/10">Log out</button>
            </>
          ) : (
            <>
              <NavLink to="/login" className={link}>Log in</NavLink>
              <NavLink to="/register" className={link}>Sign up</NavLink>
            </>
          )}
        </div>
      </nav>
    </header>
  );
}

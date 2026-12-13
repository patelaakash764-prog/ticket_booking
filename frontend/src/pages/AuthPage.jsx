import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth, useToast } from '../context';

export default function AuthPage({ mode }) {
  const isLogin = mode === 'login';
  const { login, register } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    try { await (isLogin ? login(form) : register(form)); }
    catch (err) { toast(err.message, 'error'); }
    finally { setBusy(false); }
  };

  return (
    <div className="mx-auto mt-6 grid max-w-4xl overflow-hidden rounded-2xl bg-white shadow-sm md:grid-cols-2">
      <div className="bg-violet p-8 text-white md:p-10">
        <h1 className="text-4xl font-extrabold leading-tight">{isLogin ? 'Your seat is waiting.' : 'Get in before it sells out.'}</h1>
        <p className="mt-4 max-w-xs text-white/80">Concerts, conferences, matches and plays — book in two taps, cancel any time before doors open.</p>
      </div>
      <form onSubmit={submit} className="space-y-4 p-8 md:p-10">
        <h2 className="text-2xl font-bold">{isLogin ? 'Log in' : 'Create your account'}</h2>
        {!isLogin && (
          <div><label className="label" htmlFor="name">Full name</label>
            <input id="name" className="field" required value={form.name} onChange={set('name')} autoComplete="name" /></div>
        )}
        <div><label className="label" htmlFor="email">Email</label>
          <input id="email" type="email" className="field" required value={form.email} onChange={set('email')} autoComplete="email" /></div>
        <div><label className="label" htmlFor="password">Password {!isLogin && <span className="font-normal">(8+ characters)</span>}</label>
          <input id="password" type="password" className="field" required minLength={isLogin ? 1 : 8} value={form.password} onChange={set('password')} autoComplete={isLogin ? 'current-password' : 'new-password'} /></div>
        <button className="btn-primary w-full" disabled={busy}>{busy ? 'Please wait…' : isLogin ? 'Log in' : 'Create account'}</button>
        <p className="text-sm text-ink/70">
          {isLogin ? 'New here? ' : 'Already registered? '}
          <Link className="font-bold text-violet underline" to={isLogin ? '/register' : '/login'}>{isLogin ? 'Create an account' : 'Log in'}</Link>
        </p>
      </form>
    </div>
  );
}

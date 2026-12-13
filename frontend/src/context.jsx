import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api, tokenStore } from './api';

const AuthCtx = createContext(null);
const ToastCtx = createContext(() => {});
export const useAuth = () => useContext(AuthCtx);
export const useToast = () => useContext(ToastCtx);

const USER_KEY = 'stubby.user';
const loadUser = () => { try { return JSON.parse(localStorage.getItem(USER_KEY)); } catch { return null; } };

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (tokenStore.get() ? loadUser() : null));

  const logout = useCallback(() => { tokenStore.clear(); localStorage.removeItem(USER_KEY); setUser(null); }, []);
  const startSession = ({ token, user: u }) => { tokenStore.set(token); localStorage.setItem(USER_KEY, JSON.stringify(u)); setUser(u); };

  const value = useMemo(() => ({
    user,
    logout,
    login: async (b) => startSession(await api.login(b)),
    register: async (b) => { await api.register(b); startSession(await api.login({ email: b.email, password: b.password })); },
  }), [user, logout]);

  // An expired token anywhere in the app signs the user out.
  useEffect(() => { window.addEventListener('stubby:unauthorized', logout); return () => window.removeEventListener('stubby:unauthorized', logout); }, [logout]);

  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null);
  const show = useCallback((message, tone = 'ok') => {
    setToast({ message, tone, id: Date.now() });
  }, []);
  useEffect(() => { if (!toast) return; const t = setTimeout(() => setToast(null), 4000); return () => clearTimeout(t); }, [toast]);
  return (
    <ToastCtx.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-50 flex justify-center px-4">
        {toast && (
          <div className={`pointer-events-auto rounded-lg px-4 py-3 text-sm font-bold text-white shadow-lg ${toast.tone === 'error' ? 'bg-danger' : 'bg-ink'}`}>
            {toast.message}
          </div>
        )}
      </div>
    </ToastCtx.Provider>
  );
}

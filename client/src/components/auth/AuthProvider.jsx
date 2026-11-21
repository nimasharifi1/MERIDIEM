import { useCallback, useEffect, useMemo, useState } from 'react';

import { apiGet, apiSend } from '@/lib/api';
import { AuthContext } from '@/context/auth';

/*
  Holds who is signed in:  { ready, user }
   - ready: false until the first /api/auth/me answer, so a protected page can
            wait instead of flashing the sign-in screen at a signed-in user.
   - user:  { id, email, name, role } or null.

  The session cookie is HttpOnly: this code never sees it. It only asks the
  server who the cookie belongs to.
  shortcut: if /me fails (server down), we treat the visitor as signed out.
*/
export default function AuthProvider({ children }) {
  const [state, setState] = useState({ ready: false, user: null });

  useEffect(() => {
    const controller = new AbortController();

    apiGet('/api/auth/me', controller.signal)
      .then(({ user }) => setState({ ready: true, user }))
      .catch((error) => {
        if (error.name !== 'AbortError') setState({ ready: true, user: null });
      });

    return () => controller.abort();
  }, []);

  // Errors are thrown to the caller (the form), which shows them.
  const login = useCallback(async (email, password) => {
    const { user } = await apiSend('POST', '/api/auth/login', {
      email,
      password,
    });
    setState({ ready: true, user });
  }, []);

  const register = useCallback(async (name, email, password) => {
    const { user } = await apiSend('POST', '/api/auth/register', {
      name,
      email,
      password,
    });
    setState({ ready: true, user });
  }, []);

  const logout = useCallback(async () => {
    await apiSend('POST', '/api/auth/logout');
    setState({ ready: true, user: null });
  }, []);

  // For when the server returned a changed user (for example a new name).
  const updateUser = useCallback((user) => setState({ ready: true, user }), []);

  const value = useMemo(
    () => ({ ...state, login, register, logout, updateUser }),
    [state, login, register, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

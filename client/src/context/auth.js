import { createContext, useContext } from 'react';

// The provider component lives in components/auth/AuthProvider.jsx.
// Kept in a separate file so each file exports either components or helpers, not both.
export const AuthContext = createContext(null);

/** const { user, ready, login, register, logout } = useAuth() */
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside <AuthProvider>');
  return context;
}

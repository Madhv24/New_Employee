export type Role = 'admin' | 'employee';

export function saveAuth(token: string, user: { id: number; name: string; role: Role }) {
  localStorage.setItem('auth', JSON.stringify({ token, user }));
}

export function getAuth(): { token: string; user: { id: number; name: string; role: Role } } | null {
  const raw = localStorage.getItem('auth');
  return raw ? JSON.parse(raw) : null;
}

export function clearAuth() {
  localStorage.removeItem('auth');
}

export const API_URL = 'http://localhost:4000/api';



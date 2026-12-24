const AUTH_TOKEN_KEY = 'cf_auth_token';
const AUTH_USER_KEY = 'cf_auth_user';

export interface AuthUser {
  id: string;
  email: string;
  fullName?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  credits?: number;
  plan?: string;
}

export function getAccessToken(): string | null {
  try {
    return localStorage.getItem(AUTH_TOKEN_KEY);
  } catch {
    return null;
  }
}

export function getStoredUser(): AuthUser | null {
  try {
    const raw = localStorage.getItem(AUTH_USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function saveSession(token: string | null, user: AuthUser | null) {
  try {
    if (token && user) {
      localStorage.setItem(AUTH_TOKEN_KEY, token);
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user));
    } else {
      localStorage.removeItem(AUTH_TOKEN_KEY);
      localStorage.removeItem(AUTH_USER_KEY);
    }
  } catch {}
}

export async function getCurrentSession(): Promise<{ access_token: string; user: AuthUser } | null> {
  const token = getAccessToken();
  if (!token) return null;

  try {
    const res = await fetch('/api/auth/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      saveSession(null, null);
      return null;
    }
    const json = await res.json();
    if (json?.user) {
      saveSession(token, json.user);
      return { access_token: token, user: json.user };
    }
    saveSession(null, null);
    return null;
  } catch {
    const fallbackUser = getStoredUser();
    return fallbackUser ? { access_token: token, user: fallbackUser } : null;
  }
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  const session = await getCurrentSession();
  return session?.user || null;
}

export async function signUpWithEmail(email: string, password: string, fullName: string) {
  try {
    const res = await fetch('/api/auth/signup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, fullName }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) {
      return { data: null, error: { message: json?.error || 'Erreur lors de la création du compte.' } };
    }
    if (json.accessToken && json.user) {
      saveSession(json.accessToken, json.user);
    }
    return {
      data: {
        user: json.user,
        session: json.accessToken ? { access_token: json.accessToken } : null,
        requiresEmailConfirmation: Boolean(json.requiresEmailConfirmation),
      },
      error: null,
    };
  } catch {
    return { data: null, error: { message: 'Impossible de joindre le serveur d’authentification.' } };
  }
}

export async function signInWithEmail(email: string, password: string) {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json?.accessToken || !json?.user) {
      return { data: null, error: { message: json?.error || 'Email ou mot de passe incorrect.' } };
    }
    saveSession(json.accessToken, json.user);
    return {
      data: { user: json.user, session: { access_token: json.accessToken } },
      error: null,
    };
  } catch {
    return { data: null, error: { message: 'Impossible de joindre le serveur d’authentification.' } };
  }
}

export async function signOut() {
  saveSession(null, null);
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } catch {}
  return { error: null };
}

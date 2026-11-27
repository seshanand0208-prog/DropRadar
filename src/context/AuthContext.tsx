// src/context/AuthContext.tsx
import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { UserProfile } from '../types';
import { useTheme } from './ThemeContext';

interface AuthContextValue {
  user: UserProfile | null;
  token: string | null;
  loading: boolean;
  signInWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerWithEmail: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<Pick<UserProfile, 'name' | 'themePreference' | 'emailAlertsEnabled' | 'pushAlertsEnabled'>>) => Promise<void>;
  authFetch: (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);
  const [loading, setLoading] = useState(true);
  const { setTheme } = useTheme();

  const applyToken = useCallback((nextToken: string | null) => {
    tokenRef.current = nextToken;
    setToken(nextToken);
  }, []);

  const syncFirebaseUser = useCallback(async (idToken: string) => {
    const res = await fetch('/api/auth/sync', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
    });
    if (!res.ok) throw new Error('Failed to sync profile.');
    const data = await res.json();
    setUser(data.user);
    if (data.user?.themePreference === 'dark' || data.user?.themePreference === 'light') {
      setTheme(data.user.themePreference);
    }
  }, [setTheme]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          applyToken(idToken);
          await syncFirebaseUser(idToken);
        } catch (err) {
          console.error('Firebase auth sync error:', err);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, [applyToken, syncFirebaseUser]);

  const signInWithGoogle = async () => {
    const result = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await result.user.getIdToken();
    applyToken(idToken);
    await syncFirebaseUser(idToken);
  };

  const loginWithEmail = async (email: string, password: string) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Unable to sign in.');
    }
    applyToken(data.token);
    setUser(data.user);
    if (data.user?.themePreference === 'dark' || data.user?.themePreference === 'light') {
      setTheme(data.user.themePreference);
    }
  };

  const registerWithEmail = async (name: string, email: string, password: string) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data.error || 'Unable to create account.');
    }
    applyToken(data.token);
    setUser(data.user);
  };

  const signOut = async () => {
    try {
      await firebaseSignOut(auth);
    } catch {
      // ignore if signed in via email JWT
    }
    applyToken(null);
    setUser(null);
  };

  const authFetch = useCallback(async (input: RequestInfo | URL, init: RequestInit = {}) => {
    const headers = new Headers(init.headers);
    if (auth.currentUser) {
      const fresh = await auth.currentUser.getIdToken();
      tokenRef.current = fresh;
      headers.set('Authorization', `Bearer ${fresh}`);
    } else if (tokenRef.current) {
      headers.set('Authorization', `Bearer ${tokenRef.current}`);
    }
    if (!headers.has('Content-Type') && init.body) {
      headers.set('Content-Type', 'application/json');
    }
    return fetch(input, { ...init, headers });
  }, []);

  const updateProfile = async (
    patch: Partial<Pick<UserProfile, 'name' | 'themePreference' | 'emailAlertsEnabled' | 'pushAlertsEnabled'>>,
  ) => {
    const res = await authFetch('/api/profile', {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Failed to update settings.');
    setUser(data.user);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        signInWithGoogle,
        loginWithEmail,
        registerWithEmail,
        signOut,
        updateProfile,
        authFetch,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

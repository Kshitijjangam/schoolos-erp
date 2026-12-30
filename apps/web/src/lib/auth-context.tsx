'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { AuthUser } from '@schoolos/types';
import en from '@/i18n/en.json';
import mr from '@/i18n/mr.json';
import { apiFetch, clearStoredSession, getStoredToken, setStoredSession } from './api';

type Lang = 'en' | 'mr';
const dictionaries = { en, mr };

interface AppContextValue {
  user: AuthUser | null;
  loading: boolean;
  lang: Lang;
  setLang: (lang: Lang) => Promise<void>;
  t: (path: string) => string;
  login: (email: string, password: string, mfaCode?: string) => Promise<{ mfaRequired?: boolean; user?: AuthUser }>;
  logout: () => Promise<void>;
  hasPermission: (perm: string) => boolean;
  hasRole: (...roles: string[]) => boolean;
}

const AppContext = createContext<AppContextValue | undefined>(undefined);

function lookup(dict: any, path: string): string {
  const parts = path.split('.');
  let cur: any = dict;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
    else return path;
  }
  return typeof cur === 'string' ? cur : path;
}

export function AppProviders({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [lang, setLangState] = useState<Lang>('en');

  useEffect(() => {
    const savedLang = typeof window !== 'undefined' ? (localStorage.getItem('schoolos_lang') as Lang | null) : null;
    if (savedLang === 'en' || savedLang === 'mr') setLangState(savedLang);

    const token = getStoredToken();
    if (!token) {
      setLoading(false);
      return;
    }
    apiFetch<AuthUser>('/auth/me')
      .then((me) => {
        setUser(me);
        if (!savedLang && (me.preferredLanguage === 'en' || me.preferredLanguage === 'mr')) {
          setLangState(me.preferredLanguage);
        }
      })
      .catch(() => {
        clearStoredSession();
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const setLang = useCallback(
    async (next: Lang) => {
      setLangState(next);
      if (typeof window !== 'undefined') localStorage.setItem('schoolos_lang', next);
      if (user) {
        apiFetch('/auth/language', { method: 'PATCH', body: JSON.stringify({ language: next }) }).catch(() => {});
      }
    },
    [user],
  );

  const t = useCallback((path: string) => lookup(dictionaries[lang], path), [lang]);

  const login = useCallback(async (email: string, password: string, mfaCode?: string) => {
    const res = await apiFetch<any>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password, mfaCode }),
    });
    if (res.mfaRequired) return { mfaRequired: true };
    setStoredSession(res.accessToken, res.refreshToken);
    setUser(res.user);
    return { mfaRequired: false, user: res.user };
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiFetch('/auth/logout', { method: 'POST' });
    } catch {
      // Ignore if session already expired
    }
    clearStoredSession();
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (perm: string) => {
      if (!user) return false;
      return user.roles.includes('SUPER_ADMIN') || user.permissions.includes('super_admin.all') || user.permissions.includes(perm);
    },
    [user],
  );

  const hasRole = useCallback(
    (...roles: string[]) => {
      if (!user) return false;
      return user.roles.some((r) => roles.includes(r));
    },
    [user],
  );

  return (
    <AppContext.Provider value={{ user, loading, lang, setLang, t, login, logout, hasPermission, hasRole }}>
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProviders');
  return ctx;
}

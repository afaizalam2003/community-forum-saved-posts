"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  defaultUser,
  demoUsers,
  setActingUser,
  type ActingUser,
} from "@/lib/api-client";
import { t as translate, type Locale } from "@/i18n/t";

type I18nValue = {
  locale: Locale;
  setLocale: (locale: Locale) => void;
  t: (key: string, vars?: Record<string, string | number>) => string;
};

type ActingAsValue = {
  user: ActingUser;
  setUser: (user: ActingUser) => void;
};

const I18nContext = createContext<I18nValue | null>(null);
const ActingAsContext = createContext<ActingAsValue | null>(null);

export function useI18n(): I18nValue {
  const value = useContext(I18nContext);
  if (!value) throw new Error("useI18n must be used inside <Providers>");
  return value;
}

export function useActingAs(): ActingAsValue {
  const value = useContext(ActingAsContext);
  if (!value) throw new Error("useActingAs must be used inside <Providers>");
  return value;
}

export function Providers({ children }: { children: ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: { queries: { staleTime: 10_000, retry: 1 } },
      }),
  );
  const [locale, setLocaleState] = useState<Locale>("en");
  const [user, setUserState] = useState<ActingUser>(defaultUser);

  // Restore persisted choices once, on the client.
  useEffect(() => {
    const storedLocale = localStorage.getItem("locale");
    if (storedLocale === "en" || storedLocale === "ar") {
      setLocaleState(storedLocale);
    }
    const storedUser = demoUsers.find(
      (u) => u.id === localStorage.getItem("actingUserId"),
    );
    if (storedUser && storedUser.id !== defaultUser.id) {
      setActingUser(storedUser);
      setUserState(storedUser);
      // Queries may already be in flight as the default user from this very
      // first render — drop them so everything refetches as the restored one.
      queryClient.clear();
    }
  }, [queryClient]);

  // RTL story (SPEC §9): dir/lang follow the locale on <html>.
  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === "ar" ? "rtl" : "ltr";
  }, [locale]);

  const setLocale = useCallback((next: Locale) => {
    setLocaleState(next);
    localStorage.setItem("locale", next);
  }, []);

  const setUser = useCallback(
    (next: ActingUser) => {
      setActingUser(next); // the api-client header source
      setUserState(next);
      localStorage.setItem("actingUserId", next.id);
      // Identity changed: every cached page was fetched as someone else.
      queryClient.clear();
    },
    [queryClient],
  );

  const boundT = useCallback(
    (key: string, vars?: Record<string, string | number>) =>
      translate(locale, key, vars),
    [locale],
  );

  return (
    <QueryClientProvider client={queryClient}>
      <I18nContext.Provider value={{ locale, setLocale, t: boundT }}>
        <ActingAsContext.Provider value={{ user, setUser }}>
          {children}
        </ActingAsContext.Provider>
      </I18nContext.Provider>
    </QueryClientProvider>
  );
}

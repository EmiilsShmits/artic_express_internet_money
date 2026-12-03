"use client";

/**
 * What this browser remembers about the owner's visit, so every screen
 * still works after a refresh or when opened directly.
 * The real product keeps this on the server; here it is localStorage.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

export interface Session {
  website: string;
  instagram: string;
  maps: string;
  notes: string;
  checkupId: string | null;
  /** Cards ticked on the "found" screen. */
  picked: string[];
  /** Cards already paid for. */
  unlocked: string[];
  email: string;
  /** Fix ids the owner marked as done. */
  done: string[];
  /** Plan id when the monthly watch is on. */
  watching: string | null;
}

const EMPTY: Session = {
  website: "",
  instagram: "",
  maps: "",
  notes: "",
  checkupId: null,
  picked: [],
  unlocked: [],
  email: "",
  done: [],
  watching: null,
};

const KEY = "flexit:session:v1";

interface Ctx {
  session: Session;
  /** False until the stored session has been read. */
  ready: boolean;
  update: (patch: Partial<Session>) => void;
  reset: () => void;
}

const SessionContext = createContext<Ctx>({
  session: EMPTY,
  ready: false,
  update: () => {},
  reset: () => {},
});

export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session>(EMPTY);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (raw) setSession({ ...EMPTY, ...JSON.parse(raw) });
    } catch {
      // A broken stored value just means starting fresh.
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(session));
    } catch {
      // Private mode: the visit still works, it just is not remembered.
    }
  }, [session, ready]);

  const update = useCallback((patch: Partial<Session>) => {
    setSession((s) => ({ ...s, ...patch }));
  }, []);

  const reset = useCallback(() => setSession(EMPTY), []);

  const value = useMemo(
    () => ({ session, ready, update, reset }),
    [session, ready, update, reset],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession() {
  return useContext(SessionContext);
}

/** "https://www.cafe.fi/menu" → "cafe.fi" */
export function prettyWebsite(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/.*$/, "");
}

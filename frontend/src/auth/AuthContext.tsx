import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import * as cognito from "./cognito";

interface AuthState {
  status: "loading" | "signedIn" | "signedOut";
  email: string | null;
  name: string | null;
  signIn: (email: string, password: string) => Promise<void>;
  signOut: () => void;
  refresh: () => Promise<void>;
}

const AuthCtx = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthState["status"]>("loading");
  const [email, setEmail] = useState<string | null>(null);
  const [name, setName] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const user = await cognito.getCurrentUser();
      setEmail(user?.email ?? null);
      setName(user?.name ?? null);
      setStatus(user ? "signedIn" : "signedOut");
    } catch {
      setStatus("signedOut");
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const signIn = useCallback(
    async (e: string, password: string) => {
      await cognito.signIn(e, password);
      await refresh();
    },
    [refresh],
  );

  const signOut = useCallback(() => {
    cognito.signOut();
    setEmail(null);
    setName(null);
    setStatus("signedOut");
  }, []);

  return (
    <AuthCtx.Provider value={{ status, email, name, signIn, signOut, refresh }}>
      {children}
    </AuthCtx.Provider>
  );
}

export function useAuth(): AuthState {
  const ctx = useContext(AuthCtx);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

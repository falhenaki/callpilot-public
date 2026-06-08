import { createContext, useCallback, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { api } from "../api";
import { useAuth } from "../auth/AuthContext";
import type { Account } from "../types";

interface AccountState {
  account: Account | null;
  loading: boolean;
  reload: () => Promise<void>;
}

const AccountCtx = createContext<AccountState | null>(null);

export function AccountProvider({ children }: { children: ReactNode }) {
  const { status } = useAuth();
  const [account, setAccount] = useState<Account | null>(null);
  const [loading, setLoading] = useState(false);

  const reload = useCallback(async () => {
    if (status !== "signedIn") {
      setAccount(null);
      return;
    }
    setLoading(true);
    try {
      setAccount(await api.getMe());
    } catch {
      setAccount(null);
    } finally {
      setLoading(false);
    }
  }, [status]);

  useEffect(() => {
    reload();
  }, [reload]);

  return <AccountCtx.Provider value={{ account, loading, reload }}>{children}</AccountCtx.Provider>;
}

export function useAccount(): AccountState {
  const ctx = useContext(AccountCtx);
  if (!ctx) throw new Error("useAccount must be used within AccountProvider");
  return ctx;
}

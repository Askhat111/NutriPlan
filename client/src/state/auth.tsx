import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api, refreshSession, setAccessToken, setAuthLostHandler } from "../lib/api";
import type { Lang, UnitSystem, User } from "../lib/types";
import { guestRepo } from "../repo/guestRepo";
import { clearGuest, hasGuestData } from "../repo/guestStore";
import { serverRepo } from "../repo/serverRepo";
import type { Repo } from "../repo/types";
import { usePrefs } from "./prefs";

type Status = "loading" | "authed" | "guest" | "anon";

interface AuthCtx {
  status: Status;
  user: User | null;
  repo: Repo;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string) => Promise<{ migrated: boolean }>;
  logout: () => Promise<void>;
  enterGuest: () => void;
  leaveGuest: () => void;
  setUser: (u: User) => void;
}

const Ctx = createContext<AuthCtx | null>(null);
const GUEST_FLAG = "np_guest";

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [status, setStatus] = useState<Status>("loading");
  const [user, setUser] = useState<User | null>(null);
  const qc = useQueryClient();
  const { setLang, setUnits } = usePrefs();

  const applyUser = useCallback(
    (u: User) => {
      setUser(u);
      setLang(u.language as Lang);
      setUnits(u.units as UnitSystem);
    },
    [setLang, setUnits],
  );

  useEffect(() => {
    setAuthLostHandler(() => {
      setUser(null);
      setStatus("anon");
      qc.clear();
    });
    let cancelled = false;
    refreshSession()
      .then((r) => {
        if (cancelled) return;
        if (r.ok && r.data) {
          applyUser(r.data.user as User);
          setStatus("authed");
        } else setStatus(localStorage.getItem(GUEST_FLAG) === "1" ? "guest" : "anon");
      })
      .catch(() => {
        if (!cancelled) setStatus(localStorage.getItem(GUEST_FLAG) === "1" ? "guest" : "anon");
      });
    return () => {
      cancelled = true;
      setAuthLostHandler(null);
    };
  }, [applyUser, qc]);

  const finishAuth = useCallback(
    (data: { accessToken: string; user: User }) => {
      setAccessToken(data.accessToken);
      localStorage.removeItem(GUEST_FLAG);
      qc.clear();
      applyUser(data.user);
      setStatus("authed");
    },
    [applyUser, qc],
  );

  const login = useCallback(
    async (email: string, password: string) => {
      finishAuth(await api<{ accessToken: string; user: User }>("/auth/login", { body: { email, password } }));
    },
    [finishAuth],
  );

  const register = useCallback(
    async (email: string, password: string) => {
      const data = await api<{ accessToken: string; user: User }>("/auth/register", { body: { email, password } });
      let migrated = false;
      if (hasGuestData()) {
        try {
          const dump = await guestRepo.exportData();
          setAccessToken(data.accessToken);
          await serverRepo.importData(dump);
          clearGuest();
          migrated = true;
          const me = await api<{ user: User }>("/auth/me");
          data.user = me.user;
        } catch {
          migrated = false;
        }
      }
      finishAuth(data);
      return { migrated };
    },
    [finishAuth],
  );

  const logout = useCallback(async () => {
    try {
      await api("/auth/logout", { method: "POST", body: {} });
    } finally {
      setAccessToken(null);
      setUser(null);
      setStatus("anon");
      qc.clear();
    }
  }, [qc]);

  const enterGuest = useCallback(() => {
    localStorage.setItem(GUEST_FLAG, "1");
    qc.clear();
    setStatus("guest");
  }, [qc]);

  const leaveGuest = useCallback(() => {
    localStorage.removeItem(GUEST_FLAG);
    clearGuest();
    qc.clear();
    setStatus("anon");
  }, [qc]);

  const value = useMemo<AuthCtx>(
    () => ({ status, user, repo: status === "authed" ? serverRepo : guestRepo, login, register, logout, enterGuest, leaveGuest, setUser: applyUser }),
    [status, user, login, register, logout, enterGuest, leaveGuest, applyUser],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
};

export const useAuth = (): AuthCtx => {
  const v = useContext(Ctx);
  if (!v) throw new Error("AuthProvider missing");
  return v;
};

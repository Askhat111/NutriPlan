import { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button, Card, Disclaimer, Modal, PageHeader, Segmented } from "../components/ui";
import { api } from "../lib/api";
import type { Lang, UnitSystem } from "../lib/types";
import { useQueryClient } from "@tanstack/react-query";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";
import { todayIso } from "../lib/format";

export default function SettingsPage() {
  const { t, lang, units, theme, setLang, setUnits, setTheme } = usePrefs();
  const { status, user, repo, logout, leaveGuest } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  const persist = async (patch: { units?: UnitSystem; language?: Lang }) => {
    if (status === "authed") await api("/settings", { method: "PATCH", body: patch }).catch(() => undefined);
  };

  const doExport = async () => {
    const data = await repo.exportData();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `nutriplan-export-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const doImport = async (file: File) => {
    try {
      const data = JSON.parse(await file.text());
      await repo.importData(data);
      await qc.invalidateQueries();
      toast.push(t("settings.imported"));
    } catch {
      toast.push(t("settings.importFailed"), "error");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const doDelete = async () => {
    setBusy(true);
    try {
      await api("/settings/account", { method: "DELETE", body: { password } });
      await logout();
      nav("/");
    } catch (e) {
      toast.push(e instanceof Error ? e.message : t("error.generic"), "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <PageHeader title={t("settings.title")} />

      <Card className="space-y-5 p-5">
        <div>
          <p className="label">{t("settings.units")}</p>
          <Segmented
            label={t("settings.units")}
            value={units}
            onChange={(v) => {
              setUnits(v);
              persist({ units: v });
            }}
            options={[
              { value: "metric", label: t("settings.metric") },
              { value: "imperial", label: t("settings.imperial") },
            ]}
          />
        </div>
        <div>
          <p className="label">{t("common.language")}</p>
          <Segmented
            label={t("common.language")}
            value={lang}
            onChange={(v) => {
              setLang(v);
              persist({ language: v });
            }}
            options={[
              { value: "en", label: "English" },
              { value: "ru", label: "Русский" },
              { value: "kk", label: "Қазақша" },
            ]}
          />
        </div>
        <div>
          <p className="label">{t("settings.theme")}</p>
          <Segmented
            label={t("settings.theme")}
            value={theme}
            onChange={setTheme}
            options={[
              { value: "light", label: `☀️ ${t("settings.light")}` },
              { value: "dark", label: `🌙 ${t("settings.dark")}` },
              { value: "system", label: `💻 ${t("settings.system")}` },
            ]}
          />
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-bold">{t("settings.data")}</h2>
        <p className="text-sm text-slate-500">{t("settings.dataText")}</p>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={doExport}>
            ⬇️ {t("settings.export")}
          </Button>
          <Button variant="secondary" onClick={() => fileRef.current?.click()}>
            ⬆️ {t("settings.import")}
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" aria-label={t("settings.import")} onChange={(e) => e.target.files?.[0] && doImport(e.target.files[0])} />
        </div>
      </Card>

      <Card className="space-y-3 p-5">
        <h2 className="font-bold">{t("settings.account")}</h2>
        {status === "authed" ? (
          <>
            <p className="text-sm text-slate-500">{user?.email}</p>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" onClick={() => logout().then(() => nav("/"))}>
                {t("auth.logout")}
              </Button>
              <Button variant="danger" onClick={() => setConfirmDelete(true)}>
                🗑 {t("settings.deleteAccount")}
              </Button>
            </div>
          </>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => { leaveGuest(); nav("/"); }}>
              {t("auth.leaveGuest")}
            </Button>
          </div>
        )}
      </Card>

      <Disclaimer />

      <Modal open={confirmDelete} onClose={() => setConfirmDelete(false)} title={t("settings.deleteAccount")}>
        <p className="mb-3 text-sm text-slate-600 dark:text-slate-300">{t("settings.deleteWarning")}</p>
        <label htmlFor="del-pw" className="label">
          {t("auth.password")}
        </label>
        <input id="del-pw" type="password" autoComplete="current-password" className="input mb-4" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="flex gap-2">
          <Button variant="danger" loading={busy} disabled={password.length < 1} onClick={doDelete}>
            {t("settings.deleteAccount")}
          </Button>
          <Button variant="ghost" onClick={() => setConfirmDelete(false)}>
            {t("common.cancel")}
          </Button>
        </div>
      </Modal>
    </div>
  );
}

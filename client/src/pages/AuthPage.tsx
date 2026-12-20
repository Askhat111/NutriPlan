import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { LogoMark } from "../components/Logo";
import { LangToggle } from "../components/Toggles";
import { Button, Disclaimer, Field, errorText } from "../components/ui";
import { ApiError } from "../lib/api";
import { useAuth } from "../state/auth";
import { usePrefs } from "../state/prefs";
import { useToast } from "../state/toast";

export default function AuthPage({ mode }: { mode: "login" | "register" }) {
  const { t } = usePrefs();
  const { login, register: signUp, enterGuest } = useAuth();
  const nav = useNavigate();
  const toast = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const isRegister = mode === "register";

  const schema = useMemo(
    () =>
      z
        .object({
          email: z.string().trim().min(1, t("val.required")).email(t("val.email")),
          password: z.string().min(isRegister ? 8 : 1, isRegister ? t("val.password") : t("val.required")),
          confirm: z.string().optional(),
        })
        .refine((v) => !isRegister || v.password === v.confirm, { path: ["confirm"], message: t("val.passwordMatch") }),
    [t, isRegister],
  );
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: "", password: "", confirm: "" } });

  const onSubmit = async (v: Values) => {
    setServerError(null);
    try {
      if (isRegister) {
        const r = await signUp(v.email, v.password);
        if (r.migrated) toast.push(t("auth.migrated"));
        nav("/app/profile");
      } else {
        await login(v.email, v.password);
        nav("/app");
      }
    } catch (e) {
      if (e instanceof ApiError && e.code === "email_taken") setServerError(t("auth.emailTaken"));
      else if (e instanceof ApiError && e.code === "invalid_credentials") setServerError(t("auth.invalid"));
      else setServerError(errorText(e, t("error.generic")));
    }
  };

  return (
    <div className="landing dark relative flex min-h-screen flex-col overflow-hidden bg-night text-slate-50">
      <div
        className="pointer-events-none absolute inset-0"
        style={{ background: "radial-gradient(90% 900px at 0% 30%, rgba(2,151,222,0.36), transparent 85%), radial-gradient(75% 800px at 100% 70%, rgba(252,115,77,0.32), transparent 85%)" }}
        aria-hidden="true"
      />
      <header className="relative mx-auto flex w-full max-w-[1216px] items-center justify-between px-4 py-6">
        <Link to="/" className="flex items-center gap-2.5 text-[1.4rem] font-bold tracking-tight" aria-label="NutriPlan">
          <LogoMark size={28} color="#FC734D" />
          NutriPlan
        </Link>
        <LangToggle />
      </header>
      <div className="relative mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        <div className="card p-6 sm:p-8">
          <h1 className="text-3xl font-[450] tracking-[-0.03em]">{isRegister ? t("auth.registerTitle") : t("auth.loginTitle")}</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{isRegister ? t("auth.registerSub") : t("auth.loginSub")}</p>
          <form className="mt-6 space-y-4" onSubmit={handleSubmit(onSubmit)} noValidate>
            <Field label={t("auth.email")} htmlFor="email" error={errors.email?.message}>
              <input id="email" type="email" autoComplete="email" className="input" aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "email-error" : undefined} {...register("email")} />
            </Field>
            <Field label={t("auth.password")} htmlFor="password" error={errors.password?.message} hint={isRegister ? t("val.password") : undefined}>
              <input id="password" type="password" autoComplete={isRegister ? "new-password" : "current-password"} className="input" aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "password-error" : undefined} {...register("password")} />
            </Field>
            {isRegister && (
              <Field label={t("auth.confirm")} htmlFor="confirm" error={errors.confirm?.message}>
                <input id="confirm" type="password" autoComplete="new-password" className="input" aria-invalid={Boolean(errors.confirm)} {...register("confirm")} />
              </Field>
            )}
            {serverError && (
              <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700 dark:bg-red-900/30 dark:text-red-200" role="alert">
                {serverError}
              </p>
            )}
            <Button type="submit" loading={isSubmitting} className="w-full">
              {isRegister ? t("auth.register") : t("auth.login")}
            </Button>
          </form>
          <div className="mt-5 space-y-3 text-center text-sm">
            <p className="text-slate-500">
              {isRegister ? t("auth.haveAccount") : t("auth.noAccount")}{" "}
              <Link to={isRegister ? "/login" : "/register"} className="font-semibold text-coral hover:underline">
                {isRegister ? t("auth.login") : t("auth.register")}
              </Link>
            </p>
            <button
              type="button"
              className="font-semibold text-slate-600 underline-offset-2 hover:underline dark:text-slate-300"
              onClick={() => {
                enterGuest();
                nav("/app");
              }}
            >
              {t("auth.tryGuest")}
            </button>
          </div>
        </div>
        <Disclaimer className="mt-6 text-center" />
      </div>
    </div>
  );
}

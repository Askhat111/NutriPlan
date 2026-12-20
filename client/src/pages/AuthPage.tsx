import { zodResolver } from "@hookform/resolvers/zod";
import { useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { z } from "zod";
import { Logo } from "../components/Logo";
import { LangToggle, ThemeToggle } from "../components/Toggles";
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
    <div className="flex min-h-screen flex-col">
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-4 py-4">
        <Logo />
        <div className="flex items-center gap-2">
          <LangToggle />
          <ThemeToggle />
        </div>
      </header>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 pb-16">
        <div className="card p-6 sm:p-8">
          <h1 className="text-2xl font-bold">{isRegister ? t("auth.registerTitle") : t("auth.loginTitle")}</h1>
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
              <Link to={isRegister ? "/login" : "/register"} className="font-semibold text-brand-600 hover:underline">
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

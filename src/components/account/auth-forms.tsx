"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import type { User } from "@sazito/client-sdk";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCart } from "@/components/cart/cart-provider";
import { errorText, sazitoFetch, type ApiError, type ApiResult } from "@/lib/api/client";
import { ACCOUNT_OTP_LENGTH } from "@/lib/account-otp";
import { cn } from "@/lib/utils";
import { OtpInput, PasswordInput } from "./auth-inputs";
import styles from "./account-interactions.module.css";

type Step = "identity" | "otp" | "password" | "register" | "profile" | "reset";

const details = {
  identity: { title: "ورود یا ساخت حساب", action: "ادامه" },
  otp: { title: "کد ۶ رقمی را وارد کنید", action: "تأیید و ادامه" },
  password: { title: "رمز عبور را وارد کنید", action: "ورود" },
  register: { title: "اطلاعات حساب جدید", action: "ساخت حساب" },
  profile: { title: "اطلاعات حساب را تکمیل کنید", action: "ذخیره و ادامه" },
  reset: { title: "رمز عبور جدید", action: "تغییر رمز و ورود" },
};

type SessionResponse = { user: User | null };

function mobileNumber(value: string) {
  const digits = "٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹";
  return value
    .replace(/[۰-۹٠-٩]/g, (digit) => String(digits.indexOf(digit) % 10))
    .replace(/[\s()-]/g, "")
    .replace(/^(?:\+98|0098|98)(?=9\d{9}$)/, "0");
}

export function AuthForms() {
  const sp = useSearchParams();
  const { cart } = useCart();
  const resetToken = sp.get("forgotPasswordToken") || sp.get("forgot_password_token") || sp.get("token");
  const [step, setStep] = React.useState<Step>(resetToken ? "reset" : "identity");
  const [identity, setIdentity] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [mobile, setMobile] = React.useState("");
  const [otp, setOtp] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [confirmation, setConfirmation] = React.useState("");
  const [firstName, setFirstName] = React.useState("");
  const [lastName, setLastName] = React.useState("");
  const [profile, setProfile] = React.useState<User | null>(null);
  const [notice, setNotice] = React.useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const [busy, setBusy] = React.useState(false);
  const pending = React.useRef(false);
  const identityInput = React.useRef<HTMLInputElement>(null);

  function goTo(next: Step) {
    setNotice(null);
    setStep(next);
  }

  async function finish() {
    if (cart?.items.length) await sazitoFetch("users/merge", { body: {} });
    const next = sp.get("next");
    const origin = window.location.origin;
    let destination = "/account";
    if (next?.startsWith("/")) {
      try {
        const url = new URL(next, origin);
        if (url.origin === origin && !url.pathname.startsWith("//")) {
          destination = url.pathname + url.search + url.hash;
        }
      } catch { /* Keep the account page as the destination. */ }
    }
    window.location.replace(destination);
  }

  function showError(error: ApiError) {
    const detail = Array.isArray(error.details) ? error.details[0]?.message : undefined;
    setNotice({ kind: "err", text: error.type === "validation" && typeof detail === "string" ? detail : errorText(error) });
  }

  async function run<T>(request: () => Promise<ApiResult<T>>, onSuccess: (data: T) => void | Promise<void>) {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setNotice(null);
    try {
      const result = await request();
      if (result.error) showError(result.error);
      else await onSuccess(result.data);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  function requestCode(phone: string) {
    return run(() => sazitoFetch("users/otp/request", { body: { mobilePhone: phone } }), () => {
      setOtp("");
      goTo("otp");
      setNotice({ kind: "ok", text: "کد تأیید ارسال شد." });
    });
  }

  async function completeMobileLogin({ user }: SessionResponse) {
    const account = user ?? (await sazitoFetch<User>("users/current")).data;
    if (!account || (account.firstName?.trim() && account.lastName?.trim())) {
      await finish();
      return;
    }
    setProfile(account);
    setFirstName(account.firstName ?? "");
    setLastName(account.lastName ?? "");
    goTo("profile");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (step === "identity") {
      const value = identity.trim();
      if (value.includes("@")) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
          setNotice({ kind: "err", text: "ایمیل معتبر وارد کنید." });
          return;
        }
        setEmail(value);
        setMobile("");
        goTo("password");
        return;
      }
      const phone = mobileNumber(value);
      if (!/^09\d{9}$/.test(phone)) {
        setNotice({ kind: "err", text: "ایمیل یا شمارهٔ موبایل معتبر وارد کنید." });
        return;
      }
      setEmail("");
      setMobile(phone);
      await requestCode(phone);
      return;
    }
    if (step === "otp") {
      await run(() => sazitoFetch<SessionResponse>("users/otp/verify", { body: { mobilePhone: mobile, token: otp } }), completeMobileLogin);
      return;
    }
    if (step === "password") {
      await run(() => sazitoFetch("users/login", { body: { email, password } }), finish);
      return;
    }
    if (step === "profile" && profile) {
      await run(() => sazitoFetch("users/update-profile", {
        body: { userId: profile.id, firstName: firstName.trim(), lastName: lastName.trim() },
      }), finish);
      return;
    }
    if (password !== confirmation) {
      setNotice({ kind: "err", text: "تکرار رمز عبور مطابقت ندارد." });
      return;
    }
    if (step === "reset") {
      await run(() => sazitoFetch("users/password/revive", {
        body: { forgotPasswordToken: resetToken, password, passwordConfirmation: confirmation },
      }), finish);
      return;
    }
    if (step === "register") {
      const phone = mobileNumber(mobile);
      if (phone && !/^09\d{9}$/.test(phone)) {
        setNotice({ kind: "err", text: "شمارهٔ موبایل معتبر وارد کنید." });
        return;
      }
      await run(() => sazitoFetch("users/register", {
        body: { email: email.trim(), password, passwordConfirmation: confirmation, firstName: firstName.trim(), lastName: lastName.trim(), mobilePhone: phone || undefined },
      }), async () => {
        const result = await sazitoFetch("users/login", { body: { email: email.trim(), password } });
        if (result.error) {
          setEmail(email.trim());
          goTo("password");
          setNotice({ kind: "ok", text: "حساب ساخته شد. برای ورود، رمزتان را وارد کنید." });
          return;
        }
        await finish();
      });
    }
  }

  const message = notice && (
    <p role={notice.kind === "err" ? "alert" : "status"} className={cn("rounded-lg border p-3 text-sm", notice.kind === "err" ? "border-destructive/40 bg-destructive/5 text-destructive" : "border-emerald-200 bg-emerald-50 text-emerald-900")}>
      {notice.text}
    </p>
  );

  return (
    <div className={cn("auth-panel mx-auto max-w-4xl", styles.access)}>
      <form onSubmit={submit} className={cn("space-y-5", styles.accessForm)} aria-busy={busy} aria-labelledby="auth-step-title">
        <div className="space-y-2">
          <h1 id="auth-step-title" className="text-balance text-2xl font-semibold leading-snug text-foreground md:text-3xl">{details[step].title}</h1>
          {step === "identity" && <p className="text-sm leading-7 text-muted-foreground">با شمارهٔ موبایل، کد پیامکی می‌گیرید. با ایمیل، از رمز عبور استفاده می‌کنید.</p>}
          {(step === "otp" || step === "password") && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 text-sm">
              <bdi dir="ltr" className="min-w-0 break-all font-medium">{step === "otp" ? mobile : email}</bdi>
              <button type="button" className="min-h-10 text-sm font-medium text-burgundy underline underline-offset-4" disabled={busy} onClick={() => { setPassword(""); goTo("identity"); requestAnimationFrame(() => identityInput.current?.focus()); }}>ویرایش</button>
            </div>
          )}
        </div>
        {message}
        {step === "identity" && (
          <div className="space-y-1.5">
            <Label htmlFor="auth-identity">ایمیل یا شمارهٔ موبایل</Label>
            <Input ref={identityInput} id="auth-identity" name="username" autoComplete="username" dir="ltr" className="h-12 bg-secondary/40 text-left text-base" autoCapitalize="none" spellCheck={false} value={identity} onChange={(e) => { setIdentity(e.target.value); if (notice) setNotice(null); }} maxLength={200} required disabled={busy} />
          </div>
        )}
        {step === "otp" && (
          <div className="space-y-1.5">
            <Label htmlFor="otp" className="block text-center">کد پیامک‌شده</Label>
            <OtpInput value={otp} invalid={notice?.kind === "err"} onChange={(code) => { setOtp(code); if (notice?.kind === "err") setNotice(null); }} />
          </div>
        )}
        {(step === "register" || step === "profile") && (
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5"><Label htmlFor="fn">نام</Label><Input id="fn" autoComplete="given-name" value={firstName} onChange={(e) => setFirstName(e.target.value)} maxLength={60} pattern={".*\\S.*"} required /></div>
            <div className="space-y-1.5"><Label htmlFor="ln">نام خانوادگی</Label><Input id="ln" autoComplete="family-name" value={lastName} onChange={(e) => setLastName(e.target.value)} maxLength={60} pattern={".*\\S.*"} required /></div>
          </div>
        )}
        {step === "register" && (
          <>
            <div className="space-y-1.5"><Label htmlFor="register-email">ایمیل</Label><Input id="register-email" name="email" type="email" autoComplete="email" dir="ltr" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={200} required /></div>
            <div className="space-y-1.5"><Label htmlFor="register-mobile">موبایل (اختیاری)</Label><Input id="register-mobile" inputMode="tel" dir="ltr" autoComplete="tel" value={mobile} onChange={(e) => setMobile(e.target.value)} /></div>
          </>
        )}
        {(step === "password" || step === "register" || step === "reset") && (
          <div className="space-y-1.5">
            <Label htmlFor="pw">{step === "password" ? "رمز عبور" : "رمز عبور (حداقل ۶ کاراکتر)"}</Label>
            <PasswordInput key={step} id="pw" name="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={step === "password" ? undefined : 6} maxLength={step === "password" ? 200 : 100} autoComplete={step === "password" ? "current-password" : "new-password"} autoFocus={step === "password"} />
          </div>
        )}
        {(step === "reset" || step === "register") && (
          <div className="space-y-1.5"><Label htmlFor="pw2">تکرار رمز عبور</Label><PasswordInput id="pw2" value={confirmation} onChange={(e) => setConfirmation(e.target.value)} required minLength={6} maxLength={100} autoComplete="new-password" /></div>
        )}
        <Button type="submit" variant="burgundy" size="lg" className="w-full rounded-lg" disabled={busy || (step === "otp" && otp.length !== ACCOUNT_OTP_LENGTH)}>
          {busy ? "در حال انجام…" : details[step].action}
          {!busy && <ArrowLeft size={18} strokeWidth={1.5} aria-hidden="true" />}
        </Button>
        {step === "password" && (
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs font-medium text-burgundy">
            <button type="button" className="min-h-9 underline underline-offset-4" disabled={busy} onClick={() => { setPassword(""); setConfirmation(""); goTo("register"); }}>حساب ندارم</button>
            <button type="button" className="min-h-9 underline underline-offset-4" disabled={busy} onClick={() => void run(() => sazitoFetch("users/password/forgot", { body: { email } }), () => setNotice({ kind: "ok", text: "اگر ایمیل ثبت شده باشد، لینک بازیابی ارسال می‌شود." }))}>ارسال لینک بازیابی رمز</button>
            <button type="button" className="min-h-9 underline underline-offset-4" disabled={busy} onClick={() => void run(() => sazitoFetch("users/email-login/request", { body: { email } }), () => setNotice({ kind: "ok", text: "اگر ایمیل ثبت شده باشد، لینک ورود ارسال می‌شود." }))}>ورود بدون رمز</button>
          </div>
        )}
        {step === "otp" && notice?.kind === "err" && (
          <button type="button" className="min-h-9 text-xs text-burgundy underline underline-offset-4" disabled={busy} onClick={() => goTo("register")}>ساخت حساب با ایمیل</button>
        )}
        {step === "identity" && mobile && notice?.kind === "err" && (
          <button type="button" className="min-h-9 text-xs text-burgundy underline underline-offset-4" disabled={busy} onClick={() => goTo("register")}>ساخت حساب با ایمیل</button>
        )}
        {step === "register" && (
          <button type="button" className="min-h-9 text-xs text-burgundy underline underline-offset-4" disabled={busy} onClick={() => { setPassword(""); setConfirmation(""); if (identity.includes("@")) { setEmail(identity.trim()); goTo("password"); } else goTo("identity"); }}>بازگشت به ورود</button>
        )}
      </form>
      <div className={styles.accessVisual} aria-hidden="true" />
    </div>
  );
}

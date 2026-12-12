"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import type { User } from "@sazito/client-sdk";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { errorText, sazitoFetch } from "@/lib/api/client";

export function ProfileForm({ user }: { user: User }) {
  const router = useRouter();
  const [f, setF] = React.useState({ firstName: user.firstName ?? "", lastName: user.lastName ?? "", email: user.email ?? "" });
  const [busy, setBusy] = React.useState(false);
  const [msg, setMsg] = React.useState<{ ok: boolean; text: string } | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user.id) return;
    setBusy(true); setMsg(null);
    const r = await sazitoFetch("users/update-profile", { body: { userId: user.id, firstName: f.firstName || undefined, lastName: f.lastName || undefined, email: f.email || undefined } });
    setBusy(false);
    if (r.error) return setMsg({ ok: false, text: errorText(r.error) });
    setMsg({ ok: true, text: "اطلاعات ذخیره شد." });
    router.refresh();
  };
  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <div><Label htmlFor="pfn">نام</Label><Input id="pfn" value={f.firstName} onChange={(e) => setF({ ...f, firstName: e.target.value })} /></div>
      <div><Label htmlFor="pln">نام خانوادگی</Label><Input id="pln" value={f.lastName} onChange={(e) => setF({ ...f, lastName: e.target.value })} /></div>
      <div className="sm:col-span-2"><Label htmlFor="pem">ایمیل</Label><Input id="pem" type="email" dir="ltr" className="text-end" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></div>
      <div className="sm:col-span-2 flex items-center gap-4"><Button type="submit" disabled={busy}>ذخیره</Button>{msg && <span role={msg.ok ? "status" : "alert"} className={msg.ok ? "text-sm text-emerald-700" : "text-sm text-destructive"}>{msg.text}</span>}</div>
    </form>
  );
}

export function LogoutButton() {
  const [busy, setBusy] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  const logout = async () => {
    if (busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const response = await fetch("/api/session/logout", { method: "POST" });
      if (!response.ok) throw new Error("Logout failed");
      window.location.replace("/");
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };
  return (
    <div className="shrink-0 text-end">
      <Button variant="outline" type="button" onClick={logout} disabled={busy}>{busy ? "در حال خروج…" : "خروج از حساب"}</Button>
      {failed && <p role="alert" className="mt-2 text-xs text-destructive">خروج انجام نشد. دوباره تلاش کنید.</p>}
    </div>
  );
}

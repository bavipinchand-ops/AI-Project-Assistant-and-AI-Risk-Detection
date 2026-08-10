"use client";

import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/client-api";

type ForgotResponse = {
  ok: boolean;
  message: string;
  devResetUrl?: string;
};

export default function ForgotPasswordPage() {
  const [loading, setLoading] = useState(false);
  const [devResetUrl, setDevResetUrl] = useState<string | null>(null);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setDevResetUrl(null);
    const form = new FormData(event.currentTarget);
    try {
      const data = await apiRequest<ForgotResponse>("/api/auth/forgot-password", {
        method: "POST",
        body: JSON.stringify({ email: String(form.get("email") || "") }),
      });
      setDevResetUrl(data.devResetUrl ?? null);
      toast.success(data.message);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to issue reset link");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700">
          Forgot password
        </p>
        <h1 className="mt-2 font-heading text-3xl font-semibold text-slate-950">
          Reset your BuildTrack access
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Enter your email and we will issue a reset token.
        </p>
      </div>
      <form className="space-y-5" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input id="email" name="email" type="email" autoComplete="email" required />
        </div>
        <Button type="submit" className="h-11 w-full rounded-xl" disabled={loading}>
          {loading ? "Sending..." : "Send reset link"}
        </Button>
      </form>
      {devResetUrl ? (
        <div className="mt-5 rounded-2xl border border-teal-200 bg-teal-50 p-4 text-sm text-teal-900">
          <p className="font-semibold">Development reset link</p>
          <Link href={devResetUrl} className="break-all underline">
            {devResetUrl}
          </Link>
        </div>
      ) : null}
      <p className="mt-6 text-center text-sm text-slate-500">
        Remembered it?{" "}
        <Link href="/login" className="font-semibold text-teal-700 hover:underline">
          Back to login
        </Link>
      </p>
    </div>
  );
}

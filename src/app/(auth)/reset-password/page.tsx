"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest } from "@/lib/client-api";

export default function ResetPasswordPage() {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setToken(params.get("token") || "");
  }, []);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    const confirmPassword = String(form.get("confirmPassword") || "");
    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    setLoading(true);
    try {
      await apiRequest("/api/auth/forgot-password", {
        method: "PUT",
        body: JSON.stringify({ token, password }),
      });
      toast.success("Password reset. Please login.");
      router.push("/login");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to reset password");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <div className="mb-8 text-center">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-700">
          Reset password
        </p>
        <h1 className="mt-2 font-heading text-3xl font-semibold text-slate-950">
          Set a new password
        </h1>
        <p className="mt-2 text-sm text-slate-500">
          Choose a password with at least 8 characters.
        </p>
      </div>
      <form className="space-y-5" onSubmit={onSubmit}>
        <div className="space-y-2">
          <Label htmlFor="token">Reset token</Label>
          <Input
            id="token"
            value={token}
            onChange={(event) => setToken(event.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">New password</Label>
          <Input id="password" name="password" type="password" required minLength={8} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="confirmPassword">Confirm password</Label>
          <Input id="confirmPassword" name="confirmPassword" type="password" required minLength={8} />
        </div>
        <Button type="submit" className="h-11 w-full rounded-xl" disabled={loading || !token}>
          {loading ? "Resetting..." : "Reset password"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-500">
        Need a token?{" "}
        <Link href="/forgot-password" className="font-semibold text-teal-700 hover:underline">
          Request reset
        </Link>
      </p>
    </div>
  );
}

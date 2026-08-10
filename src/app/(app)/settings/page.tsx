"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { PageHeader } from "@/components/shared/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { apiRequest, formatDate, titleCase } from "@/lib/client-api";
import { LoadingState } from "@/components/shared/loading-state";
import { ErrorState } from "@/components/shared/project-states";

type ProfileResponse = {
  user: { id: string; name: string; email: string; phone?: string | null; createdAt: string };
  organizations: { id: string; name: string; slug: string; createdAt: string }[];
  organizationMemberships: { id: string; role: string; organization: { id: string; name: string } }[];
};

export default function SettingsPage() {
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function loadProfile() {
    setLoading(true);
    setError(null);
    try {
      setProfile(await apiRequest<ProfileResponse>("/api/profile"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load settings");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadProfile();
  }, []);

  async function saveProfile(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    try {
      await apiRequest("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({
          name: String(form.get("name") || ""),
          phone: String(form.get("phone") || "") || null,
        }),
      });
      toast.success("Profile updated");
      await loadProfile();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Unable to update profile");
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <LoadingState label="Loading settings..." />;
  if (error) return <ErrorState message={error} onRetry={() => void loadProfile()} />;
  if (!profile) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Workspace"
        title="Settings"
        description="Manage your BuildTrack profile and organization context."
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_0.9fr]">
        <Card>
          <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={saveProfile}>
              <div className="space-y-2">
                <Label>Name</Label>
                <Input name="name" defaultValue={profile.user.name} required />
              </div>
              <div className="space-y-2">
                <Label>Email</Label>
                <Input value={profile.user.email} disabled />
              </div>
              <div className="space-y-2">
                <Label>Phone</Label>
                <Input name="phone" defaultValue={profile.user.phone ?? ""} />
              </div>
              <Button type="submit" disabled={saving}>{saving ? "Saving..." : "Save profile"}</Button>
            </form>
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Organizations</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              {profile.organizationMemberships.map((membership) => (
                <div key={membership.id} className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <p className="font-semibold text-slate-950">{membership.organization.name}</p>
                  <p className="mt-1 text-sm text-slate-500">{titleCase(membership.role)}</p>
                </div>
              ))}
              {profile.organizations.map((org) => (
                <p key={org.id} className="text-xs text-slate-500">
                  {org.name} created {formatDate(org.createdAt)}
                </p>
              ))}
            </CardContent>
          </Card>
          <Card className="border-teal-200 bg-teal-50">
            <CardHeader><CardTitle>Demo account hint</CardTitle></CardHeader>
            <CardContent className="text-sm leading-6 text-teal-900">
              <p>Password for seeded demo users: <strong>Demo@1234</strong></p>
              <p>Try homeowner@greenbuild.demo for approvals or engineer@greenbuild.demo for field workflows.</p>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

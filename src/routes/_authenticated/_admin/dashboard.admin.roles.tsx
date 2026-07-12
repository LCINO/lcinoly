import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Loader2, Trash2, UserPlus, Users } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/use-auth";
import { useAdminGate } from "@/hooks/use-admin-gate";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export const Route = createFileRoute("/_authenticated/_admin/dashboard/admin/roles")({
  head: () => ({ meta: [{ title: "Roles — Admin" }] }),
  component: AdminRolesPage,
});

type AdminUser = {
  user_id: string;
  email: string;
  created_at: string;
};

function AdminRolesPage() {
  const gate = useAdminGate();
  const { user } = useAuth();
  const [admins, setAdmins] = useState<AdminUser[] | null>(null);
  const [email, setEmail] = useState("");
  const [granting, setGranting] = useState(false);
  const [revokeTarget, setRevokeTarget] = useState<AdminUser | null>(null);
  const [revoking, setRevoking] = useState(false);

  const load = async () => {
    const { data, error } = await supabase.rpc("list_admin_users");
    if (error) {
      toast.error(error.message ?? "Failed to load admins");
      setAdmins([]);
      return;
    }
    setAdmins((data ?? []) as AdminUser[]);
  };

  useEffect(() => {
    if (gate !== "ok") return;
    load();
  }, [gate]);

  const handleGrant = async (e: React.FormEvent) => {
    e.preventDefault();
    const value = email.trim();
    if (!value) {
      toast.error("Enter an email address");
      return;
    }
    setGranting(true);
    const { error } = await supabase.rpc("grant_admin_by_email", { _email: value });
    setGranting(false);
    if (error) {
      if (error.code === "P0002") {
        toast.error("No user with that email exists");
      } else {
        toast.error(error.message ?? "Failed to grant admin");
      }
      return;
    }
    toast.success(`Granted admin to ${value}`);
    setEmail("");
    await load();
  };

  const confirmRevoke = async () => {
    if (!revokeTarget) return;
    setRevoking(true);
    const { error } = await supabase.rpc("revoke_admin_by_user", {
      _user_id: revokeTarget.user_id,
    });
    setRevoking(false);
    if (error) {
      toast.error(error.message ?? "Failed to revoke");
      return;
    }
    toast.success(`Revoked admin from ${revokeTarget.email}`);
    setRevokeTarget(null);
    await load();
  };

  if (gate === "loading") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-10">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="mt-4 h-40 w-full" />
      </div>
    );
  }

  if (gate === "denied") {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-sm text-muted-foreground">
          Redirecting to your{" "}
          <Link to="/dashboard" className="text-primary underline">
            dashboard
          </Link>
          …
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div>
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <Users className="h-6 w-6 text-primary" /> Admin roles
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Grant or revoke the <code>admin</code> role. You can't remove your
          own role, and you can't remove the last remaining admin.
        </p>
      </div>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Grant admin</CardTitle>
          <CardDescription>
            Enter the email of an existing signed-up user. They'll get admin
            access on their next request.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleGrant} className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1 space-y-1.5">
              <Label htmlFor="grant-email">Email</Label>
              <Input
                id="grant-email"
                type="email"
                autoComplete="off"
                placeholder="person@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={granting || !email.trim()}>
              {granting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="mr-2 h-4 w-4" />
              )}
              Grant admin
            </Button>
          </form>
        </CardContent>
      </Card>

      <Card className="rounded-xl border-border/60 shadow-sm">
        <CardHeader>
          <CardTitle className="text-lg">Current admins</CardTitle>
          <CardDescription>
            {admins === null
              ? "Loading…"
              : `${admins.length} ${admins.length === 1 ? "admin" : "admins"}`}
          </CardDescription>
        </CardHeader>
        <CardContent>
          {admins === null ? (
            <Skeleton className="h-20 w-full" />
          ) : admins.length === 0 ? (
            <p className="text-sm text-muted-foreground">No admins yet.</p>
          ) : (
            <ul className="divide-y">
              {admins.map((a) => {
                const isSelf = a.user_id === user?.id;
                const isLast = admins.length <= 1;
                const disabled = isSelf || isLast;
                return (
                  <li key={a.user_id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {a.email}
                        {isSelf ? (
                          <span className="ml-2 rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
                            You
                          </span>
                        ) : null}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        Since {new Date(a.created_at).toLocaleDateString()}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={disabled}
                      onClick={() => setRevokeTarget(a)}
                      title={
                        isSelf
                          ? "You can't revoke your own admin role"
                          : isLast
                            ? "There must be at least one admin"
                            : undefined
                      }
                    >
                      <Trash2 className="mr-2 h-4 w-4" />
                      Revoke
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </CardContent>
      </Card>

      <AlertDialog
        open={revokeTarget !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Revoke admin access?</AlertDialogTitle>
            <AlertDialogDescription>
              {revokeTarget
                ? `${revokeTarget.email} will lose access to admin pages immediately. You can grant it back later.`
                : ""}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={revoking}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={revoking} onClick={confirmRevoke}>
              {revoking ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Revoke
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

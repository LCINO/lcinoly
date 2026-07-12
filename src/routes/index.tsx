import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Link2, BarChart3, Shield } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";

export const Route = createFileRoute("/")({
  component: Index,
});

function Index() {
  const { user } = useAuth();

  return (
    <main className="mx-auto max-w-6xl px-4 py-20">
      <section className="mx-auto max-w-3xl text-center">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-6xl">
          Short links. Real insights.
        </h1>
        <p className="mt-6 text-lg text-muted-foreground">
          Turn long, messy URLs into clean, trackable short links in seconds.
        </p>
        <div className="mt-8 flex items-center justify-center gap-3">
          <Button size="lg" asChild>
            <Link to={user ? "/dashboard" : "/signup"}>
              {user ? "Go to dashboard" : "Get started"}
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
          {!user && (
            <Button size="lg" variant="outline" asChild>
              <Link to="/login">Sign in</Link>
            </Button>
          )}
        </div>
      </section>

      <section className="mx-auto mt-24 grid max-w-4xl gap-8 sm:grid-cols-3">
        <Feature icon={Link2} title="Custom aliases" description="Choose your own short codes." />
        <Feature icon={BarChart3} title="Click analytics" description="Track every click in real time." />
        <Feature icon={Shield} title="Safe links" description="Automatic safety checks on every URL." />
      </section>
    </main>
  );
}

function Feature({
  icon: Icon,
  title,
  description,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
}) {
  return (
    <div className="rounded-lg border bg-card p-6">
      <Icon className="h-6 w-6 text-primary" />
      <h3 className="mt-4 font-semibold">{title}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{description}</p>
    </div>
  );
}

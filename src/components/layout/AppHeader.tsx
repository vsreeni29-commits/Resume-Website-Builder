"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api/client";
import { Button, cx } from "@/components/ui";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  isGuest: boolean;
  emailVerified: boolean;
}

export function useCurrentUser() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => api<{ user: SessionUser | null }>("/api/auth/me"),
    select: (d) => d.user,
  });
}

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/profile", label: "Master Profile" },
  { href: "/templates", label: "Templates" },
  { href: "/settings", label: "Settings" },
];

export function AppHeader() {
  const { data: user } = useCurrentUser();
  const pathname = usePathname();
  const router = useRouter();
  const queryClient = useQueryClient();

  const signOut = async () => {
    await api("/api/auth/logout", { method: "POST" });
    queryClient.clear();
    router.push("/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-ink-100 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4">
        <div className="flex items-center gap-6">
          <Link href={user ? "/dashboard" : "/"} className="text-lg font-bold tracking-tight text-ink-900">
            Compact<span className="text-accent-600">CV</span>
          </Link>
          {user && (
            <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
              {NAV.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cx(
                    "rounded-md px-3 py-1.5 text-sm font-medium",
                    pathname.startsWith(item.href)
                      ? "bg-ink-100 text-ink-900"
                      : "text-ink-600 hover:text-ink-900",
                  )}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>
        <div className="flex items-center gap-3">
          {user ? (
            <>
              <span className="hidden text-sm text-ink-500 sm:block">
                {user.isGuest ? "Guest session" : user.name}
              </span>
              <Button variant="secondary" size="sm" onClick={signOut}>
                Sign out
              </Button>
            </>
          ) : (
            <>
              <Link href="/signin" className="text-sm font-medium text-ink-700 hover:text-ink-900">
                Sign in
              </Link>
              <Link href="/signup">
                <Button size="sm">Get started</Button>
              </Link>
            </>
          )}
        </div>
      </div>
      {user && (
        <nav className="flex gap-1 overflow-x-auto border-t border-ink-100 px-2 py-1 md:hidden" aria-label="Main mobile">
          {NAV.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cx(
                "whitespace-nowrap rounded-md px-3 py-1.5 text-sm font-medium",
                pathname.startsWith(item.href) ? "bg-ink-100 text-ink-900" : "text-ink-600",
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>
      )}
    </header>
  );
}

"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, ClientApiError } from "@/lib/api/client";
import { Button, Field, Input, Spinner } from "@/components/ui";

const schema = z.object({
  email: z.string().email("Enter a valid email"),
  password: z.string().min(1, "Enter your password"),
});
type FormValues = z.infer<typeof schema>;

function SignInForm() {
  const router = useRouter();
  const params = useSearchParams();
  const [serverError, setServerError] = useState("");
  const [guestLoading, setGuestLoading] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setServerError("");
    try {
      await api("/api/auth/login", { method: "POST", body: values });
      router.push("/dashboard");
    } catch (err) {
      setServerError(err instanceof ClientApiError ? err.message : "Sign in failed. Try again.");
    }
  };

  const startGuest = async () => {
    setGuestLoading(true);
    setServerError("");
    try {
      await api("/api/auth/guest", { method: "POST" });
      router.push("/onboarding");
    } catch {
      setServerError("Could not start a guest session. Try again.");
      setGuestLoading(false);
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/" className="mb-8 text-center text-2xl font-bold text-ink-900">
        Compact<span className="text-accent-600">CV</span>
      </Link>
      <div className="rounded-2xl bg-white p-8 shadow-card">
        <h1 className="text-xl font-semibold text-ink-900">Sign in</h1>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Field label="Email">
            <Input type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
          </Field>
          <Field label="Password">
            <Input
              type="password"
              autoComplete="current-password"
              error={errors.password?.message}
              {...register("password")}
            />
          </Field>
          {serverError && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
              {serverError}
            </p>
          )}
          <Button type="submit" loading={isSubmitting} className="w-full">
            Sign in
          </Button>
        </form>
        <div className="mt-4 flex items-center gap-3 text-xs text-ink-400">
          <span className="h-px flex-1 bg-ink-100" /> or <span className="h-px flex-1 bg-ink-100" />
        </div>
        <Button
          variant="secondary"
          className="mt-4 w-full"
          onClick={startGuest}
          loading={guestLoading}
          autoFocus={params.get("guest") === "1"}
        >
          Continue as guest
        </Button>
        <p className="mt-6 text-center text-sm text-ink-500">
          New here?{" "}
          <Link href="/signup" className="font-medium text-accent-700 hover:underline">
            Create an account
          </Link>
        </p>
      </div>
    </main>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><Spinner /></div>}>
      <SignInForm />
    </Suspense>
  );
}

"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { api, ClientApiError } from "@/lib/api/client";
import { Button, Field, Input } from "@/components/ui";

const schema = z.object({
  name: z.string().min(1, "Enter your name"),
  email: z.string().email("Enter a valid email"),
  password: z
    .string()
    .min(10, "Use at least 10 characters")
    .regex(/[0-9]/, "Include at least one number"),
});
type FormValues = z.infer<typeof schema>;

export default function SignUpPage() {
  const router = useRouter();
  const [serverError, setServerError] = useState("");
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setServerError("");
    try {
      await api("/api/auth/register", { method: "POST", body: values });
      router.push("/onboarding");
    } catch (err) {
      setServerError(err instanceof ClientApiError ? err.message : "Sign up failed. Try again.");
    }
  };

  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-4 py-12">
      <Link href="/" className="mb-8 text-center text-2xl font-bold text-ink-900">
        Compact<span className="text-accent-600">CV</span>
      </Link>
      <div className="rounded-2xl bg-white p-8 shadow-card">
        <h1 className="text-xl font-semibold text-ink-900">Create your account</h1>
        <p className="mt-1 text-sm text-ink-500">
          Your resumes stay private by default. Export or delete your data any time.
        </p>
        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          <Field label="Full name">
            <Input autoComplete="name" error={errors.name?.message} {...register("name")} />
          </Field>
          <Field label="Email">
            <Input type="email" autoComplete="email" error={errors.email?.message} {...register("email")} />
          </Field>
          <Field label="Password" hint="10+ characters with a number">
            <Input
              type="password"
              autoComplete="new-password"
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
            Create account
          </Button>
        </form>
        <p className="mt-6 text-center text-sm text-ink-500">
          Already have an account?{" "}
          <Link href="/signin" className="font-medium text-accent-700 hover:underline">
            Sign in
          </Link>
        </p>
      </div>
    </main>
  );
}

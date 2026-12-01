"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-background px-6 py-10">
      {/* soft brand glow */}
      <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-primary/15 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 right-0 h-64 w-64 rounded-full bg-info/10 blur-3xl" />

      <div className="relative flex w-full max-w-sm flex-col items-center text-center">
        <img
          src="/logo.png"
          alt="FinTrack"
          className="h-16 w-16 rounded-2xl bg-white object-contain p-1.5 shadow-lg ring-1 ring-border"
        />

        <p
          aria-hidden
          className="num mt-8 bg-gradient-to-br from-primary to-info bg-clip-text text-[96px] font-extrabold leading-none tracking-tighter text-transparent sm:text-[128px]"
        >
          404
        </p>

        <h1 className="mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl" data-testid="text-not-found-title">
          Page not found
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-[15px]">
          The page you are looking for may have moved, or the link might be broken. Let&apos;s get you back on track.
        </p>

        <Button asChild size="lg" className="mt-8 w-full sm:w-auto">
          <Link href="/dashboard" data-testid="link-back-dashboard">
            <ArrowLeft className="h-4 w-4" />
            Back to dashboard
          </Link>
        </Button>
      </div>
    </main>
  );
}

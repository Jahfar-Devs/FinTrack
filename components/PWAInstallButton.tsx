"use client";

import { useState } from "react";
import { usePWAInstall } from "@/hooks/use-pwa-install";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Download, Share, PlusSquare, X } from "lucide-react";

export function PWAInstallButton() {
  const { canInstall, isIOS, isInstalled, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  if (isInstalled || !canInstall || dismissed) return null;

  const handleInstallClick = () => {
    if (isIOS) {
      setShowIOSGuide(true);
    } else {
      promptInstall();
    }
  };

  const steps = [
    {
      icon: Share,
      body: (
        <>
          Tap the <strong>Share</strong> button in Safari&apos;s toolbar
        </>
      ),
    },
    {
      icon: PlusSquare,
      body: (
        <>
          Scroll and choose <strong>Add to Home Screen</strong>
        </>
      ),
    },
    {
      icon: Download,
      body: (
        <>
          Tap <strong>Add</strong> in the top-right corner
        </>
      ),
    },
  ];

  return (
    <>
      <div className="flex items-center rounded-full border border-primary/25 bg-primary/5 pl-1">
        <Button
          variant="ghost"
          size="xs"
          onClick={handleInstallClick}
          className="h-8 gap-1.5 rounded-full px-2.5 text-primary hover:bg-primary/10 hover:text-primary"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Install app</span>
          <span className="sm:hidden">Install</span>
        </Button>
        <button
          type="button"
          aria-label="Dismiss install prompt"
          className="flex h-8 w-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground"
          onClick={() => setDismissed(true)}
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* iOS Installation Guide */}
      <Dialog open={showIOSGuide} onOpenChange={setShowIOSGuide}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <div className="mb-2 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary/10 text-primary">
              <Download className="h-6 w-6" />
            </div>
            <DialogTitle>Install FinTrack</DialogTitle>
            <DialogDescription>
              Add FinTrack to your home screen for a full-screen, app-like experience.
            </DialogDescription>
          </DialogHeader>
          <ol className="space-y-3">
            {steps.map((step, i) => (
              <li key={i} className="flex items-center gap-3 rounded-2xl border bg-muted/40 p-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 text-sm">{step.body}</span>
                <step.icon className="h-5 w-5 shrink-0 text-primary" />
              </li>
            ))}
          </ol>
          <DialogFooter>
            <Button
              size="lg"
              onClick={() => {
                setShowIOSGuide(false);
                setDismissed(true);
              }}
            >
              Got it
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

import { Loader2 } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";

interface LoadingSpinnerProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const sizeClasses = {
  sm: "h-4 w-4",
  md: "h-8 w-8",
  lg: "h-12 w-12",
};

export function LoadingSpinner({ size = "md", className = "" }: LoadingSpinnerProps) {
  return (
    <div className={cn("flex items-center justify-center", className)}>
      <Loader2 className={cn(sizeClasses[size], "animate-spin", size !== "sm" && "text-primary")} />
    </div>
  );
}

/** Content-shaped skeleton shown while a page's data loads. */
export function PageLoader() {
  return (
    <div className="space-y-6 px-4 py-5 sm:px-6 sm:py-8 lg:px-8" aria-busy="true" aria-label="Loading">
      <div className="space-y-2">
        <Skeleton className="h-8 w-48 rounded-lg" />
        <Skeleton className="h-4 w-64 max-w-full rounded-md" />
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-[92px] rounded-2xl sm:h-[104px]" />
        ))}
      </div>
      <Skeleton className="h-56 rounded-2xl" />
      <div className="space-y-3">
        {Array.from({ length: 3 }).map((_, i) => (
          <Skeleton key={i} className="h-16 rounded-2xl" />
        ))}
      </div>
    </div>
  );
}

/** Full-screen branded splash used while auth state hydrates. */
export function AppSplash() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-5 bg-background">
      <div className="relative">
        <div className="absolute inset-0 -z-10 animate-pulse rounded-3xl bg-primary/20 blur-2xl" />
        <img
          src="/logo.png"
          alt="FinTrack"
          className="h-16 w-16 rounded-2xl bg-white object-contain p-1.5 shadow-lg ring-1 ring-border"
        />
      </div>
      <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
    </div>
  );
}

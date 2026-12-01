"use client";

import { LogOut, Lock, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type ModalVariant = "delete" | "logout" | "password";

interface ConfirmationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onConfirm: () => void;
  variant?: ModalVariant;
  title?: string;
  description?: string;
  confirmLabel?: string;
  isLoading?: boolean;
}

const variantConfig: Record<
  ModalVariant,
  {
    icon: React.ElementType;
    chip: string;
    defaultTitle: string;
    defaultDescription: string;
    defaultConfirmLabel: string;
    confirmVariant: "destructive" | "default";
  }
> = {
  delete: {
    icon: Trash2,
    chip: "bg-destructive/10 text-destructive ring-destructive/15",
    defaultTitle: "Delete Item",
    defaultDescription:
      "Are you sure you want to delete this? This action cannot be undone.",
    defaultConfirmLabel: "Delete",
    confirmVariant: "destructive",
  },
  logout: {
    icon: LogOut,
    chip: "bg-warning/15 text-warning ring-warning/20",
    defaultTitle: "Sign Out",
    defaultDescription:
      "Are you sure you want to sign out? You will need to log in again to access your account.",
    defaultConfirmLabel: "Sign Out",
    confirmVariant: "default",
  },
  password: {
    icon: Lock,
    chip: "bg-primary/10 text-primary ring-primary/15",
    defaultTitle: "Change Password",
    defaultDescription:
      "Are you sure you want to change your password? Make sure you remember your new password.",
    defaultConfirmLabel: "Change Password",
    confirmVariant: "default",
  },
};

export function ConfirmationModal({
  open,
  onOpenChange,
  onConfirm,
  variant = "delete",
  title,
  description,
  confirmLabel,
  isLoading = false,
}: ConfirmationModalProps) {
  const config = variantConfig[variant];
  const Icon = config.icon;

  const handleConfirm = () => {
    onConfirm();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[400px]" hideClose>
        <div className="flex flex-col items-center px-1 pt-2 text-center">
          <div
            className={cn(
              "flex h-16 w-16 items-center justify-center rounded-3xl ring-8",
              config.chip
            )}
          >
            <Icon className="h-7 w-7" />
          </div>
          <DialogTitle className="mt-5">{title ?? config.defaultTitle}</DialogTitle>
          <DialogDescription className="mt-2 max-w-xs">
            {description ?? config.defaultDescription}
          </DialogDescription>
        </div>

        <div className="mt-7 flex flex-col-reverse gap-2.5 sm:flex-row">
          <Button
            variant="outline"
            size="lg"
            onClick={() => onOpenChange(false)}
            disabled={isLoading}
            className="w-full sm:flex-1"
          >
            Cancel
          </Button>
          <Button
            variant={config.confirmVariant}
            size="lg"
            onClick={handleConfirm}
            disabled={isLoading}
            className="w-full sm:flex-1"
            data-testid="button-confirm"
          >
            {isLoading ? (
              <span className="flex items-center gap-2">
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                Processing...
              </span>
            ) : (
              confirmLabel ?? config.defaultConfirmLabel
            )}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

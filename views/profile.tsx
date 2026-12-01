"use client";

import { useForm, type UseFormRegisterReturn } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useMutation } from "@tanstack/react-query";
import {
  User,
  Mail,
  Phone,
  Save,
  Lock,
  KeyRound,
  Eye,
  EyeOff,
  ShieldCheck,
  Info,
  type LucideIcon,
} from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { PageContainer, PageHeader } from "@/components/PageHeader";
import { SectionCard } from "@/components/SectionCard";
import { FormField } from "@/components/FormField";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import type { User as UserType } from "@shared/schema";
import { useState } from "react";

const profileFormSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(10, "Phone must be at least 10 digits"),
});

type ProfileFormData = z.infer<typeof profileFormSchema>;

const changePasswordFormSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z.string().min(6, "New password must be at least 6 characters"),
  confirmPassword: z.string().min(1, "Please confirm your new password"),
}).refine((data) => data.newPassword === data.confirmPassword, {
  message: "Passwords do not match",
  path: ["confirmPassword"],
});

type ChangePasswordFormData = z.infer<typeof changePasswordFormSchema>;

export default function ProfilePage() {
  const { user, updateUser } = useAuth();
  const { toast } = useToast();
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordChangeConfirmOpen, setPasswordChangeConfirmOpen] = useState(false);
  const [pendingPasswordData, setPendingPasswordData] = useState<ChangePasswordFormData | null>(null);

  const form = useForm<ProfileFormData>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: user?.name || "",
      email: user?.email || "",
      phone: user?.phone || "",
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: ProfileFormData) =>
      api.put<{ user: Omit<UserType, "password"> }>("/user/profile", data),
    onSuccess: (response) => {
      updateUser(response.user);
      toast({ title: "Profile updated", description: "Your profile has been saved successfully." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update profile",
        variant: "destructive",
      });
    },
  });

  const changePasswordForm = useForm<ChangePasswordFormData>({
    resolver: zodResolver(changePasswordFormSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  const changePasswordMutation = useMutation({
    mutationFn: (data: ChangePasswordFormData) =>
      api.post<{ message: string }>("/auth/change-password", data),
    onSuccess: () => {
      changePasswordForm.reset();
      toast({ title: "Password changed", description: "Your password has been updated successfully." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to change password",
        variant: "destructive",
      });
    },
  });

  const handleSubmit = (data: ProfileFormData) => {
    updateMutation.mutate(data);
  };

  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  const errors = form.formState.errors;
  const pwErrors = changePasswordForm.formState.errors;

  return (
    <>
      <PageContainer className="mx-auto w-full max-w-3xl">
        <PageHeader
          title="Profile"
          description="Manage your account settings"
          icon={User}
          iconTone="bg-muted text-foreground"
          data-testid="text-profile-title"
        />

        {/* Hero */}
        <Card className="overflow-hidden">
          <div className="brand-gradient relative h-24 overflow-hidden sm:h-28">
            <div className="pointer-events-none absolute -right-10 -top-14 h-40 w-40 rounded-full border-[24px] border-white/10" />
            <div className="pointer-events-none absolute -bottom-16 left-1/3 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
          </div>
          <div className="px-4 pb-5 sm:px-6 sm:pb-6">
            <div className="-mt-10 flex min-w-0 flex-col gap-3 sm:-mt-12 sm:flex-row sm:items-end sm:gap-5">
              <div className="w-fit shrink-0 rounded-full bg-card p-1 shadow-md">
                <Avatar className="h-20 w-20 sm:h-24 sm:w-24">
                  <AvatarFallback className="brand-gradient text-2xl font-extrabold text-white sm:text-3xl">
                    {user?.name ? getInitials(user.name) : "U"}
                  </AvatarFallback>
                </Avatar>
              </div>
              <div className="min-w-0 flex-1 sm:pb-1">
                <h2 className="truncate text-xl font-extrabold leading-tight tracking-tight sm:text-2xl" data-testid="text-profile-name">
                  {user?.name || "User"}
                </h2>
                <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-sm text-muted-foreground">
                  <Mail className="h-3.5 w-3.5 shrink-0" />
                  <span className="min-w-0 truncate">{user?.email || ""}</span>
                </p>
              </div>
            </div>
            {user?.phone && (
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-xs font-semibold">
                  <Phone className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
                  <span className="num min-w-0 truncate">{user.phone}</span>
                </span>
              </div>
            )}
          </div>
        </Card>

        <div className="grid min-w-0 gap-4 sm:gap-5 lg:grid-cols-2 lg:items-start">
          <SectionCard
            title="Personal information"
            description="Update your personal details here"
            icon={User}
            iconTone="bg-primary/10 text-primary"
          >
            <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
              <FormField label="Full Name" htmlFor="name" error={errors.name?.message}>
                <div className="relative">
                  <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="name"
                    className="pl-10"
                    placeholder="Enter your full name"
                    aria-invalid={!!errors.name}
                    {...form.register("name")}
                    data-testid="input-profile-name"
                  />
                </div>
              </FormField>

              <FormField label="Email Address" htmlFor="email" error={errors.email?.message}>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    className="pl-10"
                    placeholder="Enter your email"
                    aria-invalid={!!errors.email}
                    {...form.register("email")}
                    data-testid="input-profile-email"
                  />
                </div>
              </FormField>

              <FormField label="Phone Number" htmlFor="phone" error={errors.phone?.message}>
                <div className="relative">
                  <Phone className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    id="phone"
                    type="tel"
                    className="pl-10"
                    placeholder="Enter your phone number"
                    aria-invalid={!!errors.phone}
                    {...form.register("phone")}
                    data-testid="input-profile-phone"
                  />
                </div>
              </FormField>

              <div className="pt-1 sm:flex sm:justify-end">
                <Button type="submit" className="w-full sm:w-auto" disabled={updateMutation.isPending} data-testid="button-save-profile">
                  {updateMutation.isPending ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </form>
          </SectionCard>

          <SectionCard
            title="Security"
            description="Change your account password"
            icon={ShieldCheck}
            iconTone="bg-violet/10 text-violet"
          >
            <form onSubmit={changePasswordForm.handleSubmit((data) => {
              setPendingPasswordData(data);
              setPasswordChangeConfirmOpen(true);
            })} className="space-y-4">
              <PasswordField
                id="currentPassword"
                label="Current Password"
                placeholder="Enter current password"
                icon={Lock}
                show={showCurrentPassword}
                onToggle={() => setShowCurrentPassword((v) => !v)}
                registration={changePasswordForm.register("currentPassword")}
                error={pwErrors.currentPassword?.message}
              />
              <PasswordField
                id="newPassword"
                label="New Password"
                placeholder="Enter new password"
                icon={KeyRound}
                show={showNewPassword}
                onToggle={() => setShowNewPassword((v) => !v)}
                registration={changePasswordForm.register("newPassword")}
                error={pwErrors.newPassword?.message}
              />
              <PasswordField
                id="confirmPassword"
                label="Confirm New Password"
                placeholder="Confirm new password"
                icon={KeyRound}
                show={showConfirmPassword}
                onToggle={() => setShowConfirmPassword((v) => !v)}
                registration={changePasswordForm.register("confirmPassword")}
                error={pwErrors.confirmPassword?.message}
              />

              <div className="pt-1 sm:flex sm:justify-end">
                <Button type="submit" className="w-full sm:w-auto" disabled={changePasswordMutation.isPending}>
                  {changePasswordMutation.isPending ? (
                    <LoadingSpinner size="sm" />
                  ) : (
                    <>
                      <Lock className="h-4 w-4" />
                      Change Password
                    </>
                  )}
                </Button>
              </div>
            </form>
          </SectionCard>
        </div>

        <SectionCard
          title="Account information"
          description="Details about your account"
          icon={Info}
          iconTone="bg-info/10 text-info"
        >
          <dl className="divide-y rounded-2xl border">
            <div className="flex min-w-0 items-center justify-between gap-4 px-3.5 py-3">
              <dt className="shrink-0 text-sm text-muted-foreground">Account ID</dt>
              <dd className="min-w-0 truncate font-mono text-sm font-medium">{user?.id?.slice(0, 8) || "N/A"}...</dd>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-4 px-3.5 py-3">
              <dt className="shrink-0 text-sm text-muted-foreground">Member Since</dt>
              <dd className="min-w-0 truncate text-right text-sm font-medium">
                {user?.createdAt
                  ? new Date(user.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "long",
                      year: "numeric",
                    })
                  : "N/A"}
              </dd>
            </div>
            <div className="flex min-w-0 items-center justify-between gap-4 px-3.5 py-3">
              <dt className="shrink-0 text-sm text-muted-foreground">Login Method</dt>
              <dd className="min-w-0 truncate text-right text-sm font-medium">Phone + Password</dd>
            </div>
          </dl>
        </SectionCard>
      </PageContainer>

      <ConfirmationModal
        open={passwordChangeConfirmOpen}
        onOpenChange={(open) => {
          setPasswordChangeConfirmOpen(open);
          if (!open) setPendingPasswordData(null);
        }}
        onConfirm={() => {
          if (pendingPasswordData) {
            changePasswordMutation.mutate(pendingPasswordData);
            setPendingPasswordData(null);
          }
        }}
        variant="password"
        title="Change Password"
        description="Are you sure you want to change your password? Make sure you remember your new password before confirming."
        isLoading={changePasswordMutation.isPending}
      />
    </>
  );
}

/** Password input with a leading icon and a 36px show/hide toggle that never overlaps the text. */
function PasswordField({
  id,
  label,
  placeholder,
  icon: Icon,
  show,
  onToggle,
  registration,
  error,
}: {
  id: string;
  label: string;
  placeholder: string;
  icon: LucideIcon;
  show: boolean;
  onToggle: () => void;
  registration: UseFormRegisterReturn;
  error?: string;
}) {
  return (
    <FormField label={label} htmlFor={id} error={error}>
      <div className="relative">
        <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          id={id}
          type={show ? "text" : "password"}
          className="pl-10 pr-11"
          placeholder={placeholder}
          aria-invalid={!!error}
          {...registration}
        />
        <button
          type="button"
          onClick={onToggle}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground active:scale-95"
        >
          {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
    </FormField>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/context/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { LoadingSpinner } from "@/components/LoadingSpinner";
import { ThemeToggle } from "@/components/ThemeToggle";
import { FormField } from "@/components/FormField";
import type { AuthResponse } from "@shared/schema";
import {
  Wallet,
  Shield,
  TrendingUp,
  Target,
  Phone,
  Lock,
  User,
  Mail,
  Eye,
  EyeOff,
  ArrowRight,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const loginSchema = z.object({
  phone: z.string().min(10, "Phone must be at least 10 digits"),
  password: z.string().min(1, "Password is required"),
});

const signupSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  phone: z.string().min(10, "Phone must be at least 10 digits"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  confirmPassword: z.string(),
}).refine((data) => data.password === data.confirmPassword, {
  message: "Passwords don't match",
  path: ["confirmPassword"],
});

type LoginFormData = z.infer<typeof loginSchema>;
type SignupFormData = z.infer<typeof signupSchema>;

/** Input with a leading icon and optional password visibility toggle. */
function IconInput({
  icon: Icon,
  isPassword,
  className,
  ...props
}: React.ComponentProps<typeof Input> & { icon: LucideIcon; isPassword?: boolean }) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative min-w-0">
      <Icon className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground" />
      <Input
        {...props}
        type={isPassword ? (show ? "text" : "password") : props.type}
        className={cn("h-12 pl-11 sm:h-11", isPassword && "pr-12", className)}
      />
      {isPassword && (
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? "Hide password" : "Show password"}
          className="absolute right-1.5 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        >
          {show ? <EyeOff className="h-[18px] w-[18px]" /> : <Eye className="h-[18px] w-[18px]" />}
        </button>
      )}
    </div>
  );
}

export default function AuthPage() {
  const router = useRouter();
  const { login } = useAuth();
  const { toast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [tab, setTab] = useState("login");

  const loginForm = useForm<LoginFormData>({
    resolver: zodResolver(loginSchema),
    defaultValues: { phone: "", password: "" },
  });

  const signupForm = useForm<SignupFormData>({
    resolver: zodResolver(signupSchema),
    defaultValues: { name: "", email: "", phone: "", password: "", confirmPassword: "" },
  });

  const handleLogin = async (data: LoginFormData) => {
    setIsLoading(true);
    try {
      const response = await api.post<AuthResponse>("/auth/login", data);
      login(response.token, response.user);
      toast({ title: "Welcome back!", description: "Successfully logged in." });
      router.push("/dashboard");
    } catch (error) {
      toast({
        title: "Login failed",
        description: error instanceof Error ? error.message : "Invalid credentials",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignup = async (data: SignupFormData) => {
    setIsLoading(true);
    try {
      const { confirmPassword, ...signupData } = data;
      const response = await api.post<AuthResponse>("/auth/signup", signupData);
      login(response.token, response.user);
      toast({ title: "Account created!", description: "Welcome to FinTrack." });
      router.push("/dashboard");
    } catch (error) {
      toast({
        title: "Signup failed",
        description: error instanceof Error ? error.message : "Could not create account",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const features = [
    { icon: Wallet, title: "Expense Tracking", description: "Track daily expenses with auto-calculations" },
    { icon: TrendingUp, title: "EMI Management", description: "Manage and track your EMI payments" },
    { icon: Target, title: "Goal Setting", description: "Set and achieve your monthly goals" },
    { icon: Shield, title: "Secure & Private", description: "Your data is protected and private" },
  ];

  const le = loginForm.formState.errors;
  const se = signupForm.formState.errors;

  return (
    <div className="relative min-h-dvh bg-background lg:grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      {/* Brand panel (desktop) */}
      <aside className="brand-gradient relative hidden overflow-hidden p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full border-[48px] border-white/10" />
        <div className="pointer-events-none absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-white/10 blur-3xl" />

        <div className="relative flex items-center gap-3">
          <img src="/logo.png" alt="FinTrack logo" className="h-12 w-12 rounded-2xl bg-white object-contain p-1.5 shadow-lg" />
          <div>
            <p className="text-xl font-bold">FinTrack</p>
            <p className="text-sm text-white/75">Personal Finance Manager</p>
          </div>
        </div>

        <div className="relative max-w-lg">
          <h2 className="text-4xl font-extrabold leading-[1.1] tracking-tight xl:text-5xl">
            Take control of your finances
          </h2>
          <p className="mt-4 text-lg text-white/80">
            Track expenses, manage EMIs, set goals, and keep your finances organized all in one place.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-3">
            {features.map((feature) => (
              <div key={feature.title} className="rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
                <feature.icon className="h-5 w-5" />
                <h3 className="mt-3 text-sm font-semibold">{feature.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-white/75">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-white/60">© {new Date().getFullYear()} FinTrack</p>
      </aside>

      {/* Form side */}
      <main className="relative flex min-h-dvh flex-col">
        {/* Mobile hero */}
        <div className="brand-gradient relative overflow-hidden px-6 pb-20 pt-[calc(1.5rem+env(safe-area-inset-top))] text-white lg:hidden">
          <div className="pointer-events-none absolute -right-16 -top-16 h-56 w-56 rounded-full border-[32px] border-white/10" />
          <div className="relative flex items-center gap-3">
            <img src="/logo.png" alt="FinTrack logo" className="h-11 w-11 rounded-2xl bg-white object-contain p-1 shadow-lg" />
            <span className="text-xl font-bold">FinTrack</span>
          </div>
          <h1 className="relative mt-8 text-[28px] font-extrabold leading-tight tracking-tight">
            Take control of
            <br />
            your finances
          </h1>
          <p className="relative mt-2 text-sm text-white/80">Expenses, EMIs, goals — all in one place.</p>
        </div>

        <div className="absolute right-3 top-[calc(0.75rem+env(safe-area-inset-top))] z-10 lg:right-6 lg:top-6">
          <ThemeToggle className="text-white hover:bg-white/15 hover:text-white lg:text-muted-foreground lg:hover:bg-accent lg:hover:text-foreground" />
        </div>

        <div className="relative -mt-12 flex flex-1 items-start justify-center px-4 pb-10 sm:px-6 lg:mt-0 lg:items-center lg:p-12">
          <div className="w-full max-w-md rounded-3xl border bg-card p-5 shadow-xl sm:p-8 lg:border-0 lg:bg-transparent lg:p-0 lg:shadow-none">
            <Tabs value={tab} onValueChange={setTab} className="w-full">
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="login" data-testid="tab-login">Login</TabsTrigger>
                <TabsTrigger value="signup" data-testid="tab-signup">Sign Up</TabsTrigger>
              </TabsList>

              <TabsContent value="login" className="mt-6">
                <div className="mb-6">
                  <h2 className="text-2xl font-extrabold tracking-tight">Welcome back</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Enter your phone and password to login</p>
                </div>
                <form onSubmit={loginForm.handleSubmit(handleLogin)} className="space-y-4" noValidate>
                  <FormField label="Phone Number" htmlFor="login-phone" error={le.phone?.message}>
                    <IconInput
                      icon={Phone}
                      id="login-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="Enter your phone number"
                      aria-invalid={!!le.phone}
                      {...loginForm.register("phone")}
                      data-testid="input-login-phone"
                    />
                  </FormField>
                  <FormField label="Password" htmlFor="login-password" error={le.password?.message}>
                    <IconInput
                      icon={Lock}
                      isPassword
                      id="login-password"
                      autoComplete="current-password"
                      placeholder="Enter your password"
                      aria-invalid={!!le.password}
                      {...loginForm.register("password")}
                      data-testid="input-login-password"
                    />
                  </FormField>
                  <Button type="submit" size="lg" className="mt-2 w-full" disabled={isLoading} data-testid="button-login">
                    {isLoading ? <LoadingSpinner size="sm" /> : (
                      <>
                        Login
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                  <p className="pt-2 text-center text-sm text-muted-foreground">
                    New to FinTrack?{" "}
                    <button type="button" onClick={() => setTab("signup")} className="font-semibold text-primary hover:underline">
                      Create an account
                    </button>
                  </p>
                </form>
              </TabsContent>

              <TabsContent value="signup" className="mt-6">
                <div className="mb-6">
                  <h2 className="text-2xl font-extrabold tracking-tight">Create an account</h2>
                  <p className="mt-1 text-sm text-muted-foreground">Enter your details to get started</p>
                </div>
                <form onSubmit={signupForm.handleSubmit(handleSignup)} className="space-y-4" noValidate>
                  <FormField label="Full Name" htmlFor="signup-name" error={se.name?.message}>
                    <IconInput
                      icon={User}
                      id="signup-name"
                      autoComplete="name"
                      placeholder="Enter your full name"
                      aria-invalid={!!se.name}
                      {...signupForm.register("name")}
                      data-testid="input-signup-name"
                    />
                  </FormField>
                  <FormField label="Email" htmlFor="signup-email" error={se.email?.message}>
                    <IconInput
                      icon={Mail}
                      id="signup-email"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="Enter your email"
                      aria-invalid={!!se.email}
                      {...signupForm.register("email")}
                      data-testid="input-signup-email"
                    />
                  </FormField>
                  <FormField label="Phone Number" htmlFor="signup-phone" error={se.phone?.message}>
                    <IconInput
                      icon={Phone}
                      id="signup-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel"
                      placeholder="Enter your phone number"
                      aria-invalid={!!se.phone}
                      {...signupForm.register("phone")}
                      data-testid="input-signup-phone"
                    />
                  </FormField>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField label="Password" htmlFor="signup-password" error={se.password?.message}>
                      <IconInput
                        icon={Lock}
                        isPassword
                        id="signup-password"
                        autoComplete="new-password"
                        placeholder="Create a password"
                        aria-invalid={!!se.password}
                        {...signupForm.register("password")}
                        data-testid="input-signup-password"
                      />
                    </FormField>
                    <FormField label="Confirm Password" htmlFor="signup-confirm" error={se.confirmPassword?.message}>
                      <IconInput
                        icon={Lock}
                        isPassword
                        id="signup-confirm"
                        autoComplete="new-password"
                        placeholder="Confirm password"
                        aria-invalid={!!se.confirmPassword}
                        {...signupForm.register("confirmPassword")}
                        data-testid="input-signup-confirm"
                      />
                    </FormField>
                  </div>
                  <Button type="submit" size="lg" className="mt-2 w-full" disabled={isLoading} data-testid="button-signup">
                    {isLoading ? <LoadingSpinner size="sm" /> : "Create Account"}
                  </Button>
                  <p className="pt-2 text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <button type="button" onClick={() => setTab("login")} className="font-semibold text-primary hover:underline">
                      Log in
                    </button>
                  </p>
                </form>
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </main>
    </div>
  );
}

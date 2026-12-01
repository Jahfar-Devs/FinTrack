"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm, type Resolver } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { format, parse, parseISO } from "date-fns";
import { CreditCard, ChevronDown, ChevronUp, Trash2, Check, Edit2, Landmark, IndianRupee, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Progress } from "@/components/ui/progress";
import { Badge, type BadgeProps } from "@/components/ui/badge";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/StatusBadge";
import { EmptyState, InlineEmpty } from "@/components/EmptyState";
import { PageLoader, LoadingSpinner } from "@/components/LoadingSpinner";
import { ConfirmationModal } from "@/components/ConfirmationModal";
import { PageHeader, PageContainer } from "@/components/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { FormField } from "@/components/FormField";
import { Fab } from "@/components/Fab";
import { useToast } from "@/hooks/use-toast";
import { api } from "@/lib/api";
import { formatCurrency } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { EMI } from "@shared/schema";

const emiFormSchema = z.object({
  emiTitle: z.string().min(1, "Title is required"),
  startMonth: z.string().min(1, "Start date is required"),
  paymentDay: z.number().min(1).max(31).default(1),
  paymentFrequency: z.enum(["monthly", "weekly", "twice_monthly", "custom"]),
  customIntervalDays: z.number().optional(),
  emiAmountPerMonth: z.number().min(1, "Amount must be at least 1"),
  emiDuration: z.number().min(1, "Must be at least 1"),
  isKuri: z.boolean(),
});

type EMIFormData = z.infer<typeof emiFormSchema>;

const frequencyLabels: Record<string, string> = {
  monthly: "Monthly",
  weekly: "Weekly",
  twice_monthly: "Twice/Month",
  custom: "Custom",
};

const frequencyBadgeVariants: Record<string, BadgeProps["variant"]> = {
  monthly: "info",
  weekly: "violet",
  twice_monthly: "warning",
  custom: "success",
};

function formatScheduleDate(dateStr: string): string {
  // Handle both YYYY-MM and YYYY-MM-DD formats
  if (/^\d{4}-\d{2}$/.test(dateStr)) {
    return format(parse(dateStr, "yyyy-MM", new Date()), "MMM yyyy");
  }
  return format(parse(dateStr, "yyyy-MM-dd", new Date()), "dd MMM yyyy");
}

function ordinalSuffix(day: number | undefined) {
  return day === 1 ? "st" : day === 2 ? "nd" : day === 3 ? "rd" : "th";
}

export default function EMIPage() {
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [selectedEmi, setSelectedEmi] = useState<EMI | null>(null);
  const [expandedEmi, setExpandedEmi] = useState<string | null>(null);
  const [kuriDialogEmi, setKuriDialogEmi] = useState<EMI | null>(null);
  const [kuriAmount, setKuriAmount] = useState("");
  const [kuriDate, setKuriDate] = useState("");
  const [activeTab, setActiveTab] = useState<"all" | "emi" | "kuri">("all");
  const [deleteConfirm, setDeleteConfirm] = useState<{ open: boolean; id: string | null }>({ open: false, id: null });
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: emis, isLoading } = useQuery({
    queryKey: ["/api/emis"],
    queryFn: () => api.get<EMI[]>("/emis"),
  });

  const form = useForm<EMIFormData>({
    // cast: schema has a .default(), so zod input/output types differ (type-only)
    resolver: zodResolver(emiFormSchema) as unknown as Resolver<EMIFormData>,
    defaultValues: {
      emiTitle: "",
      startMonth: format(new Date(), "yyyy-MM"),
      paymentDay: new Date().getDate(),
      paymentFrequency: "monthly",
      customIntervalDays: 30,
      emiAmountPerMonth: 0,
      emiDuration: 12,
      isKuri: false,
    },
  });

  const watchFrequency = form.watch("paymentFrequency");
  const watchIsKuri = form.watch("isKuri");
  const watchPaymentDay = form.watch("paymentDay");

  const buildStartDate = (data: EMIFormData): string => {
    if (/^\d{4}-\d{2}$/.test(data.startMonth)) {
      const day = String(data.paymentDay || 1).padStart(2, "0");
      return `${data.startMonth}-${day}`;
    }
    return data.startMonth;
  };

  const createMutation = useMutation({
    mutationFn: (data: EMIFormData) => {
      const { paymentDay, ...rest } = data;
      const payload: any = { ...rest, startMonth: buildStartDate(data) };
      if (data.paymentFrequency !== "custom") {
        delete payload.customIntervalDays;
      }
      return api.post<EMI>("/emis", payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emis"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "EMI added", description: "Your EMI has been created with a payment schedule." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to create EMI",
        variant: "destructive",
      });
    },
  });

  const updateMutation = useMutation({
    mutationFn: (data: { id: string } & EMIFormData) => {
      const { id, paymentDay, ...rest } = data;
      const payload: any = { ...rest, startMonth: buildStartDate(data) };
      if (rest.paymentFrequency !== "custom") {
        delete payload.customIntervalDays;
      }
      return api.put<EMI>(`/emis/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emis"] });
      toast({ title: "EMI updated", description: "Your EMI has been updated." });
      handleCloseDialog();
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update EMI",
        variant: "destructive",
      });
    },
  });

  const updateScheduleMutation = useMutation({
    mutationFn: ({ emiId, monthIndex }: { emiId: string; monthIndex: number }) =>
      api.patch<EMI>(`/emis/${emiId}/schedule/${monthIndex}`, { status: "paid" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emis"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "Payment marked", description: "Payment marked as paid." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update payment",
        variant: "destructive",
      });
    },
  });

  const kuriMutation = useMutation({
    mutationFn: ({ id, amount, date }: { id: string; amount: number; date?: string }) =>
      api.patch<EMI>(`/emis/${id}/kuri`, { amount, date }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emis"] });
      toast({ title: "Kuri updated", description: "Kuri received amount has been updated." });
      setKuriDialogEmi(null);
      setKuriAmount("");
      setKuriDate("");
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to update kuri",
        variant: "destructive",
      });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/emis/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/emis"] });
      queryClient.invalidateQueries({ queryKey: ["/api/dashboard/stats"] });
      toast({ title: "EMI deleted", description: "The EMI has been removed." });
    },
    onError: (error) => {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Failed to delete EMI",
        variant: "destructive",
      });
    },
  });

  const handleCloseDialog = () => {
    setIsDialogOpen(false);
    setSelectedEmi(null);
    form.reset({
      emiTitle: "",
      startMonth: format(new Date(), "yyyy-MM"),
      paymentDay: new Date().getDate(),
      paymentFrequency: "monthly",
      customIntervalDays: 30,
      emiAmountPerMonth: 0,
      emiDuration: 12,
      isKuri: false,
    });
  };

  const extractPaymentDay = (startMonth: string): number => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(startMonth)) {
      return parseInt(startMonth.split("-")[2], 10);
    }
    return 1;
  };

  const extractYearMonth = (startMonth: string): string => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(startMonth)) {
      return startMonth.substring(0, 7);
    }
    return startMonth;
  };

  const handleEdit = (emi: EMI) => {
    setSelectedEmi(emi);
    form.reset({
      emiTitle: emi.emiTitle,
      startMonth: extractYearMonth(emi.startMonth),
      paymentDay: extractPaymentDay(emi.startMonth),
      paymentFrequency: emi.paymentFrequency || "monthly",
      customIntervalDays: emi.customIntervalDays || 30,
      emiAmountPerMonth: emi.emiAmountPerMonth,
      emiDuration: emi.emiDuration,
      isKuri: emi.isKuri || false,
    });
    setIsDialogOpen(true);
  };

  const handleSubmit = (data: EMIFormData) => {
    if (selectedEmi) {
      updateMutation.mutate({ id: selectedEmi.id, ...data });
    } else {
      createMutation.mutate(data);
    }
  };

  const getProgressPercentage = (emi: EMI) => {
    const paidCount = emi.emiSchedule.filter((s) => s.status === "paid").length;
    return (paidCount / emi.emiSchedule.length) * 100;
  };

  const getPaidAmount = (emi: EMI) => {
    return emi.emiSchedule
      .filter((s) => s.status === "paid")
      .reduce((sum, s) => sum + s.amount, 0);
  };

  const getNextUnpaidIndex = (emi: EMI) =>
    emi.emiSchedule.findIndex((s) => s.status === "unpaid");

  const getDurationLabel = (freq: string) => {
    switch (freq) {
      case "weekly": return "weeks";
      case "twice_monthly": return "payments";
      case "custom": return "payments";
      default: return "months";
    }
  };

  const getFrequencyDescription = (emi: EMI) => {
    const freq = emi.paymentFrequency || "monthly";
    switch (freq) {
      case "weekly": return `${formatCurrency(emi.emiAmountPerMonth)}/week for ${emi.emiDuration} weeks`;
      case "twice_monthly": return `${formatCurrency(emi.emiAmountPerMonth)} twice/month, ${emi.emiDuration} payments`;
      case "custom": return `${formatCurrency(emi.emiAmountPerMonth)} every ${emi.customIntervalDays} days, ${emi.emiDuration} payments`;
      default: return `${formatCurrency(emi.emiAmountPerMonth)}/month for ${emi.emiDuration} months`;
    }
  };

  if (isLoading) {
    return <PageLoader />;
  }

  const filteredEmis = emis?.filter((emi) => {
    if (activeTab === "emi") return !emi.isKuri;
    if (activeTab === "kuri") return emi.isKuri;
    return true;
  }) || [];

  const emiCount = emis?.filter((e) => !e.isKuri).length || 0;
  const kuriCount = emis?.filter((e) => e.isKuri).length || 0;

  const isSaving = createMutation.isPending || updateMutation.isPending;

  return (
    <PageContainer>
      <PageHeader
        title="EMI & Kuri"
        description="Track EMI payments and Kuri (Chit Fund) contributions"
        icon={CreditCard}
        iconTone="bg-warning/15 text-warning"
        data-testid="text-emi-title"
        actions={
          <Button
            className="hidden md:inline-flex"
            onClick={() => setIsDialogOpen(true)}
            data-testid="button-add-emi"
          >
            <Plus className="h-4 w-4" />
            Add EMI / Kuri
          </Button>
        }
      />
      <Fab onClick={() => setIsDialogOpen(true)} label="Add EMI / Kuri" data-testid="fab-add-emi" />

      {/* Add / edit dialog */}
      <Dialog open={isDialogOpen} onOpenChange={(open) => !open && handleCloseDialog()}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{selectedEmi ? "Edit EMI" : "Add New EMI / Kuri"}</DialogTitle>
            <DialogDescription>
              {selectedEmi ? "Update your EMI / Kuri details. Payment schedule will be regenerated." : "Create an EMI or Kuri with custom payment schedule"}
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={form.handleSubmit(handleSubmit)} className="space-y-4">
            <FormField label="Title" htmlFor="emiTitle" error={form.formState.errors.emiTitle?.message}>
              <Input
                id="emiTitle"
                placeholder="e.g., Car Loan, Home Loan, Kuri"
                {...form.register("emiTitle")}
                data-testid="input-emi-title"
              />
            </FormField>

            <div className="flex items-center gap-3 rounded-2xl border bg-muted/30 p-3.5">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <Landmark className="h-5 w-5" />
              </span>
              <div className="min-w-0 flex-1">
                <Label htmlFor="isKuri" className="block cursor-pointer text-sm font-semibold">
                  Kuri (Chit Fund)
                </Label>
                <p className="text-xs text-muted-foreground">Enable if this is a chit fund deposit</p>
              </div>
              <Switch
                id="isKuri"
                checked={watchIsKuri}
                onCheckedChange={(checked) => form.setValue("isKuri", checked)}
              />
            </div>

            <FormField label="Payment Frequency" htmlFor="paymentFrequency">
              <Select
                value={watchFrequency}
                onValueChange={(value) => form.setValue("paymentFrequency", value as any)}
              >
                <SelectTrigger id="paymentFrequency">
                  <SelectValue placeholder="Select frequency" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="monthly">Monthly</SelectItem>
                  <SelectItem value="weekly">Weekly</SelectItem>
                  <SelectItem value="twice_monthly">Twice in a Month</SelectItem>
                  <SelectItem value="custom">Custom Interval</SelectItem>
                </SelectContent>
              </Select>
            </FormField>

            {watchFrequency === "custom" && (
              <FormField label="Interval (days)" htmlFor="customIntervalDays">
                <Input
                  id="customIntervalDays"
                  type="number"
                  placeholder="e.g., 15"
                  {...form.register("customIntervalDays", { valueAsNumber: true })}
                />
              </FormField>
            )}

            {watchFrequency === "monthly" ? (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <FormField label="Start Month" htmlFor="startMonth">
                  <Input
                    id="startMonth"
                    type="month"
                    {...form.register("startMonth")}
                    data-testid="input-start-month"
                  />
                </FormField>
                <FormField
                  label="Payment Date (Day of Month)"
                  htmlFor="paymentDay"
                  hint={`Payment will be due on the ${watchPaymentDay || 1}${ordinalSuffix(watchPaymentDay)} of each month`}
                >
                  <Select
                    value={String(watchPaymentDay || 1)}
                    onValueChange={(val) => form.setValue("paymentDay", parseInt(val, 10))}
                  >
                    <SelectTrigger id="paymentDay">
                      <SelectValue placeholder="Select day" />
                    </SelectTrigger>
                    <SelectContent className="max-h-60 overflow-y-auto">
                      {Array.from({ length: 31 }, (_, i) => i + 1).map((day) => (
                        <SelectItem key={day} value={String(day)}>
                          {day}{ordinalSuffix(day)} of every month
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </FormField>
              </div>
            ) : (
              <FormField label="Start Date" htmlFor="startMonth">
                <Input
                  id="startMonth"
                  type="date"
                  {...form.register("startMonth")}
                  data-testid="input-start-month"
                />
              </FormField>
            )}

            <div className="grid grid-cols-1 gap-4 xs:grid-cols-2">
              <FormField
                label="Amount per Payment"
                htmlFor="emiAmountPerMonth"
                error={form.formState.errors.emiAmountPerMonth?.message}
              >
                <div className="relative">
                  <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
                    ₹
                  </span>
                  <Input
                    id="emiAmountPerMonth"
                    type="number"
                    placeholder="10000"
                    className="pl-8"
                    {...form.register("emiAmountPerMonth", { valueAsNumber: true })}
                    data-testid="input-emi-amount"
                  />
                </div>
              </FormField>
              <FormField
                label="No. of Installments"
                htmlFor="emiDuration"
                error={form.formState.errors.emiDuration?.message}
              >
                <Input
                  id="emiDuration"
                  type="number"
                  placeholder="12"
                  {...form.register("emiDuration", { valueAsNumber: true })}
                  data-testid="input-emi-duration"
                />
              </FormField>
            </div>

            <div className="space-y-1.5 rounded-2xl bg-muted p-4">
              <div className="flex items-center justify-between gap-3 text-sm">
                <span className="font-medium">Total Amount</span>
                <span className="num text-base font-bold">
                  {formatCurrency(
                    (form.watch("emiAmountPerMonth") || 0) * (form.watch("emiDuration") || 0)
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                <span>Frequency</span>
                <span>{frequencyLabels[watchFrequency]}</span>
              </div>
              {watchIsKuri && (
                <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
                  <span>Type</span>
                  <span>Kuri (Chit Fund)</span>
                </div>
              )}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={handleCloseDialog}>
                Cancel
              </Button>
              <Button type="submit" disabled={isSaving} data-testid="button-submit-emi">
                {isSaving ? (
                  <LoadingSpinner size="sm" />
                ) : selectedEmi ? (
                  "Update EMI"
                ) : (
                  watchIsKuri ? "Create Kuri" : "Create EMI"
                )}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Tab Filter */}
      {emis && emis.length > 0 && (
        <SegmentedControl
          className="sm:max-w-md"
          aria-label="Filter EMI and Kuri"
          value={activeTab}
          onChange={setActiveTab}
          options={[
            { value: "all", label: "All", count: emis.length },
            { value: "emi", label: "EMI", icon: CreditCard, count: emiCount },
            { value: "kuri", label: "Kuri", icon: Landmark, count: kuriCount },
          ]}
        />
      )}

      {/* Kuri Received Dialog */}
      <Dialog open={!!kuriDialogEmi} onOpenChange={(open) => !open && setKuriDialogEmi(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Update Kuri Payout</DialogTitle>
            <DialogDescription className="break-words">
              Record the amount received from {kuriDialogEmi?.emiTitle}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            {kuriDialogEmi && (
              <div className="space-y-2 rounded-2xl bg-muted p-4 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Total Kuri Amount</span>
                  <span className="num font-bold">{formatCurrency(kuriDialogEmi.totalAmount)}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Paid So Far</span>
                  <span className="num font-semibold">{formatCurrency(getPaidAmount(kuriDialogEmi))}</span>
                </div>
                <div className="flex items-center justify-between gap-3">
                  <span className="text-muted-foreground">Currently Received</span>
                  <span className="num font-semibold text-success">
                    {formatCurrency(kuriDialogEmi.kuriReceivedAmount || 0)}
                  </span>
                </div>
              </div>
            )}
            <FormField label="Received Amount" htmlFor="kuriAmount">
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-muted-foreground">
                  ₹
                </span>
                <Input
                  id="kuriAmount"
                  type="number"
                  placeholder="Enter received amount"
                  className="pl-8"
                  value={kuriAmount}
                  onChange={(e) => setKuriAmount(e.target.value)}
                />
              </div>
            </FormField>
            <FormField label="Received Date" htmlFor="kuriDate" optional>
              <Input
                id="kuriDate"
                type="date"
                value={kuriDate}
                onChange={(e) => setKuriDate(e.target.value)}
              />
            </FormField>
            <DialogFooter>
              <Button variant="outline" onClick={() => setKuriDialogEmi(null)}>Cancel</Button>
              <Button
                disabled={kuriMutation.isPending || !kuriAmount}
                onClick={() => {
                  if (kuriDialogEmi && kuriAmount) {
                    kuriMutation.mutate({
                      id: kuriDialogEmi.id,
                      amount: Number(kuriAmount),
                      date: kuriDate || undefined,
                    });
                  }
                }}
              >
                {kuriMutation.isPending ? <LoadingSpinner size="sm" /> : "Update Payout"}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>

      {!emis || emis.length === 0 ? (
        <Card>
          <EmptyState
            icon={CreditCard}
            title="No EMIs or Kuris yet"
            description="Add your EMIs or Kuri payments to track schedules and remaining amounts."
            actionLabel="Add First EMI / Kuri"
            onAction={() => setIsDialogOpen(true)}
          />
        </Card>
      ) : filteredEmis.length === 0 ? (
        <InlineEmpty>No {activeTab === "kuri" ? "Kuris" : "EMIs"} found.</InlineEmpty>
      ) : (
        <div className="space-y-4">
          {filteredEmis.map((emi) => {
            const freq = emi.paymentFrequency || "monthly";
            const isKuri = emi.isKuri || false;
            const paidAmount = getPaidAmount(emi);
            const kuriBalance = isKuri ? emi.totalAmount - (emi.kuriReceivedAmount || 0) : 0;
            const paidCount = emi.emiSchedule.filter((s) => s.status === "paid").length;
            const progress = getProgressPercentage(emi);
            const nextIdx = getNextUnpaidIndex(emi);
            const next = nextIdx === -1 ? null : emi.emiSchedule[nextIdx];
            const isOpen = expandedEmi === emi.id;

            return (
              <Card key={emi.id} className="overflow-hidden" data-testid={`emi-card-${emi.id}`}>
                <Collapsible
                  open={isOpen}
                  onOpenChange={() => setExpandedEmi(expandedEmi === emi.id ? null : emi.id)}
                >
                  <div className="space-y-4 p-4 sm:p-5">
                    {/* Header */}
                    <div className="flex min-w-0 items-start gap-3">
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                          isKuri ? "bg-primary/10 text-primary" : "bg-warning/15 text-warning"
                        )}
                      >
                        {isKuri ? <Landmark className="h-5 w-5" /> : <CreditCard className="h-5 w-5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-[15px] font-bold leading-tight">{emi.emiTitle}</h3>
                        <p className="num mt-0.5 break-words text-xs text-muted-foreground">
                          {getFrequencyDescription(emi)}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center gap-1.5">
                          <Badge variant={frequencyBadgeVariants[freq]}>{frequencyLabels[freq]}</Badge>
                          {isKuri && <Badge variant="soft">Kuri</Badge>}
                        </div>
                      </div>
                      <div className="-mr-1 flex shrink-0 items-center gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Edit ${emi.emiTitle}`}
                          onClick={(e) => { e.stopPropagation(); handleEdit(emi); }}
                        >
                          <Edit2 />
                        </Button>
                        {isKuri && (
                          <Button
                            variant="ghost"
                            size="icon-sm"
                            aria-label={`Update Kuri payout for ${emi.emiTitle}`}
                            className="text-success hover:bg-success/10 hover:text-success"
                            onClick={(e) => {
                              e.stopPropagation();
                              setKuriDialogEmi(emi);
                              setKuriAmount(String(emi.kuriReceivedAmount || 0));
                              setKuriDate(emi.kuriReceivedDate || "");
                            }}
                            title="Update Kuri Payout"
                          >
                            <IndianRupee />
                          </Button>
                        )}
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label={`Delete ${emi.emiTitle}`}
                          className="text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                          onClick={(e) => { e.stopPropagation(); setDeleteConfirm({ open: true, id: emi.id }); }}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    </div>

                    {/* Progress */}
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-3 text-xs">
                        <span className="font-medium text-muted-foreground">
                          <span className="num font-bold text-foreground">{paidCount}</span> of{" "}
                          <span className="num">{emi.emiSchedule.length}</span> paid
                        </span>
                        <span className="num font-bold">{Math.round(progress || 0)}%</span>
                      </div>
                      <Progress
                        value={progress}
                        className="h-2"
                        indicatorClassName={isKuri ? "bg-primary" : "bg-warning"}
                      />
                    </div>

                    {/* Metrics */}
                    <div className={cn("grid gap-2.5 sm:gap-3", isKuri ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-2")}>
                      <div className="min-w-0 rounded-xl bg-muted/60 p-3">
                        <p className="text-[11px] font-semibold text-muted-foreground">Total Amount</p>
                        <p className="num mt-0.5 truncate text-base font-bold sm:text-lg">
                          {formatCurrency(emi.totalAmount)}
                        </p>
                      </div>
                      <div className="min-w-0 rounded-xl bg-muted/60 p-3">
                        <p className="text-[11px] font-semibold text-muted-foreground">
                          {isKuri ? "Paid So Far" : "Remaining"}
                        </p>
                        <p
                          className={cn(
                            "num mt-0.5 truncate text-base font-bold sm:text-lg",
                            isKuri ? "text-primary" : "text-warning"
                          )}
                        >
                          {isKuri ? formatCurrency(paidAmount) : formatCurrency(emi.remainingAmount)}
                        </p>
                      </div>
                      {isKuri && (
                        <>
                          <div className="min-w-0 rounded-xl bg-muted/60 p-3">
                            <p className="text-[11px] font-semibold text-muted-foreground">Received Back</p>
                            <p className="num mt-0.5 truncate text-base font-bold text-success sm:text-lg">
                              {formatCurrency(emi.kuriReceivedAmount || 0)}
                            </p>
                            {emi.kuriReceivedDate && (
                              <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                on {format(parseISO(emi.kuriReceivedDate), "dd MMM yyyy")}
                              </p>
                            )}
                          </div>
                          <div className="min-w-0 rounded-xl bg-muted/60 p-3">
                            <p className="text-[11px] font-semibold text-muted-foreground">Balance to Receive</p>
                            <p
                              className={cn(
                                "num mt-0.5 truncate text-base font-bold sm:text-lg",
                                kuriBalance > 0 ? "text-warning" : "text-success"
                              )}
                            >
                              {formatCurrency(kuriBalance)}
                            </p>
                          </div>
                        </>
                      )}
                    </div>

                    {next && (
                      <Button
                        variant="soft"
                        className="w-full"
                        onClick={() =>
                          updateScheduleMutation.mutate({ emiId: emi.id, monthIndex: nextIdx })
                        }
                        disabled={updateScheduleMutation.isPending}
                      >
                        <Check className="h-4 w-4" />
                        Mark next paid · {formatCurrency(next.amount)}
                      </Button>
                    )}

                    {/* Schedule toggle */}
                    <CollapsibleTrigger asChild>
                      <Button
                        variant="ghost"
                        className="h-10 w-full justify-between rounded-xl border px-3.5 text-[13px] text-muted-foreground hover:text-foreground"
                        aria-label={isOpen ? "Hide payment schedule" : "Show payment schedule"}
                        data-testid={`button-toggle-schedule-${emi.id}`}
                      >
                        <span>Payment schedule</span>
                        {isOpen ? <ChevronUp /> : <ChevronDown />}
                      </Button>
                    </CollapsibleTrigger>

                    <CollapsibleContent>
                      {/* Phones: rows */}
                      <div className="space-y-2 md:hidden">
                        {emi.emiSchedule.map((schedule, index) => (
                          <div
                            key={index}
                            className={cn(
                              "flex min-w-0 items-center gap-3 rounded-xl border p-3",
                              index === nextIdx && "border-primary/40 bg-primary/5"
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm font-semibold">
                                {formatScheduleDate((schedule as any).date || (schedule as any).month)}
                              </p>
                              <p className="num text-xs text-muted-foreground">
                                {formatCurrency(schedule.amount)}
                              </p>
                            </div>
                            {schedule.status === "paid" ? (
                              <StatusBadge status={schedule.status} />
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                className="shrink-0"
                                onClick={() =>
                                  updateScheduleMutation.mutate({ emiId: emi.id, monthIndex: index })
                                }
                                disabled={updateScheduleMutation.isPending}
                              >
                                <Check className="h-4 w-4" />
                                Pay
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* md+: table */}
                      <div className="hidden overflow-hidden rounded-2xl border md:block">
                        <Table>
                          <TableHeader>
                            <TableRow className="bg-muted/40 hover:bg-muted/40">
                              <TableHead>Date</TableHead>
                              <TableHead>Amount</TableHead>
                              <TableHead>Status</TableHead>
                              <TableHead className="text-right">Action</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {emi.emiSchedule.map((schedule, index) => (
                              <TableRow key={index} className={cn(index === nextIdx && "bg-primary/5")}>
                                <TableCell className="font-medium">
                                  {formatScheduleDate((schedule as any).date || (schedule as any).month)}
                                </TableCell>
                                <TableCell className="num">
                                  {formatCurrency(schedule.amount)}
                                </TableCell>
                                <TableCell>
                                  <StatusBadge status={schedule.status} />
                                </TableCell>
                                <TableCell className="text-right">
                                  {schedule.status === "unpaid" && (
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      onClick={() =>
                                        updateScheduleMutation.mutate({ emiId: emi.id, monthIndex: index })
                                      }
                                      disabled={updateScheduleMutation.isPending}
                                    >
                                      <Check className="h-4 w-4" />
                                      Mark Paid
                                    </Button>
                                  )}
                                </TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    </CollapsibleContent>
                  </div>
                </Collapsible>
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmationModal
        open={deleteConfirm.open}
        onOpenChange={(open) => setDeleteConfirm({ open, id: open ? deleteConfirm.id : null })}
        onConfirm={() => deleteConfirm.id && deleteMutation.mutate(deleteConfirm.id)}
        variant="delete"
        title="Delete EMI / Kuri"
        description="Are you sure you want to delete this entry? All payment records will be lost and this action cannot be undone."
        isLoading={deleteMutation.isPending}
      />
    </PageContainer>
  );
}

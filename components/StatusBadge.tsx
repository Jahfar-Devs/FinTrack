import { Badge } from "@/components/ui/badge";
import { CheckCircle2, Circle, Clock, XCircle } from "lucide-react";

type StatusType =
  | "paid"
  | "unpaid"
  | "completed"
  | "pending"
  | "worked"
  | "not_worked";

interface StatusBadgeProps {
  status: StatusType;
  className?: string;
}

const statusConfig: Record<
  StatusType,
  { label: string; variant: "success" | "secondary" | "warning" | "destructive"; icon: typeof Circle }
> = {
  paid: { label: "Paid", variant: "success", icon: CheckCircle2 },
  unpaid: { label: "Unpaid", variant: "secondary", icon: Clock },
  completed: { label: "Completed", variant: "success", icon: CheckCircle2 },
  pending: { label: "Pending", variant: "warning", icon: Clock },
  worked: { label: "Worked", variant: "success", icon: CheckCircle2 },
  not_worked: { label: "Not Worked", variant: "secondary", icon: XCircle },
};

export function StatusBadge({ status, className }: StatusBadgeProps) {
  const config = statusConfig[status];
  const Icon = config.icon;

  return (
    <Badge variant={config.variant} className={className}>
      <Icon />
      {config.label}
    </Badge>
  );
}

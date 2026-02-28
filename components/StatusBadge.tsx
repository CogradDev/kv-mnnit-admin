import { Badge } from "@/components/ui/badge";

interface StatusBadgeProps {
  status: string;
}

const statusConfig: Record<
  string,
  { label: string; className: string }
> = {
  approved: { label: "Approved", className: "bg-green-100 text-green-800 border-green-200" },
  pending: { label: "Pending", className: "bg-yellow-100 text-yellow-800 border-yellow-200" },
  rejected: { label: "Rejected", className: "bg-red-100 text-red-800 border-red-200" },
  registered: { label: "Registered", className: "bg-blue-100 text-blue-800 border-blue-200" },
  unregistered: { label: "Not Registered", className: "bg-gray-100 text-gray-600 border-gray-200" },
  verified: { label: "Verified", className: "bg-green-100 text-green-800 border-green-200" },
  unverified: { label: "Unverified", className: "bg-orange-100 text-orange-800 border-orange-200" },
};

export function StatusBadge({ status }: StatusBadgeProps) {
  const config = statusConfig[status?.toLowerCase()] ?? {
    label: status,
    className: "bg-gray-100 text-gray-600 border-gray-200",
  };

  return (
    <Badge
      variant="outline"
      className={`text-xs font-medium ${config.className}`}
    >
      {config.label}
    </Badge>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  School,
  GraduationCap,
  Building2,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

const SOURCE = process.env.NEXT_PUBLIC_SOURCE || "IHFC";

const navItems = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/schools", label: "Schools", icon: School },
  { href: "/teachers", label: "Teachers", icon: GraduationCap },
  { href: "/batches", label: "Training Batches", icon: Users },
];

const sourceConfig = {
  IHFC: { name: "IHFC Admin", color: "bg-purple-600", accent: "text-purple-600" },
  MNNIT: { name: "MNNIT Admin", color: "bg-blue-600", accent: "text-blue-600" },
};

export function Sidebar() {
  const pathname = usePathname();
  const config = sourceConfig[SOURCE as keyof typeof sourceConfig] ?? sourceConfig.IHFC;

  return (
    <aside className="w-64 bg-white border-r border-gray-200 flex flex-col h-screen sticky top-0">
      {/* Logo / Header */}
      <div className={`p-6 ${config.color}`}>
        <div className="flex items-center gap-3">
          <Building2 className="h-8 w-8 text-white" />
          <div>
            <h1 className="text-white font-bold text-lg leading-tight">
              KV Teacher Training
            </h1>
            <p className="text-white/80 text-xs">{config.name}</p>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 p-4 space-y-1">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? `${config.color} text-white shadow-sm`
                  : "text-gray-600 hover:bg-gray-100 hover:text-gray-900"
              )}
            >
              <item.icon className="h-4 w-4 flex-shrink-0" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="p-4 border-t border-gray-200">
        <p className="text-xs text-gray-400 text-center">
          View-only admin panel
        </p>
      </div>
    </aside>
  );
}

import {
  ArrowLeftRight,
  FileText,
  LayoutDashboard,
  Package,
  Settings,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AppMessages } from "@/lib/i18n/messages";

export type NavKey = keyof AppMessages["nav"];

export interface NavItemConfig {
  readonly key: NavKey;
  readonly href: string;
  readonly icon: LucideIcon;
  readonly showInMobileBar: boolean;
}

export const NAV_ITEMS: readonly NavItemConfig[] = [
  { key: "dashboard", href: "/", icon: LayoutDashboard, showInMobileBar: true },
  { key: "items", href: "/items", icon: Package, showInMobileBar: true },
  { key: "stock", href: "/stock", icon: ArrowLeftRight, showInMobileBar: true },
  { key: "invoices", href: "/invoices", icon: FileText, showInMobileBar: true },
  { key: "clients", href: "/clients", icon: Users, showInMobileBar: true },
  { key: "settings", href: "/settings", icon: Settings, showInMobileBar: false },
];

"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  Users,
  Store,
  Package,
  FileText,
  Tag,
  Target,
  ShieldAlert,
  Zap,
  Clock,
  Route,
  Truck,
  Compass,
  TrendingUp,
  BarChart3,
  CheckCheck,
  ListOrdered,
  Sliders,
  Shield,
  Sun,
  Moon,
  Plus,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";

interface CommandItem {
  id: string;
  title: string;
  description: string;
  category: "Panels & Modules" | "Settings & Admin" | "Reports & Folders" | "Quick Actions";
  path?: string;
  action?: () => void;
  icon: any;
  keywords?: string[];
  moduleKey?: string;
}

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  userPermissions?: any;
}

export default function CommandPalette({ isOpen, onClose, userPermissions }: CommandPaletteProps) {
  const [query, setQuery] = useState("");
  const [selectedIndex, setSelectedIndex] = useState(0);
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isOpen) {
      setQuery("");
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  const allItems: CommandItem[] = useMemo(() => [
    // Panels & Modules
    {
      id: "panel-employees",
      title: "Employees Master & Org Tree",
      description: "Workforce directory, reporting hierarchy, positions & status",
      category: "Panels & Modules",
      path: "/employees",
      icon: Users,
      keywords: ["staff", "hr", "sales rep", "manager", "team", "people", "worker"],
      moduleKey: "employees",
    },
    {
      id: "panel-clients",
      title: "Clients & Retailers Master",
      description: "Manage commercial clients, outlets, geolocations and trade terms",
      category: "Panels & Modules",
      path: "/clients",
      icon: Store,
      keywords: ["store", "shop", "counter", "customer", "retailer", "kirana"],
      moduleKey: "clients",
    },
    {
      id: "panel-products",
      title: "Product Catalog & Pricing",
      description: "SKU catalog, pricing tiers, MRP, distributor rates & HSN codes",
      category: "Panels & Modules",
      path: "/products",
      icon: Package,
      keywords: ["items", "skus", "goods", "inventory", "stock", "rate", "price"],
      moduleKey: "products",
    },
    {
      id: "panel-orders",
      title: "Secondary Sales Orders Register",
      description: "Live feed of captured retail orders routed to mapped stockists",
      category: "Panels & Modules",
      path: "/orders",
      icon: FileText,
      keywords: ["sales", "invoices", "booking", "secondary", "dispatch"],
      moduleKey: "orders",
    },
    {
      id: "panel-schemes",
      title: "Scheme Master & Trade Promotions",
      description: "Trade discounts, slab tiered pricing, BOGO and promotional deals",
      category: "Panels & Modules",
      path: "/schemes",
      icon: Tag,
      keywords: ["offers", "discounts", "slabs", "promotions", "incentives"],
      moduleKey: "schemes",
    },
    {
      id: "panel-targets",
      title: "Sales Targets & Quota Master",
      description: "Assign quota commitments, monthly metrics, and achievement tracking",
      category: "Panels & Modules",
      path: "/targets",
      icon: Target,
      keywords: ["quota", "goals", "budget", "kpi", "achievement"],
      moduleKey: "targets",
    },
    {
      id: "panel-beats",
      title: "Market Beats & Route Planning",
      description: "Pre-defined day-wise route plans assigned to Field Officers",
      category: "Panels & Modules",
      path: "/beats",
      icon: Route,
      keywords: ["route", "beat", "journey", "coverage", "day schedule"],
      moduleKey: "beats",
    },
    {
      id: "panel-distributors",
      title: "Distributors & Stockists Network",
      description: "Warehouse partners, stock holding, primary supply chain",
      category: "Panels & Modules",
      path: "/distributors",
      icon: Truck,
      keywords: ["stockist", "wholesaler", "partner", "dealer", "godown"],
      moduleKey: "distributors",
    },
    {
      id: "panel-retailers",
      title: "Retail Outlets Master",
      description: "Directory of retail stores with GPS geocodes and distributor mapping",
      category: "Panels & Modules",
      path: "/retailers",
      icon: Store,
      keywords: ["shop", "outlet", "pos", "point of sale", "merchant"],
      moduleKey: "retailers",
    },
    {
      id: "panel-leads",
      title: "Channel CRM & Lead Pipeline",
      description: "Recruit, qualify, and convert prospect stockists and modern trade counters",
      category: "Panels & Modules",
      path: "/leads",
      icon: TrendingUp,
      keywords: ["crm", "prospects", "funnel", "pipeline", "deals", "conversion"],
      moduleKey: "leads",
    },

    // Settings & Admin
    {
      id: "settings-users",
      title: "User Credentials & Access Control",
      description: "Manage login credentials, reset passwords, role rights and hide panels/reports",
      category: "Settings & Admin",
      path: "/admin/users",
      icon: Shield,
      keywords: ["permissions", "login", "credentials", "passwords", "security", "rbac", "rights", "hide"],
      moduleKey: "users",
    },
    {
      id: "settings-approvals",
      title: "Approval Workflows & Hierarchy Settings",
      description: "Configure approval routing matrices, SLA auto-approvals, and review field requests",
      category: "Settings & Admin",
      path: "/approvals",
      icon: CheckCheck,
      keywords: ["approval", "hierarchy", "requests", "workflow", "matrix", "decision"],
      moduleKey: "approvals",
    },
    {
      id: "settings-picklists",
      title: "Picklist Dropdown Masters",
      description: "Configure system dropdown options: Designations, Departments, Zones, Outlets",
      category: "Settings & Admin",
      path: "/admin/picklists",
      icon: ListOrdered,
      keywords: ["picklist", "dropdown", "options", "designation", "department", "zone"],
      moduleKey: "picklists",
    },
    {
      id: "settings-custom-fields",
      title: "Custom Fields Designer",
      description: "Add dynamic custom fields with formulas, dropdowns, and validation rules",
      category: "Settings & Admin",
      path: "/admin/custom-fields",
      icon: Sliders,
      keywords: ["dynamic fields", "attributes", "schema", "properties", "meta"],
      moduleKey: "custom_fields",
    },
    {
      id: "settings-sla",
      title: "SLA Master & Automated Escalations",
      description: "Configure service level agreements, resolution timeframes, breach tracking",
      category: "Settings & Admin",
      path: "/sla",
      icon: ShieldAlert,
      keywords: ["sla", "escalation", "breach", "turnaround", "policy"],
      moduleKey: "sla",
    },
    {
      id: "settings-automation",
      title: "Automation Rules Engine",
      description: "Automated stage promotions (Lead to Customer), triggers, and notifications",
      category: "Settings & Admin",
      path: "/automation",
      icon: Zap,
      keywords: ["automation", "trigger", "workflow", "webhook", "rules"],
      moduleKey: "automation",
    },
    {
      id: "settings-schedule",
      title: "Scheduling Engine & Background Jobs",
      description: "Configure future-dated price adjustments, promotional launches, and transitions",
      category: "Settings & Admin",
      path: "/schedule",
      icon: Clock,
      keywords: ["scheduler", "future changes", "cron", "background jobs", "pricing"],
      moduleKey: "schedule",
    },

    // Reports & Folders
    {
      id: "report-analytics",
      title: "Executive BI Analytics & Visual Reporting",
      description: "Secondary sales turnover, rep call strike rates, SKU penetration and CSV exports",
      category: "Reports & Folders",
      path: "/analytics",
      icon: BarChart3,
      keywords: ["bi", "reports", "graphs", "kpi", "performance", "charts", "export", "dashboard"],
      moduleKey: "analytics",
    },
    {
      id: "report-visits",
      title: "Field Attendance & GPS Visit Audit Log",
      description: "GPS check-in logs, counter visit durations, and reasons for non-ordering",
      category: "Reports & Folders",
      path: "/visits",
      icon: Compass,
      keywords: ["attendance", "gps", "audit", "calls", "duration", "tracking", "log"],
      moduleKey: "visits",
    },

    // Quick Actions
    {
      id: "action-theme",
      title: `Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`,
      description: `Toggle application visual theme to ${theme === "dark" ? "Light" : "Dark"} for comfortable contrast`,
      category: "Quick Actions",
      action: () => toggleTheme(),
      icon: theme === "dark" ? Sun : Moon,
      keywords: ["dark mode", "light mode", "theme", "contrast", "color"],
    },
    {
      id: "action-add-employee",
      title: "Register New Employee",
      description: "Add a new workforce member to reporting hierarchy",
      category: "Quick Actions",
      path: "/employees",
      icon: Plus,
      keywords: ["new employee", "hire", "onboard employee", "staff add"],
      moduleKey: "employees",
    },
    {
      id: "action-take-order",
      title: "Take New Secondary Sales Order",
      description: "Capture sales order from retail counter and route to distributor",
      category: "Quick Actions",
      path: "/orders/new",
      icon: Plus,
      keywords: ["new order", "book order", "create sale"],
      moduleKey: "orders",
    },
    {
      id: "action-switch-user",
      title: "Switch User Account / Login",
      description: "Switch active session to another user or administrator account",
      category: "Quick Actions",
      path: "/admin/users",
      icon: Users,
      keywords: ["switch user", "login", "account", "logout", "role"],
    },
  ], [theme, toggleTheme]);

  // Filter items based on user permissions and search query
  const filteredItems = useMemo(() => {
    return allItems.filter((item) => {
      // Permission check: if user has this module marked as visible: false, hide it
      if (item.moduleKey && userPermissions?.modules) {
        const mod = userPermissions.modules[item.moduleKey];
        if (mod && mod.visible === false) return false;
      }

      if (!query.trim()) return true;

      const q = query.toLowerCase().trim();
      const matchTitle = item.title.toLowerCase().includes(q);
      const matchDesc = item.description.toLowerCase().includes(q);
      const matchKeywords = item.keywords?.some((k) => k.toLowerCase().includes(q));
      const matchCategory = item.category.toLowerCase().includes(q);

      return matchTitle || matchDesc || matchKeywords || matchCategory;
    });
  }, [allItems, userPermissions, query]);

  // Handle keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev < filteredItems.length - 1 ? prev + 1 : 0));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredItems.length - 1));
      } else if (e.key === "Enter" && filteredItems[selectedIndex]) {
        e.preventDefault();
        handleSelect(filteredItems[selectedIndex]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, filteredItems, selectedIndex]);

  const handleSelect = (item: CommandItem) => {
    onClose();
    if (item.action) {
      item.action();
    } else if (item.path) {
      router.push(item.path);
    }
  };

  if (!isOpen) return null;

  // Group filtered items by category
  const categories: Array<CommandItem["category"]> = [
    "Panels & Modules",
    "Settings & Admin",
    "Reports & Folders",
    "Quick Actions",
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-16 sm:pt-24 px-4 bg-slate-950/70 backdrop-blur-sm animate-in fade-in duration-150">
      <div
        className="relative w-full max-w-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[80vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Bar */}
        <div className="flex items-center gap-3 px-4 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50">
          <Search className="h-5 w-5 text-indigo-600 dark:text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search panels, settings, reports, quick actions... (e.g. 'users', 'sla', 'pricing')"
            className="w-full bg-transparent text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
          {query ? (
            <button
              onClick={() => setQuery("")}
              className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd className="hidden sm:inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-semibold text-slate-500 bg-slate-200/60 dark:bg-slate-800 rounded border border-slate-300 dark:border-slate-700">
              ESC
            </kbd>
          )}
        </div>

        {/* Results List */}
        <div className="overflow-y-auto p-2 divide-y divide-slate-100 dark:divide-slate-800/60 space-y-2">
          {filteredItems.length === 0 ? (
            <div className="p-8 text-center text-slate-500 dark:text-slate-400">
              <Search className="h-8 w-8 mx-auto mb-2 opacity-40 text-slate-400" />
              <p className="text-sm font-semibold">No panels or settings matching &ldquo;{query}&rdquo;</p>
              <p className="text-xs mt-1 text-slate-400">Try searching for keywords like &ldquo;users&rdquo;, &ldquo;reports&rdquo;, &ldquo;pricing&rdquo;, or &ldquo;scheme&rdquo;.</p>
            </div>
          ) : (
            categories.map((cat) => {
              const catItems = filteredItems.filter((i) => i.category === cat);
              if (catItems.length === 0) return null;

              return (
                <div key={cat} className="pt-2 first:pt-0">
                  <div className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                    {cat}
                  </div>
                  <div className="space-y-0.5 mt-1">
                    {catItems.map((item) => {
                      const itemIndex = filteredItems.indexOf(item);
                      const isSelected = itemIndex === selectedIndex;
                      const Icon = item.icon;

                      return (
                        <div
                          key={item.id}
                          onClick={() => handleSelect(item)}
                          onMouseEnter={() => setSelectedIndex(itemIndex)}
                          className={`flex items-center justify-between p-2.5 rounded-xl cursor-pointer transition ${
                            isSelected
                              ? "bg-indigo-600 text-white shadow-xs"
                              : "hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300"
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className={`p-2 rounded-lg shrink-0 ${
                                isSelected
                                  ? "bg-white/20 text-white"
                                  : "bg-indigo-50 dark:bg-slate-800 text-indigo-600 dark:text-indigo-400"
                              }`}
                            >
                              <Icon className="h-4 w-4" />
                            </span>
                            <div className="min-w-0">
                              <p className={`text-xs font-semibold truncate ${isSelected ? "text-white" : "text-slate-900 dark:text-slate-100"}`}>
                                {item.title}
                              </p>
                              <p className={`text-[11px] truncate mt-0.5 ${isSelected ? "text-indigo-100" : "text-slate-500 dark:text-slate-400"}`}>
                                {item.description}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 pl-3 shrink-0">
                            {item.path && (
                              <span
                                className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                                  isSelected
                                    ? "bg-indigo-700 text-indigo-100"
                                    : "bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {item.path}
                              </span>
                            )}
                            <ArrowRight className={`h-3.5 w-3.5 ${isSelected ? "text-white" : "text-slate-400"}`} />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts */}
        <div className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-slate-200/70 dark:bg-slate-800 rounded text-[10px]">↑</kbd>
              <kbd className="px-1.5 py-0.5 bg-slate-200/70 dark:bg-slate-800 rounded text-[10px]">↓</kbd>
              Navigate
            </span>
            <span className="flex items-center gap-1">
              <kbd className="px-1.5 py-0.5 bg-slate-200/70 dark:bg-slate-800 rounded text-[10px]">↵</kbd>
              Open
            </span>
          </div>
          <span className="flex items-center gap-1 text-[10px] font-medium text-slate-400">
            <Sparkles className="h-3 w-3 text-indigo-500" />
            Antigravity Global Panel & Settings Search
          </span>
        </div>
      </div>
    </div>
  );
}

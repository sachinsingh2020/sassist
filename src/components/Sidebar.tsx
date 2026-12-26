import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import ProfileModal from "./ProfileModal";
import { useAuth } from "./AuthProvider";
import {
  LayoutDashboard,
  Package,
  Store,
  Truck,
  MapPin,
  Tag,
  Users,
  ChevronRight,
  ChevronDown,
  Navigation,
  Compass,
  FileText,
  ShoppingBag,
  BarChart3,
  Sliders,
  Building2,
  UserCheck,
  Target,
  ShieldAlert,
  Zap,
  Clock,
  UploadCloud,
  CheckCheck,
  ListOrdered,
  Shield,
  Lock,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Columns3,
  KeyRound,
  Folder,
  FolderOpen,
} from "lucide-react";

interface NavItem {
  name: string;
  href: string;
  icon: any;
  highlight?: boolean;
  moduleKey?: string;
}

interface NavFolder {
  key: string;
  label: string;
  items: NavItem[];
}

const INDEPENDENT_ITEMS: NavItem[] = [
  { name: "Executive Dashboard", href: "/", icon: LayoutDashboard },
  { name: "Universal Data Importer", href: "/imports", icon: UploadCloud },
];

const NAV_FOLDERS: NavFolder[] = [
  {
    key: "panels",
    label: "Panels",
    items: [
      { name: "Field Rep Mode (GPS)", href: "/field", icon: Navigation, highlight: true },
      { name: "Employee Master", href: "/employees", icon: Users, moduleKey: "employees" },
      { name: "Retail / Distributor Network", href: "/clients", icon: Store, moduleKey: "clients" },
      { name: "Lead Master", href: "/leads", icon: UserCheck, moduleKey: "clients" },
      { name: "Address Master", href: "/addresses", icon: Building2 },
      { name: "Product Catalog Master", href: "/products", icon: Package, moduleKey: "products" },
      { name: "Secondary Orders", href: "/orders", icon: FileText, moduleKey: "orders" },
      { name: "Distributor Portal (DMS)", href: "/distributor-portal", icon: Truck, moduleKey: "distributors" },
      { name: "Mobile POS Terminal", href: "/pos", icon: ShoppingBag, moduleKey: "orders" },
      { name: "Beats & Route Planning", href: "/beats", icon: MapPin, moduleKey: "beats" },
      { name: "Trade Schemes & Discounts", href: "/schemes", icon: Tag, moduleKey: "schemes" },
      { name: "Target Master & Goals", href: "/targets", icon: Target, moduleKey: "targets" },
    ],
  },
  {
    key: "reports",
    label: "Reports",
    items: [
      { name: "Executive BI Analytics", href: "/analytics", icon: BarChart3, moduleKey: "analytics" },
      { name: "GPS Visit Audit Log", href: "/visits", icon: Compass, moduleKey: "visits" },
    ],
  },
  {
    key: "settings",
    label: "System Settings",
    items: [
      { name: "Picklist Dropdowns", href: "/admin/picklists", icon: ListOrdered, moduleKey: "picklists" },
      { name: "Dynamic Field Builder", href: "/admin/custom-fields", icon: Sliders, moduleKey: "custom_fields" },
      { name: "Column & Report Settings", href: "/admin/column-settings", icon: Columns3, moduleKey: "column_settings" },
      { name: "Approval Workflows", href: "/approvals", icon: CheckCheck, moduleKey: "approvals" },
      { name: "SLA Escalation Engine", href: "/sla", icon: ShieldAlert, moduleKey: "sla" },
      { name: "Automation Rules Master", href: "/automation", icon: Zap, moduleKey: "automation" },
      { name: "Job Scheduler", href: "/schedule", icon: Clock, moduleKey: "schedule" },
    ],
  },
  {
    key: "rights",
    label: "Rights",
    items: [
      { name: "Access & Master Rights", href: "/admin/master-rights", icon: KeyRound, moduleKey: "master_rights" },
      { name: "User Credentials & RBAC", href: "/admin/users", icon: Shield, moduleKey: "users" },
    ],
  },
];

interface SidebarProps {
  onClose?: () => void;
  isMobile?: boolean;
}

export default function Sidebar({ onClose, isMobile = false }: SidebarProps) {
  const pathname = usePathname();
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [openFolders, setOpenFolders] = useState<Record<string, boolean>>({
    panels: true,
    reports: true,
    settings: false,
    rights: false,
  });
  const { user, isVisible, canWrite } = useAuth();

  useEffect(() => {
    if (!isMobile) {
      const saved = localStorage.getItem("sassist_sidebar_collapsed");
      if (saved === "true") setCollapsed(true);
    }
    try {
      const savedFolders = localStorage.getItem("sassist_sidebar_folders");
      if (savedFolders) {
        setOpenFolders((prev) => ({ ...prev, ...JSON.parse(savedFolders) }));
      }
    } catch {}
  }, [isMobile]);

  // Auto-open folder containing active route
  useEffect(() => {
    const activeFolder = NAV_FOLDERS.find((f) =>
      f.items.some((item) => item.href === pathname)
    );
    if (activeFolder) {
      setOpenFolders((prev) => ({ ...prev, [activeFolder.key]: true }));
    }
  }, [pathname]);

  const toggleFolder = (key: string) => {
    setOpenFolders((prev) => {
      const next = { ...prev, [key]: !prev[key] };
      try {
        localStorage.setItem("sassist_sidebar_folders", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem("sassist_sidebar_collapsed", String(next));
      return next;
    });
  };

  const isCollapsed = !isMobile && collapsed;

  const handleLinkClick = () => {
    if (isMobile && onClose) onClose();
  };

  const renderNavLink = (item: NavItem) => {
    const isActive = pathname === item.href;
    const Icon = item.icon;
    const isReadOnly = item.moduleKey ? !canWrite(item.moduleKey) : false;

    return (
      <Link
        key={item.name}
        href={item.href}
        onClick={handleLinkClick}
        title={item.name}
        className={`group relative flex items-center ${
          isCollapsed ? "justify-center px-2 py-2" : "justify-between px-2.5 py-1.5"
        } rounded-lg text-xs font-medium transition-all ${
          isActive
            ? "bg-indigo-600 text-white shadow-sm shadow-indigo-500/30 font-semibold"
            : "text-slate-300 hover:bg-slate-800 hover:text-white"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon
            className={`h-4 w-4 shrink-0 ${
              isActive ? "text-white" : item.highlight ? "text-emerald-400" : "text-slate-400"
            }`}
          />
          {!isCollapsed && <span className="truncate">{item.name}</span>}
        </div>
        {!isCollapsed && (
          <div className="flex items-center gap-1 shrink-0">
            {isReadOnly && (
              <span
                className="text-[9px] px-1 py-0.2 rounded bg-amber-500/20 text-amber-300 font-semibold flex items-center gap-0.5"
                title="Read-Only Mode"
              >
                <Lock className="h-2.5 w-2.5" /> Read
              </span>
            )}
            {isActive ? (
              <ChevronRight className="h-3.5 w-3.5 text-white/80" />
            ) : item.highlight ? (
              <span className="text-[9px] px-1 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-bold uppercase">
                GPS
              </span>
            ) : null}
          </div>
        )}
      </Link>
    );
  };

  return (
    <aside
      className={`${
        isCollapsed ? "w-[68px]" : "w-64"
      } h-full bg-slate-900 text-slate-100 flex flex-col shrink-0 border-r border-slate-800 select-none transition-all duration-200`}
    >
      {/* Brand Header */}
      <div
        className={`h-14 ${
          isCollapsed ? "px-2 justify-center" : "px-4 justify-between"
        } flex items-center border-b border-slate-800 bg-slate-950/50`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-rose-500 to-indigo-600 flex items-center justify-center font-black text-white shadow-md shadow-rose-500/20 shrink-0">
            S
          </div>
          {!isCollapsed && (
            <div className="truncate">
              <span className="font-bold text-base tracking-tight text-white">SAssist</span>
              <span className="ml-1 text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-400 font-semibold uppercase">
                CRM
              </span>
            </div>
          )}
        </div>

        {!isMobile && !isCollapsed && (
          <button
            onClick={toggleCollapsed}
            title="Collapse Sidebar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
          >
            <PanelLeftClose className="h-4 w-4" />
          </button>
        )}

        {isMobile && (
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        )}
      </div>

      {/* Expand button when collapsed */}
      {isCollapsed && (
        <div className="py-2 flex justify-center border-b border-slate-800/60 bg-slate-950/30">
          <button
            onClick={toggleCollapsed}
            title="Expand Sidebar"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <PanelLeftOpen className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Navigation: Independent Items + Collapsible Folders */}
      <div className={`flex-1 overflow-y-auto py-2.5 ${isCollapsed ? "px-2" : "px-2.5"} space-y-2`}>
        {/* Independent Top-Level: Dashboard & Import */}
        <div className="space-y-0.5">
          {INDEPENDENT_ITEMS.filter((i) => !i.moduleKey || isVisible(i.moduleKey)).map(renderNavLink)}
        </div>

        <div className="border-t border-slate-800/80" />

        {/* Grouped Folders: Panels, Reports, System Settings, Rights */}
        {NAV_FOLDERS.map((folder) => {
          const visibleItems = folder.items.filter(
            (item) => !item.moduleKey || isVisible(item.moduleKey)
          );
          if (visibleItems.length === 0) return null;
          const isOpen = isCollapsed ? true : Boolean(openFolders[folder.key]);

          return (
            <div key={folder.key} className="space-y-0.5">
              {!isCollapsed && (
                <button
                  type="button"
                  onClick={() => toggleFolder(folder.key)}
                  className="w-full flex items-center justify-between px-2 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider text-slate-400 hover:text-slate-100 hover:bg-slate-800/60 transition"
                >
                  <span className="flex items-center gap-1.5">
                    {isOpen ? (
                      <FolderOpen className="h-3.5 w-3.5 text-indigo-400" />
                    ) : (
                      <Folder className="h-3.5 w-3.5 text-slate-500" />
                    )}
                    {folder.label}
                  </span>
                  {isOpen ? (
                    <ChevronDown className="h-3 w-3 text-slate-500" />
                  ) : (
                    <ChevronRight className="h-3 w-3 text-slate-500" />
                  )}
                </button>
              )}
              {isOpen && (
                <div className={isCollapsed ? "space-y-0.5" : "pl-2 space-y-0.5"}>
                  {visibleItems.map(renderNavLink)}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Footer Profile info */}
      <div className="p-3 border-t border-slate-800 bg-slate-950/40">
        <button
          onClick={() => setProfileModalOpen(true)}
          className={`w-full flex items-center ${isCollapsed ? "justify-center" : "gap-2.5 text-left"} hover:bg-slate-800/60 p-1.5 -m-1.5 rounded-xl transition group`}
          title={isCollapsed ? `${user?.name || "Profile"} — Click to view & edit` : "Click to view & edit your profile details"}
        >
          <div className="h-8 w-8 rounded-full bg-gradient-to-tr from-indigo-500 to-rose-500 text-white font-bold text-xs flex items-center justify-center shrink-0 shadow-xs">
            {user?.name
              ? user.name
                  .split(" ")
                  .map((p: string) => p[0])
                  .slice(0, 2)
                  .join("")
              : "RS"}
          </div>
          {!isCollapsed && (
            <div className="overflow-hidden flex-1">
              <p className="text-xs font-semibold text-white truncate group-hover:text-indigo-400 transition">
                {user?.name || "Rajesh Sharma"}
              </p>
              <p className="text-[10px] text-slate-400 font-mono truncate">
                {user?.role?.replace(/_/g, " ") || "SUPER ADMIN"}
              </p>
            </div>
          )}
        </button>
      </div>

      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </aside>
  );
}

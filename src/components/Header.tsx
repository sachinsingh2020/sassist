"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Menu, Bell, ShieldCheck, Search, Shield, LogOut, Key, User } from "lucide-react";
import ThemeToggle from "./ThemeToggle";
import ProfileModal from "./ProfileModal";
import RefreshButton from "./RefreshButton";
import CommandPalette from "./CommandPalette";
import { useAuth } from "./AuthProvider";
import Link from "next/link";
import { getUserNotifications, markNotificationRead } from "@/actions/approvals";

interface HeaderProps {
  onOpenMobileMenu: () => void;
}

interface PopoverCoords {
  top: number;
  right: number;
}

export default function Header({ onOpenMobileMenu }: HeaderProps) {
  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [userDropdownOpen, setUserDropdownOpen] = useState(false);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [mounted, setMounted] = useState(false);
  const [notifCoords, setNotifCoords] = useState<PopoverCoords>({ top: 64, right: 16 });
  const [userCoords, setUserCoords] = useState<PopoverCoords>({ top: 64, right: 16 });

  const notifBtnRef = useRef<HTMLButtonElement>(null);
  const userBtnRef = useRef<HTMLButtonElement>(null);
  const notifMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);

  const { user, permissions, logout } = useAuth();

  const updatePopoverPosition = useCallback(
    (btn: HTMLButtonElement | null, setter: (c: PopoverCoords) => void) => {
      if (!btn) return;
      const rect = btn.getBoundingClientRect();
      setter({
        top: rect.bottom + 8,
        right: Math.max(8, window.innerWidth - rect.right),
      });
    },
    []
  );

  useEffect(() => {
    setMounted(true);
    loadNotifications();

    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      }
      if (e.key === "Escape") {
        setNotificationsOpen(false);
        setUserDropdownOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!notificationsOpen && !userDropdownOpen) return;

    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        notificationsOpen &&
        !notifBtnRef.current?.contains(target) &&
        !notifMenuRef.current?.contains(target)
      ) {
        setNotificationsOpen(false);
      }
      if (
        userDropdownOpen &&
        !userBtnRef.current?.contains(target) &&
        !userMenuRef.current?.contains(target)
      ) {
        setUserDropdownOpen(false);
      }
    };

    const handleReposition = () => {
      if (notificationsOpen) updatePopoverPosition(notifBtnRef.current, setNotifCoords);
      if (userDropdownOpen) updatePopoverPosition(userBtnRef.current, setUserCoords);
    };

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("resize", handleReposition);
    window.addEventListener("scroll", handleReposition, true);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("resize", handleReposition);
      window.removeEventListener("scroll", handleReposition, true);
    };
  }, [notificationsOpen, userDropdownOpen, updatePopoverPosition]);

  const loadNotifications = async () => {
    try {
      const data = await getUserNotifications();
      setNotifications(data || []);
    } catch (e) {
      console.error("Error loading notifications:", e);
    }
  };

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  const handleNotificationClick = async (id: string) => {
    try {
      await markNotificationRead(id);
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
    } catch (e) {
      console.error(e);
    }
  };

  const toggleNotifications = () => {
    const next = !notificationsOpen;
    if (next) {
      setUserDropdownOpen(false);
      updatePopoverPosition(notifBtnRef.current, setNotifCoords);
    }
    setNotificationsOpen(next);
  };

  const toggleUserDropdown = () => {
    const next = !userDropdownOpen;
    if (next) {
      setNotificationsOpen(false);
      updatePopoverPosition(userBtnRef.current, setUserCoords);
    }
    setUserDropdownOpen(next);
  };

  return (
    <>
      <header className="h-14 bg-white dark:bg-slate-900 border-b border-slate-300 dark:border-slate-700 px-3 sm:px-5 flex items-center justify-between sticky top-0 z-40 transition-colors shrink-0">
        <div className="flex items-center gap-3">
          {/* Mobile Hamburger Menu Toggle */}
          <button
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="md:hidden p-2 rounded-lg text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            <Link href="/" className="font-bold text-slate-900 dark:text-slate-100 hover:text-indigo-600 transition">
              SAssist
            </Link>
            <span className="hidden sm:inline">/</span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 truncate">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
              Enterprise CRM
            </span>
          </div>

          {/* Global Search Bar (Trigger for CommandPalette) */}
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="hidden md:flex items-center gap-2 ml-4 px-3 py-1 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:border-slate-300 dark:hover:border-slate-700 transition text-xs shadow-xs"
          >
            <Search className="h-3.5 w-3.5 text-indigo-500" />
            <span>Search panels, settings, reports...</span>
            <kbd className="ml-2 px-1.5 py-0.5 text-[10px] font-semibold bg-white dark:bg-slate-800 rounded border border-slate-200 dark:border-slate-700 text-slate-500">
              Ctrl+K
            </kbd>
          </button>
        </div>

        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Mobile Search Icon Button */}
          <button
            onClick={() => setCommandPaletteOpen(true)}
            className="md:hidden h-8 w-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 shadow-xs"
            title="Search panels & settings (Ctrl+K)"
          >
            <Search className="h-4 w-4 text-indigo-500" />
          </button>

          {/* Global Sync Button */}
          <RefreshButton label="Sync" mode="global" />

          {/* Light / Dark Mode Toggle */}
          <ThemeToggle />

          {/* Notifications Dropdown Button */}
          <div className="relative">
            <button
              ref={notifBtnRef}
              onClick={toggleNotifications}
              className="h-8 w-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-center text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800 transition relative shadow-xs"
              title="Notifications & Approval Decisions"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500 absolute top-1 right-1 ring-2 ring-white dark:ring-slate-900"></span>
              )}
            </button>
          </div>

          <div className="h-5 w-px bg-slate-200 dark:bg-slate-800 hidden sm:block"></div>

          {/* User Profile & Account Switcher Dropdown */}
          <div className="relative">
            <button
              ref={userBtnRef}
              onClick={toggleUserDropdown}
              className="flex items-center gap-2 pl-1 pr-2 py-0.5 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800 transition group border border-transparent hover:border-slate-200 dark:hover:border-slate-700"
              title="Click to view profile, switch account, or log in"
            >
              <div className="h-8 w-8 rounded-lg bg-gradient-to-tr from-indigo-600 to-rose-500 text-white font-bold text-xs flex items-center justify-center shadow-xs">
                {user?.name
                  ? user.name
                      .split(" ")
                      .map((p: string) => p[0])
                      .slice(0, 2)
                      .join("")
                  : "RS"}
              </div>
              <div className="text-left hidden sm:block">
                <span className="block text-xs font-bold text-slate-900 dark:text-slate-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition leading-tight truncate max-w-[120px]">
                  {user?.name || "Rajesh Sharma"}
                </span>
                <span className="block text-[10px] text-slate-500 dark:text-slate-400 leading-tight">
                  {user?.role?.replace(/_/g, " ") || "SUPER ADMIN"}
                </span>
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* Portal: Notifications Menu (always above sticky headers & table panes) */}
      {mounted &&
        notificationsOpen &&
        createPortal(
          <div
            ref={notifMenuRef}
            style={{ top: notifCoords.top, right: notifCoords.right }}
            className="fixed w-80 sm:w-96 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl py-2 z-[9999] animate-in fade-in duration-100"
          >
            <div className="px-4 py-2 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                <Bell className="h-3.5 w-3.5 text-indigo-500" /> Notifications & Approvals
              </span>
              <Link
                href="/approvals"
                onClick={() => setNotificationsOpen(false)}
                className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline font-semibold"
              >
                View All
              </Link>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
              {notifications.length === 0 ? (
                <div className="py-8 text-center text-slate-400">No new notifications</div>
              ) : (
                notifications.slice(0, 5).map((n) => (
                  <div
                    key={n.id}
                    onClick={() => handleNotificationClick(n.id)}
                    className={`p-3 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/50 transition ${
                      !n.isRead ? "bg-indigo-50/40 dark:bg-indigo-950/20" : ""
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-slate-900 dark:text-slate-100 text-[11px]">
                        {n.title}
                      </p>
                      <span className="text-[9px] text-slate-400 shrink-0">
                        {new Date(n.createdAt).toLocaleDateString("en-IN", {
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 line-clamp-2">
                      {n.message}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>,
          document.body
        )}

      {/* Portal: User Profile Account Menu (always above sticky headers & table panes) */}
      {mounted &&
        userDropdownOpen &&
        createPortal(
          <div
            ref={userMenuRef}
            style={{ top: userCoords.top, right: userCoords.right }}
            className="fixed w-64 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-2xl shadow-2xl py-2 z-[9999] animate-in fade-in duration-100"
          >
            <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800/80">
              <p className="text-xs font-bold text-slate-900 dark:text-slate-100">
                {user?.name || "Rajesh Sharma"}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                {user?.email || "admin@sassist.com"}
              </p>
              <span className="inline-block mt-1 text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60">
                {user?.role || "SUPER_ADMIN"}
              </span>
            </div>

            <div className="py-1">
              <button
                onClick={() => {
                  setUserDropdownOpen(false);
                  setProfileModalOpen(true);
                }}
                className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <User className="h-4 w-4 text-indigo-500" />
                <span>View Profile & Edit Requests</span>
              </button>

              <Link
                href="/admin/users"
                onClick={() => setUserDropdownOpen(false)}
                className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Shield className="h-4 w-4 text-purple-500" />
                <span>Credentials & Access Rights (RBAC)</span>
              </Link>

              <Link
                href="/login"
                onClick={() => setUserDropdownOpen(false)}
                className="w-full text-left px-4 py-2 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2"
              >
                <Key className="h-4 w-4 text-amber-500" />
                <span>Switch Login / Sign In</span>
              </Link>

              <div className="my-1 border-t border-slate-100 dark:border-slate-800"></div>

              <button
                onClick={async () => {
                  setUserDropdownOpen(false);
                  await logout();
                }}
                className="w-full text-left px-4 py-2 text-xs text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-2"
              >
                <LogOut className="h-4 w-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>,
          document.body
        )}

      {/* Global Command Palette Search Modal */}
      <CommandPalette
        isOpen={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        userPermissions={permissions}
      />

      {/* Profile Details & Field-by-Field Change Modal */}
      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
      />
    </>
  );
}

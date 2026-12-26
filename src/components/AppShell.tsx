"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import Sidebar from "./Sidebar";
import Header from "./Header";
import BottomNav from "./BottomNav";
import DynamicDocumentTitle from "./DynamicDocumentTitle";

export default function AppShell({ children }: { children: React.ReactNode }) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const pathname = usePathname();

  if (pathname === "/login") {
    return (
      <div className="min-h-screen bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]">
        <DynamicDocumentTitle />
        {children}
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-[#F2F1ED] dark:bg-[#1E2024] text-[#2C3036] dark:text-[#D6D9DE]">
      <DynamicDocumentTitle />
      {/* Desktop Sidebar (hidden on small screens) */}
      <div className="hidden md:flex md:shrink-0">
        <Sidebar onClose={() => {}} />
      </div>

      {/* Mobile Sidebar Slide-over Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 md:hidden">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
            onClick={() => setMobileMenuOpen(false)}
          />

          {/* Drawer content */}
          <div className="fixed inset-y-0 left-0 max-w-xs w-full bg-slate-900 shadow-2xl flex flex-col z-50 animate-in slide-in-from-left duration-200">
            <Sidebar onClose={() => setMobileMenuOpen(false)} isMobile={true} />
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        <Header onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="flex-1 overflow-y-auto bg-[#F2F1ED] dark:bg-[#1E2024] p-2 sm:p-3.5 pb-20 md:pb-4 transition-colors">
          <div className="w-full space-y-3">{children}</div>
        </main>
        {/* Mobile Thumb-Friendly Bottom Navigation */}
        <BottomNav />
      </div>
    </div>
  );
}

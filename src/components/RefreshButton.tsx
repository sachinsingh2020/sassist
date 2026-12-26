"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";
import { syncAllPagesGlobally } from "@/actions/sync";

interface RefreshButtonProps {
  onRefresh?: () => Promise<void> | void;
  label?: string;
  mode?: "page" | "global" | "modal";
  className?: string;
}

export default function RefreshButton({
  onRefresh,
  label = "Refresh",
  mode = "page",
  className = "",
}: RefreshButtonProps) {
  const router = useRouter();
  const [spinning, setSpinning] = useState(false);

  const handleClick = async () => {
    setSpinning(true);
    try {
      if (mode === "modal") {
        // Modal-only refresh: reload dropdowns/data inside popup without reloading full page
        if (onRefresh) {
          await onRefresh();
        }
        return;
      }
      if (mode === "global") {
        await syncAllPagesGlobally();
        try {
          sessionStorage.clear();
        } catch {}
      }
      if (onRefresh) {
        await onRefresh();
      }
      router.refresh();
      window.location.reload();
    } catch {
      // ignore
    } finally {
      setSpinning(false);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={
        mode === "global"
          ? "Sync all pages globally"
          : mode === "modal"
          ? "Refresh popup options"
          : "Refresh current page"
      }
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#22252B] text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition shadow-xs ${className}`}
      title={
        mode === "global"
          ? "Global Sync: Clear all caches and reload latest DB state across all pages"
          : mode === "modal"
          ? "Refresh dropdown options & latest values inside this popup only"
          : "Refresh: Hard reload current page with fresh DB records, columns & KPIs"
      }
    >
      <RefreshCw
        className={`h-3.5 w-3.5 text-[#3B5E78] dark:text-[#76A2C4] ${
          spinning ? "animate-spin" : ""
        }`}
      />
      <span>{label}</span>
    </button>
  );
}

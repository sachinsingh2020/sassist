"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { RefreshCw } from "lucide-react";

interface RefreshButtonProps {
  onRefresh?: () => Promise<void> | void;
  label?: string;
  className?: string;
}

export default function RefreshButton({
  onRefresh,
  label = "Refresh",
  className = "",
}: RefreshButtonProps) {
  const router = useRouter();
  const [spinning, setSpinning] = useState(false);

  const handleClick = async () => {
    setSpinning(true);
    try {
      if (onRefresh) {
        await onRefresh();
      }
      router.refresh();
    } finally {
      setTimeout(() => setSpinning(false), 600);
    }
  };

  return (
    <button
      onClick={handleClick}
      aria-label="Refresh page data"
      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-700 transition shadow-xs ${className}`}
      title="Refresh data from server"
    >
      <RefreshCw
        className={`h-3.5 w-3.5 text-indigo-600 dark:text-indigo-400 ${
          spinning ? "animate-spin" : ""
        }`}
      />
      <span>{label}</span>
    </button>
  );
}

"use client";

import { useTheme } from "./ThemeProvider";
import { Sun, Moon } from "lucide-react";

export default function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();

  return (
    <button
      onClick={toggleTheme}
      aria-label="Toggle Light and Dark Mode"
      className="p-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-slate-50 dark:hover:bg-slate-800 transition shadow-xs flex items-center gap-1.5"
      title={`Switch to ${theme === "dark" ? "Light" : "Dark"} Mode`}
    >
      {theme === "dark" ? (
        <>
          <Sun className="h-4 w-4 text-amber-400 transition-transform hover:rotate-45" />
          <span className="hidden xl:inline text-xs font-semibold text-slate-300">Light</span>
        </>
      ) : (
        <>
          <Moon className="h-4 w-4 text-indigo-600 transition-transform hover:-rotate-12" />
          <span className="hidden xl:inline text-xs font-semibold text-slate-700">Dark</span>
        </>
      )}
    </button>
  );
}

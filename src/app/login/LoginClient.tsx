"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Shield,
  Sparkles,
  Zap,
} from "lucide-react";
import { loginWithCredentials } from "@/actions/auth";

export default function LoginClient() {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await loginWithCredentials(identifier, password);
      if (res.success) {
        router.push("/");
        router.refresh();
      } else {
        setError(res.error || "Login failed. Please check your credentials.");
      }
    });
  };

  const handleQuickLogin = (idVal: string, passVal: string) => {
    setIdentifier(idVal);
    setPassword(passVal);
    setError(null);

    startTransition(async () => {
      const res = await loginWithCredentials(idVal, passVal);
      if (res.success) {
        router.push("/");
        router.refresh();
      } else {
        setError(res.error || "Login failed.");
      }
    });
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[350px] bg-gradient-to-br from-indigo-500/20 via-purple-500/10 to-transparent blur-3xl pointer-events-none" />

      <div className="sm:mx-auto sm:w-full sm:max-w-md text-center relative z-10">
        <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-indigo-600 shadow-xl shadow-indigo-600/30 text-white mb-4">
          <Shield className="h-8 w-8" />
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight text-white">
          SAssist FMCG CRM
        </h2>
        <p className="mt-2 text-xs text-slate-400">
          Field Sales Automation, Secondary Order Intake & Stockist Intelligence
        </p>
      </div>

      <div className="mt-8 sm:mx-auto sm:w-full sm:max-w-md relative z-10 px-4">
        <div className="bg-slate-800/80 border border-slate-700/80 backdrop-blur-xl py-8 px-6 shadow-2xl rounded-3xl sm:px-10">
          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800 text-xs text-rose-300 flex items-start gap-2.5">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-rose-400" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Email Address or Employee Code
              </label>
              <div className="relative">
                <input
                  type="text"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="admin@sassist.com or EMP-101"
                  className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-900/90 rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white placeholder:text-slate-500"
                />
                <Mail className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your login password..."
                  className="w-full pl-9 pr-9 py-2.5 text-xs bg-slate-900/90 rounded-xl border border-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white placeholder:text-slate-500"
                />
                <Lock className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isPending}
              className="w-full mt-2 flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-500 transition shadow-lg shadow-indigo-600/30 disabled:opacity-50"
            >
              {isPending ? "Authenticating..." : "Sign In to Portal"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          {/* Quick Demo Sign In Options */}
          <div className="mt-6 pt-6 border-t border-slate-700/60">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block mb-3">
              1-Click Fast Sign In (Demo Roles):
            </span>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => handleQuickLogin("admin@sassist.com", "password123")}
                className="w-full p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-700/60 text-left transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-bold text-indigo-400 group-hover:text-indigo-300">
                    Super Admin • Rajesh Sharma
                  </div>
                  <div className="text-[10px] text-slate-500">admin@sassist.com (Full Rights)</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-indigo-950/60 text-indigo-400 border border-indigo-800">
                  Login
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("vikram.asm@sassist.crm", "password123")}
                className="w-full p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-700/60 text-left transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-bold text-blue-400 group-hover:text-blue-300">
                    Area Sales Manager • Vikram Malhotra
                  </div>
                  <div className="text-[10px] text-slate-500">vikram.asm@sassist.crm (Manager)</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-blue-950/60 text-blue-400 border border-blue-800">
                  Login
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("rep@sassist.com", "password123")}
                className="w-full p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-700/60 text-left transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-bold text-emerald-400 group-hover:text-emerald-300">
                    Field Sales Rep • Amit Verma
                  </div>
                  <div className="text-[10px] text-slate-500">rep@sassist.com (Order Booking)</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-400 border border-emerald-800">
                  Login
                </span>
              </button>

              <button
                type="button"
                onClick={() => handleQuickLogin("distributor@sassist.com", "password123")}
                className="w-full p-2.5 rounded-xl bg-slate-900/60 hover:bg-slate-900 border border-slate-700/60 text-left transition flex items-center justify-between group"
              >
                <div>
                  <div className="text-xs font-bold text-amber-400 group-hover:text-amber-300">
                    Distributor Stockist • Suresh Gupta
                  </div>
                  <div className="text-[10px] text-slate-500">distributor@sassist.com (Stockist)</div>
                </div>
                <span className="text-[10px] px-2 py-0.5 rounded bg-amber-950/60 text-amber-400 border border-amber-800">
                  Login
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

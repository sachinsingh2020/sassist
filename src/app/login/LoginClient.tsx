"use client";

import { useState, useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Lock,
  Mail,
  Eye,
  EyeOff,
  AlertCircle,
  ArrowRight,
  Shield,
  Zap,
  CheckCircle2,
  Users,
  Copy,
  Building2,
  Store,
  Sparkles,
} from "lucide-react";
import { loginWithCredentials } from "@/actions/auth";

interface SampleUser {
  id: string;
  name: string;
  email: string;
  empCode: string;
  role: string;
  designation: string;
  passwordSample: string;
}

interface LoginClientProps {
  initialSampleUsers?: SampleUser[];
}

const DEFAULT_SAMPLE_USERS: SampleUser[] = [
  {
    id: "admin-1",
    name: "Rajesh Sharma (Admin)",
    email: "admin@sassist.com",
    empCode: "EMP-ADMIN",
    role: "SUPER_ADMIN",
    designation: "Managing Director & Super Admin",
    passwordSample: "password123",
  },
  {
    id: "mgr-1",
    name: "Vikram Malhotra (Area Sales Manager)",
    email: "manager@sassist.com",
    empCode: "EMP-MGR",
    role: "AREA_SALES_MANAGER",
    designation: "Area Sales Manager",
    passwordSample: "password123",
  },
  {
    id: "rep-1",
    name: "Amit Verma (Field Rep)",
    email: "rep@sassist.com",
    empCode: "EMP-REP",
    role: "SALES_REP",
    designation: "Field Sales Officer",
    passwordSample: "password123",
  },
  {
    id: "dist-1",
    name: "Suresh Gupta (Metro Dist.)",
    email: "distributor@sassist.com",
    empCode: "EMP-DIST",
    role: "DISTRIBUTOR",
    designation: "Authorized Stockist / Distributor",
    passwordSample: "password123",
  },
  {
    id: "ret-1",
    name: "Anand Kumar (Apex Retailer)",
    email: "retailer@sassist.com",
    empCode: "EMP-RET",
    role: "RETAILER",
    designation: "Retail Outlet Partner",
    passwordSample: "password123",
  },
  {
    id: "prom-1",
    name: "Pooja Singh (Brand Promoter)",
    email: "promoter@sassist.com",
    empCode: "EMP-PROM",
    role: "PROMOTER",
    designation: "Modern Trade Promoter",
    passwordSample: "password123",
  },
];

export default function LoginClient({ initialSampleUsers = DEFAULT_SAMPLE_USERS }: LoginClientProps) {
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectTarget = searchParams.get("redirect") || "/";

  const handleLogin = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setError(null);

    startTransition(async () => {
      const res = await loginWithCredentials(identifier, password);
      if (res.success) {
        router.push(redirectTarget);
        router.refresh();
      } else {
        setError(res.error || "Login failed. Please check your credentials.");
      }
    });
  };

  const handle1ClickLogin = (userEmail: string, userPass: string) => {
    setIdentifier(userEmail);
    setPassword(userPass);
    setError(null);

    startTransition(async () => {
      const res = await loginWithCredentials(userEmail, userPass);
      if (res.success) {
        router.push(redirectTarget);
        router.refresh();
      } else {
        setError(res.error || "Login failed. Please check your credentials.");
      }
    });
  };

  const fillFormCredentials = (email: string, pass: string) => {
    setIdentifier(email);
    setPassword(pass);
    setCopiedId(email);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const sampleUsers = initialSampleUsers.length > 0 ? initialSampleUsers : DEFAULT_SAMPLE_USERS;

  const getRoleBadge = (role: string) => {
    switch (role) {
      case "SUPER_ADMIN":
        return { label: "Super Admin", color: "bg-indigo-900/60 text-indigo-300 border-indigo-700" };
      case "AREA_SALES_MANAGER":
        return { label: "Sales Manager", color: "bg-blue-900/60 text-blue-300 border-blue-700" };
      case "SALES_REP":
        return { label: "Sales Rep", color: "bg-emerald-900/60 text-emerald-300 border-emerald-700" };
      case "DISTRIBUTOR":
        return { label: "Distributor", color: "bg-amber-900/60 text-amber-300 border-amber-700" };
      case "RETAILER":
        return { label: "Retailer", color: "bg-purple-900/60 text-purple-300 border-purple-700" };
      case "PROMOTER":
        return { label: "Promoter", color: "bg-pink-900/60 text-pink-300 border-pink-700" };
      default:
        return { label: role, color: "bg-slate-800 text-slate-300 border-slate-700" };
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-center py-10 px-4 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[700px] h-[400px] bg-gradient-to-br from-indigo-600/20 via-purple-600/10 to-transparent blur-3xl pointer-events-none" />

      {/* Header Brand */}
      <div className="sm:mx-auto sm:w-full sm:max-w-4xl text-center relative z-10 mb-6">
        <div className="inline-flex items-center justify-center h-14 w-14 rounded-2xl bg-gradient-to-tr from-indigo-600 to-rose-600 shadow-xl shadow-indigo-600/30 text-white mb-3">
          <Shield className="h-8 w-8" />
        </div>
        <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
          SAssist FMCG Enterprise CRM
        </h1>
        <p className="mt-2 text-xs sm:text-sm text-slate-400 max-w-xl mx-auto">
          Secure Authentication Portal • Field Sales Automation, Secondary Order Intake, and Multi-Tier Role Access Control
        </p>
      </div>

      <div className="sm:mx-auto sm:w-full sm:max-w-5xl relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Main Login Form (Left Column) */}
          <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 backdrop-blur-xl p-6 sm:p-8 rounded-3xl shadow-2xl">
            <div className="mb-6">
              <h2 className="text-lg font-bold text-white">Sign In to Your Account</h2>
              <p className="text-xs text-slate-400 mt-1">
                Enter your credentials or choose a sample role on the right.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              {error && (
                <div className="p-3.5 rounded-xl bg-rose-950/70 border border-rose-800 text-xs text-rose-300 flex items-start gap-2.5">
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
                    placeholder="e.g. admin@sassist.com or EMP-ADMIN"
                    className="w-full pl-9 pr-3 py-2.5 text-xs bg-slate-950/90 rounded-xl border border-slate-700/80 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white placeholder:text-slate-500"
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
                    className="w-full pl-9 pr-9 py-2.5 text-xs bg-slate-950/90 rounded-xl border border-slate-700/80 focus:outline-none focus:ring-2 focus:ring-indigo-500 text-white placeholder:text-slate-500"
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
                {isPending ? "Authenticating Session..." : "Sign In to Portal"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-slate-800 text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300">Default Password for all sample users:</span>{" "}
              <code className="bg-slate-950 px-1.5 py-0.5 rounded text-indigo-400 border border-slate-800 font-mono">
                password123
              </code>
            </div>
          </div>

          {/* Sample Role Logins (Right Column) */}
          <div className="lg:col-span-7 bg-slate-900/60 border border-slate-800 backdrop-blur-xl p-6 sm:p-8 rounded-3xl shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Users className="w-4 h-4 text-indigo-400" />
                  Sample Role Credentials & 1-Click Login
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Click any role card below to test the portal with individual role permissions:
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto pr-1">
              {sampleUsers.map((item) => {
                const badge = getRoleBadge(item.role);
                return (
                  <div
                    key={item.id}
                    className="p-3.5 rounded-2xl bg-slate-950/80 border border-slate-800 hover:border-indigo-600/50 transition flex flex-col justify-between group"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 mb-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.color}`}
                        >
                          {badge.label}
                        </span>
                        <span className="font-mono text-[10px] text-slate-400 bg-slate-900 px-1.5 py-0.2 rounded border border-slate-800">
                          {item.empCode}
                        </span>
                      </div>

                      <div className="text-xs font-bold text-white group-hover:text-indigo-300 transition">
                        {item.name}
                      </div>

                      <div className="text-[11px] text-slate-400 mt-1 space-y-0.5 font-mono">
                        <div>
                          <span className="text-slate-500">Email:</span> {item.email}
                        </div>
                        <div>
                          <span className="text-slate-500">Password:</span> {item.passwordSample}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-slate-800/80 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handle1ClickLogin(item.email, item.passwordSample)}
                        disabled={isPending}
                        className="flex-1 py-1.5 px-2.5 rounded-lg text-[11px] font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-xs transition flex items-center justify-center gap-1 disabled:opacity-50"
                      >
                        <Zap className="w-3 h-3 text-amber-300" />
                        1-Click Login
                      </button>

                      <button
                        type="button"
                        onClick={() => fillFormCredentials(item.email, item.passwordSample)}
                        title="Fill Credentials into form"
                        className="py-1.5 px-2.5 rounded-lg text-[11px] font-medium bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-700 transition"
                      >
                        {copiedId === item.email ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="w-3.5 h-3.5 text-slate-400" />
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

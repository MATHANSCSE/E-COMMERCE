"use client";

import {
  BarChart3,
  FileSpreadsheet,
  Home,
  Layers,
  Package,
  Settings,
  ShoppingCart,
  Sparkles,
  User,
  Warehouse,
} from "lucide-react";

export type AppSection = "home" | "analytics" | "orders" | "warehouse" | "reports" | "settings";

interface NavbarProps {
  activeSection: AppSection;
  onSelectSection: (s: AppSection) => void;
  is3D: boolean;
  onToggle3D: () => void;
  onOpenChat: () => void;
  alertCount: number;
}

const NAV_ITEMS: Array<{ id: AppSection; label: string; icon: typeof Home }> = [
  { id: "home", label: "Home", icon: Home },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "orders", label: "Orders", icon: Package },
  { id: "warehouse", label: "Warehouse", icon: Warehouse },
  { id: "reports", label: "Reports", icon: FileSpreadsheet },
  { id: "settings", label: "Settings", icon: Settings },
];

export default function Navbar({
  activeSection,
  onSelectSection,
  is3D,
  onToggle3D,
  onOpenChat,
  alertCount,
}: NavbarProps) {
  return (
    <nav className="sticky top-3 z-30 mb-5 rounded-2xl px-4 py-2.5 bg-[#060D09]/90 backdrop-blur-xl border border-emerald-500/20 shadow-2xl shadow-black/70">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {/* Brand Logo */}
        <button
          type="button"
          onClick={() => onSelectSection("home")}
          className="flex items-center gap-2.5 text-left group"
        >
          <div className="h-9 w-9 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shadow-[0_0_16px_rgba(16,185,129,0.3)] group-hover:scale-105 transition">
            <ShoppingCart className="w-5 h-5 text-emerald-400" />
          </div>
          <div className="text-lg font-bold tracking-tight">
            <span className="text-white">Orderly </span>
            <span className="text-emerald-400">AI</span>
          </div>
        </button>

        {/* Center Specific Function Navigation Buttons */}
        <div className="flex flex-wrap items-center gap-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectSection(item.id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium transition ${
                  active
                    ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/50 shadow-[0_0_16px_rgba(16,185,129,0.22)]"
                    : "text-slate-300 hover:text-emerald-300 hover:bg-emerald-950/40 border border-transparent"
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
                {item.id === "warehouse" && alertCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-rose-500/25 text-rose-300 text-[10px] border border-rose-500/40">
                    {alertCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Right Quick Function Buttons */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onOpenChat}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold emerald-glow-btn text-slate-950 transition"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>AI Chat</span>
          </button>

          <button
            type="button"
            onClick={onToggle3D}
            title="Toggle 3D / 2D View"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-xs font-medium bg-emerald-950/50 hover:bg-emerald-900/50 text-emerald-300 border border-emerald-500/30 transition"
          >
            <Layers className="w-3.5 h-3.5" />
            <span>{is3D ? "3D" : "2D"}</span>
          </button>

          <button
            type="button"
            onClick={() => onSelectSection("settings")}
            aria-label="Workspace Settings"
            className="h-8 w-8 rounded-full bg-emerald-950/60 border border-emerald-500/35 flex items-center justify-center text-emerald-300 hover:border-emerald-400 transition"
          >
            <User className="w-4 h-4" />
          </button>
        </div>
      </div>
    </nav>
  );
}

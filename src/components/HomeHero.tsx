"use client";

import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  FilePlus2,
  PackageSearch,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import type { AppSection } from "./Navbar";

interface HomeHeroProps {
  onNavigate: (section: AppSection) => void;
  onOpenChat: () => void;
  onOpenSerials: () => void;
  onOpenNewClaim: () => void;
}

export default function HomeHero({
  onNavigate,
  onOpenChat,
  onOpenSerials,
  onOpenNewClaim,
}: HomeHeroProps) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-emerald-500/25 bg-[#050B08] mb-5 shadow-2xl shadow-black/80">
      <div className="grid grid-cols-1 lg:grid-cols-12 items-center">
        {/* Left Hero Copy & Specific Function Action Buttons */}
        <div className="lg:col-span-6 p-7 md:p-10 z-10">
          <div className="w-12 h-1 rounded-full bg-gradient-to-r from-emerald-400 to-green-500 mb-5 shadow-[0_0_12px_rgba(16,185,129,0.8)]" />

          <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-white">
            E-Commerce
            <span className="block bg-gradient-to-r from-emerald-300 via-emerald-400 to-green-500 bg-clip-text text-transparent">
              Order Insights
            </span>
          </h1>

          <p className="mt-3 text-sm sm:text-base text-slate-300 max-w-md leading-relaxed">
            Track orders. Analyze performance. Uncover hidden blind spots, damaged serial numbers,
            and get AI-powered insights.
          </p>

          {/* 3 Feature Pill Buttons (matching reference image) */}
          <div className="mt-5 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 border border-emerald-500/35 transition"
            >
              <BarChart3 className="w-3.5 h-3.5 text-emerald-400" />
              Smart Analytics
            </button>

            <button
              type="button"
              onClick={onOpenChat}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 border border-emerald-500/35 transition"
            >
              <Zap className="w-3.5 h-3.5 text-emerald-400" />
              AI Assistant
            </button>

            <button
              type="button"
              onClick={() => onNavigate("warehouse")}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-medium bg-emerald-950/60 hover:bg-emerald-900/70 text-emerald-200 border border-emerald-500/35 transition"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              Delay & Blind-Spot Alerts
            </button>
          </div>

          {/* Primary + Secondary Specific Action Buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("analytics")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-bold text-slate-950 emerald-glow-btn transition hover:-translate-y-0.5"
            >
              <Sparkles className="w-4 h-4" />
              Explore Dashboard
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={onOpenSerials}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-emerald-950/50 hover:bg-emerald-900/60 text-emerald-200 border border-emerald-500/35 transition"
            >
              <PackageSearch className="w-4 h-4 text-emerald-400" />
              Inspect Serial Complaints
            </button>

            <button
              type="button"
              onClick={onOpenNewClaim}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-slate-900/80 hover:bg-emerald-950/60 text-slate-200 border border-emerald-500/25 transition"
            >
              <FilePlus2 className="w-4 h-4 text-emerald-400" />
              New Damage Claim
            </button>
          </div>
        </div>

        {/* Right Hero Cyber-Emerald Visual */}
        <div className="lg:col-span-6 relative min-h-[260px] lg:min-h-[370px] flex items-center justify-end overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-[#050B08] via-transparent to-transparent z-10 pointer-events-none" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#050B08] via-transparent to-transparent z-10 pointer-events-none" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/orderly-hero.jpg"
            alt="Orderly AI Cyber-Emerald E-Commerce Analytics"
            className="w-full h-full object-cover object-center opacity-95"
          />
        </div>
      </div>

      {/* Quick Action Bar at Bottom of Hero */}
      <div className="px-7 py-3 bg-[#040806]/90 border-t border-emerald-500/15 flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400 flex items-center gap-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-emerald-400" />
          Quick Jump: Every dashboard module has its own dedicated button in the top navigation bar.
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => onNavigate("reports")}
            className="text-emerald-300 hover:text-emerald-200 underline underline-offset-4"
          >
            View Financial Reports
          </button>
          <span className="text-slate-600">·</span>
          <button
            type="button"
            onClick={() => onNavigate("settings")}
            className="text-emerald-300 hover:text-emerald-200 underline underline-offset-4"
          >
            System & 3D Settings
          </button>
        </div>
      </div>
    </section>
  );
}

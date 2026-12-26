"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeftRight,
  CreditCard,
  Globe,
  LayoutDashboard,
  Loader2,
  Bell,
  LogOut,
  Menu,
  Plus,
  ShieldCheck,
  UserCheck,
  UserRound,
  Wallet,
  X,
} from "lucide-react";
import { PaystoneLogo } from "@/components/logo";
import { NotificationBell } from "@/components/notifications/notification-bell";
import { buttonVariants } from "@/components/ui/button";
import { apiRequest } from "@/lib/api-client";
import { modeDescription, modeLabel, modeShortLabel, type AppMode } from "@/lib/config";
import { initials } from "@/lib/format";
import type { UserDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/dashboard", label: "Vue d’ensemble", icon: LayoutDashboard },
  { href: "/dashboard/portefeuille", label: "Portefeuille", icon: Wallet },
  { href: "/dashboard/cartes", label: "Mes cartes", icon: CreditCard },
  { href: "/dashboard/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/dashboard/profil", label: "Profil émetteur", icon: UserRound },
  { href: "/dashboard/securite", label: "Sécurité", icon: ShieldCheck },
  { href: "/dashboard/kyc", label: "Vérification d’identité", icon: UserCheck },
  { href: "/dashboard/notifications", label: "Notifications", icon: Bell },
];

function isActive(pathname: string, href: string): boolean {
  if (href === "/dashboard") return pathname === "/dashboard";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function pageTitle(pathname: string): string {
  if (pathname === "/dashboard") return "Vue d’ensemble";
  if (pathname.startsWith("/dashboard/portefeuille")) return "Portefeuille";
  if (pathname.startsWith("/dashboard/cartes/")) return "Détail de la carte";
  if (pathname.startsWith("/dashboard/cartes")) return "Mes cartes";
  if (pathname.startsWith("/dashboard/transactions")) return "Transactions";
  if (pathname.startsWith("/dashboard/profil")) return "Profil émetteur";
  if (pathname.startsWith("/dashboard/securite")) return "Sécurité";
  if (pathname.startsWith("/dashboard/kyc")) return "Vérification d’identité";
  if (pathname.startsWith("/dashboard/notifications")) return "Notifications";
  return "Tableau de bord";
}

function modeDotClass(mode: AppMode): string {
  if (mode === "stripe_live") return "bg-gold animate-pulse-soft";
  if (mode === "stripe_test") return "bg-ivory";
  return "bg-ivory/40";
}

function SidebarContent({
  pathname,
  mode,
  user,
  loggingOut,
  onLogout,
}: {
  pathname: string;
  mode: AppMode;
  user: UserDTO;
  loggingOut: boolean;
  onLogout: () => void;
}) {
  return (
    <>
      <div className="flex h-16 shrink-0 items-center border-b border-ivory/[0.07] px-6">
        <PaystoneLogo href="/dashboard" />
      </div>

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.2em] text-ivory/30">Espace personnel</p>
        <nav className="mt-3 space-y-1" aria-label="Navigation du tableau de bord">
          {NAV_ITEMS.map((item) => {
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "group flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  active
                    ? "bg-ivory/[0.07] text-ivory"
                    : "text-ivory/55 hover:bg-ivory/[0.04] hover:text-ivory",
                )}
              >
                <item.icon
                  className={cn(
                    "h-[18px] w-[18px] shrink-0 transition-colors",
                    active ? "text-gold" : "text-ivory/40 group-hover:text-ivory/70",
                  )}
                  strokeWidth={1.9}
                  aria-hidden="true"
                />
                {item.label}
                {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-gold" aria-hidden="true" /> : null}
              </Link>
            );
          })}
        </nav>

        <div className="mt-6 space-y-1 border-t border-ivory/[0.07] pt-4">
          {user.role === "admin" ? (
            <Link
              href="/admin"
              className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-gold-300 transition-colors hover:bg-gold/[0.08]"
            >
              <ShieldCheck className="h-[18px] w-[18px] shrink-0" strokeWidth={1.9} aria-hidden="true" />
              Administration
            </Link>
          ) : null}
          <Link
            href="/"
            className="flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-ivory/45 transition-colors hover:bg-ivory/[0.04] hover:text-ivory"
          >
            <Globe className="h-[18px] w-[18px] shrink-0 text-ivory/35" strokeWidth={1.9} aria-hidden="true" />
            Voir le site
          </Link>
        </div>
      </div>

      <div className="shrink-0 space-y-3 border-t border-ivory/[0.07] p-4">
        <div className="rounded-2xl border border-ivory/[0.08] bg-ivory/[0.03] px-4 py-3.5">
          <div className="flex items-center gap-2">
            <span className={cn("h-2 w-2 rounded-full", modeDotClass(mode))} aria-hidden="true" />
            <p className="text-xs font-semibold text-ivory">{modeLabel(mode)}</p>
          </div>
          <p className="mt-1.5 text-[11px] leading-relaxed text-ivory/40">{modeDescription(mode)}</p>
        </div>

        <div className="flex items-center gap-3 px-1 py-1">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold text-xs font-bold text-night-deep">
            {initials(user.name)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-ivory">{user.name}</p>
            <p className="truncate text-xs text-ivory/40">{user.email}</p>
          </div>
          <button
            type="button"
            onClick={onLogout}
            disabled={loggingOut}
            title="Se déconnecter"
            aria-label="Se déconnecter"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-ivory/45 transition-colors hover:bg-ivory/[0.07] hover:text-ivory focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold/60 disabled:opacity-50"
          >
            {loggingOut ? (
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            ) : (
              <LogOut className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </>
  );
}

export function DashboardShell({
  user,
  mode,
  children,
}: {
  user: UserDTO;
  mode: AppMode;
  children: ReactNode;
}) {
  const pathname = usePathname() || "/dashboard";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  // Ces pages affichent déjà leur propre bouton « Nouvelle carte » dans l’en-tête.
  const showQuickCreate = pathname !== "/dashboard" && pathname !== "/dashboard/cartes";

  // Ferme le tiroir mobile à chaque navigation.
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMobileOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [mobileOpen]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await apiRequest("/api/auth/logout", { method: "POST" });
    } catch {
      // On redirige quand même : le cookie sera nettoyé côté serveur à la prochaine occasion.
    }
    window.location.assign("/");
  }

  const sidebarProps = {
    pathname,
    mode,
    user,
    loggingOut,
    onLogout: handleLogout,
  };

  return (
    <div className="min-h-screen bg-night-deep">
      {/* Barre latérale (desktop) */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-72 flex-col border-r border-ivory/[0.07] bg-[#0d1927] lg:flex">
        <SidebarContent {...sidebarProps} />
      </aside>

      {/* Tiroir mobile */}
      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-night-deep/75 backdrop-blur-sm duration-150 animate-in fade-in-0"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col border-r border-ivory/10 bg-[#0d1927] shadow-panel duration-200 animate-in slide-in-from-left-4">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-3.5 z-10 flex h-9 w-9 items-center justify-center rounded-full text-ivory/50 transition-colors hover:bg-ivory/[0.07] hover:text-ivory"
              aria-label="Fermer le menu"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
            <SidebarContent {...sidebarProps} />
          </aside>
        </div>
      ) : null}

      {/* Contenu */}
      <div className="flex min-h-screen flex-col lg:pl-72">
        <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-ivory/[0.07] bg-night-deep/70 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-ivory/10 bg-ivory/[0.03] text-ivory/70 transition-colors hover:bg-ivory/[0.07] hover:text-ivory lg:hidden"
            aria-label="Ouvrir le menu"
          >
            <Menu className="h-[18px] w-[18px]" aria-hidden="true" />
          </button>
          <div className="flex items-center lg:hidden">
            <PaystoneLogo markClassName="h-7" wordmarkClassName="text-[17px]" />
          </div>
          <h1 className="hidden text-[15px] font-medium text-ivory lg:block">{pageTitle(pathname)}</h1>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <NotificationBell />
            <span
              className="hidden items-center gap-1.5 rounded-full border border-ivory/10 bg-ivory/[0.04] px-3 py-1.5 text-xs text-ivory/60 sm:inline-flex"
              title={modeDescription(mode)}
            >
              <span className={cn("h-1.5 w-1.5 rounded-full", modeDotClass(mode))} aria-hidden="true" />
              {modeShortLabel(mode)}
            </span>
            {showQuickCreate ? (
              <Link
                href="/dashboard/cartes?nouvelle=1"
                className={buttonVariants({ variant: "primary", size: "sm", className: "h-9 px-3.5" })}
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span className="hidden sm:inline">Nouvelle carte</span>
                <span className="sm:hidden">Carte</span>
              </Link>
            ) : null}
          </div>
        </header>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  );
}

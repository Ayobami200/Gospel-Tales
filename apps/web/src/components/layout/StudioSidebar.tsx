"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Menu,
  X,
  Film,
  HardDrive,
} from "lucide-react";
import {
  GospelTalesLogoMark,
  SlateReelIcon,
  CharacterCastIcon,
  EnvironmentSetIcon,
} from "@/components/ui/StudioIcons";
import { createClient } from "@/lib/supabase/client";
import {
  clearBrowserSessionExpiry,
  clearTabSessionActive,
} from "@/lib/session";
import type { User } from "@/types/auth";

interface StudioSidebarProps {
  user: User | null;
}

export function StudioSidebar({ user }: StudioSidebarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleSignOut = async () => {
    clearBrowserSessionExpiry();
    clearTabSessionActive();
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/login");
  };

  const navItems = [
    {
      label: "Productions",
      href: "/dashboard",
      icon: SlateReelIcon,
      active: pathname === "/dashboard" || pathname.startsWith("/productions"),
    },
    {
      label: "Digital Actors",
      href: "/characters",
      icon: CharacterCastIcon,
      active: pathname === "/characters",
    },
    {
      label: "Locations Bible",
      href: "/environments",
      icon: EnvironmentSetIcon,
      active: pathname === "/environments",
    },
    {
      label: "Storage & Render",
      href: "/storage",
      icon: HardDrive,
      active: pathname === "/storage",
    },
  ];

  const sidebarContent = (isMobile = false) => {
    const isCollapsed = collapsed && !isMobile;

    return (
      <div className="flex flex-col justify-between h-full">
        <div>
          {/* Brand Header */}
          <div
            className={`h-16 flex items-center border-b border-[var(--s-border)] ${
              isCollapsed ? "justify-center px-2" : "justify-between px-4"
            }`}
          >
            <Link
              href="/dashboard"
              onClick={() => setMobileOpen(false)}
              className="flex items-center gap-3 overflow-hidden group"
            >
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shadow-lg flex-shrink-0 ring-1 ring-white/15 group-hover:scale-105 group-hover:rotate-3 transition-transform duration-300"
                style={{
                  background:
                    "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
                  color: "var(--s-accent-fg)",
                }}
              >
                <GospelTalesLogoMark className="w-5 h-5" />
              </div>
              {!isCollapsed && (
                <div className="flex flex-col truncate">
                  <span className="font-semibold text-sm tracking-tight text-[var(--s-text)] leading-tight">
                    GospelTales
                  </span>
                  <span
                    className="text-[10px] uppercase font-semibold tracking-widest"
                    style={{ color: "var(--s-accent)" }}
                  >
                    Studio Suite
                  </span>
                </div>
              )}
            </Link>

            {isMobile && (
              <button
                onClick={() => setMobileOpen(false)}
                className="p-1.5 rounded-lg text-[var(--s-muted)] hover:text-[var(--s-text)] hover:bg-[var(--s-surface-2)]"
                aria-label="Close navigation"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Navigation Links */}
          <div className="p-3 space-y-5">
            <div>
              {!isCollapsed && (
                <div className="px-3 pb-2 text-[10px] font-semibold uppercase tracking-widest text-[var(--s-muted)]">
                  Workspace
                </div>
              )}
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={isCollapsed ? item.label : undefined}
                      className={`group flex items-center gap-3 py-2.5 rounded-xl text-[13px] font-medium transition-all duration-200 ${
                        item.active
                          ? "bg-[var(--s-accent-soft)] text-[var(--s-text)] ring-1 ring-[var(--s-accent-border)] shadow-sm"
                          : "text-[var(--s-muted)] hover:text-[var(--s-text)] hover:bg-[var(--s-surface-2)]"
                      } ${isCollapsed ? "justify-center px-0" : "px-3"}`}
                    >
                      <Icon
                        className={`w-[18px] h-[18px] flex-shrink-0 transition-transform duration-200 group-hover:scale-110 ${
                          item.active
                            ? "text-[var(--s-accent)]"
                            : "text-[var(--s-muted)]"
                        }`}
                      />
                      {!isCollapsed && (
                        <span className="truncate">{item.label}</span>
                      )}
                    </Link>
                  );
                })}
              </nav>
            </div>

            {!isCollapsed && (
              <div className="px-1 pt-4 border-t border-[var(--s-border)]">
                <div className="rounded-xl bg-[var(--s-surface-2)] border border-[var(--s-border)] p-3">
                  <div className="flex items-center gap-2 text-[11px] font-semibold text-[var(--s-text)]">
                    <Film
                      className="w-3.5 h-3.5 flex-shrink-0"
                      style={{ color: "var(--s-accent)" }}
                    />
                    <span className="truncate">Studio Pipeline</span>
                  </div>
                  <p className="text-[11px] text-[var(--s-muted)] mt-1 leading-relaxed">
                    Script breakdown &amp; character bible active.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Footer Profile & Logout */}
        <div className="p-3 border-t border-[var(--s-border)] bg-[var(--s-surface)]">
          {!isCollapsed ? (
            <div className="flex items-center justify-between gap-2 px-1">
              <div className="flex items-center gap-2.5 overflow-hidden">
                <div
                  className="w-8 h-8 rounded-lg border flex items-center justify-center text-xs font-semibold flex-shrink-0"
                  style={{
                    backgroundColor: "var(--s-accent-soft)",
                    borderColor: "var(--s-accent-border)",
                    color: "var(--s-accent)",
                  }}
                >
                  {user?.full_name?.charAt(0)?.toUpperCase() || "S"}
                </div>
                <div className="truncate">
                  <div className="text-xs font-medium text-[var(--s-text)] truncate max-w-[125px]">
                    {user?.full_name || "Studio Member"}
                  </div>
                  <div className="text-[10px] text-[var(--s-muted)] truncate">
                    {user?.role?.name || "Member"}
                  </div>
                </div>
              </div>

              <button
                onClick={handleSignOut}
                title="Sign Out"
                aria-label="Sign Out"
                className="p-1.5 text-[var(--s-muted)] hover:text-rose-400 rounded-lg hover:bg-rose-500/10 transition-colors flex-shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={handleSignOut}
              title="Sign Out"
              aria-label="Sign Out"
              className="w-full flex justify-center p-2 text-[var(--s-muted)] hover:text-rose-400 rounded-lg hover:bg-rose-500/10 transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <>
      {/* Mobile Drawer Toggle */}
      <button
        onClick={() => setMobileOpen(true)}
        className="md:hidden fixed bottom-4 left-4 z-40 p-3 rounded-full shadow-xl ring-1 ring-white/20"
        style={{
          background:
            "linear-gradient(135deg, var(--s-accent), var(--s-accent-2))",
          color: "var(--s-accent-fg)",
        }}
        aria-label="Open menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="md:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative w-64 h-full bg-[var(--s-surface)] border-r border-[var(--s-border)] z-10">
            {sidebarContent(true)}
          </aside>
        </div>
      )}

      {/* Desktop Sidebar */}
      <aside
        className={`hidden md:flex flex-col h-screen bg-[var(--s-surface)] border-r border-[var(--s-border)] transition-[width] duration-300 ease-in-out relative select-none z-40 flex-shrink-0 ${
          collapsed ? "w-[72px]" : "w-64"
        }`}
      >
        {/* Floating Edge Collapse/Expand Toggle */}
        <button
          onClick={() => setCollapsed((prev) => !prev)}
          className="absolute -right-3 top-5 z-50 w-6 h-6 rounded-full bg-[var(--s-surface)] border border-[var(--s-border)] hover:border-[var(--s-accent-border)] text-[var(--s-muted)] hover:text-[var(--s-text)] shadow-md flex items-center justify-center transition-all duration-200 hover:scale-110"
          title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          {collapsed ? (
            <ChevronRight className="w-3.5 h-3.5" />
          ) : (
            <ChevronLeft className="w-3.5 h-3.5" />
          )}
        </button>

        {sidebarContent(false)}
      </aside>
    </>
  );
}

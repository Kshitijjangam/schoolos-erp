'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  BarChart3,
  Bell,
  Building2,
  ClipboardCheck,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  ReceiptIndianRupee,
  ShieldCheck,
  Sparkles,
  Users,
  X,
  Globe,
  BookOpen,
} from 'lucide-react';
import { useApp } from '@/lib/auth-context';
import { apiFetch } from '@/lib/api';
import { Badge, cn } from './ui';

interface NavItem {
  href: string;
  labelKey: string;
  icon: React.ReactNode;
  roles?: string[];
  perm?: string;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const { user, loading, logout, lang, setLang, t, hasPermission, hasRole } = useApp();
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return;
    apiFetch<{ unreadCount: number }>('/comms/notifications')
      .then((res) => setUnreadCount(res.unreadCount || 0))
      .catch(() => {});
  }, [user, pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#1E3A5F] border-t-transparent" />
          <p className="mt-3 text-sm text-slate-500">{t('common.loading')}</p>
        </div>
      </div>
    );
  }
  if (!user) return null;

  const navItems: NavItem[] = [
    { href: '/dashboard', labelKey: 'nav.dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    {
      href: '/parent',
      labelKey: 'nav.parent',
      icon: <Users className="h-4 w-4" />,
      roles: ['PARENT', 'SUPER_ADMIN', 'PRINCIPAL', 'ADMIN'],
    },
    {
      href: '/student',
      labelKey: 'nav.student',
      icon: <GraduationCap className="h-4 w-4" />,
      roles: ['STUDENT', 'SUPER_ADMIN', 'PRINCIPAL', 'ADMIN', 'TEACHER'],
    },
    {
      href: '/teacher',
      labelKey: 'nav.teacher',
      icon: <ClipboardCheck className="h-4 w-4" />,
      roles: ['TEACHER', 'PRINCIPAL', 'ADMIN', 'SUPER_ADMIN'],
    },
    {
      href: '/admin',
      labelKey: 'nav.admin',
      icon: <ShieldCheck className="h-4 w-4" />,
      roles: ['ADMIN', 'PRINCIPAL', 'SUPER_ADMIN', 'MANAGEMENT'],
    },
    {
      href: '/accounts',
      labelKey: 'nav.accounts',
      icon: <ReceiptIndianRupee className="h-4 w-4" />,
      roles: ['ACCOUNTS', 'ADMIN', 'PRINCIPAL', 'MANAGEMENT', 'SUPER_ADMIN'],
    },
    {
      href: '/management',
      labelKey: 'nav.management',
      icon: <BarChart3 className="h-4 w-4" />,
      perm: 'reports.read',
    },
    {
      href: '/super-admin',
      labelKey: 'nav.superAdmin',
      icon: <Building2 className="h-4 w-4" />,
      roles: ['SUPER_ADMIN'],
    },
    { href: '/messages', labelKey: 'nav.messages', icon: <MessageSquare className="h-4 w-4" /> },
    { href: '/notifications', labelKey: 'nav.notifications', icon: <Bell className="h-4 w-4" /> },
    {
      href: '/ai-assistant',
      labelKey: 'nav.aiStudio',
      icon: <Sparkles className="h-4 w-4" />,
      perm: 'ai.draft',
    },
  ];

  const visibleNav = navItems.filter((item) => {
    if (item.roles && !hasRole(...item.roles)) return false;
    if (item.perm && !hasPermission(item.perm)) return false;
    return true;
  });

  const handleLogout = async () => {
    await logout();
    router.replace('/login');
  };

  const SidebarContent = (
    <div className="flex h-full flex-col bg-white">
      <div className="flex h-16 items-center gap-3 border-b border-slate-100 px-5">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#1E3A5F] text-white">
          <BookOpen className="h-4.5 w-4.5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-slate-900">{t('appName')}</p>
          <p className="truncate text-[11px] text-slate-500">{user.institutionShortName}</p>
        </div>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-2.5">
        {visibleNav.map((item) => {
          const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                'flex items-center justify-between rounded-lg px-3 py-1.5 text-[13px] font-medium transition-colors',
                active
                  ? 'bg-[#1E3A5F]/10 text-[#1E3A5F]'
                  : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
              )}
            >
              <span className="flex items-center gap-2.5">
                {item.icon}
                <span>{t(item.labelKey)}</span>
              </span>
              {item.href === '/notifications' && unreadCount > 0 && (
                <span className="rounded-full bg-[#0F766E] px-1.5 py-0.5 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-100 p-3">
        <div className="mb-2 rounded-lg bg-slate-50 p-2.5">
          <p className="truncate text-xs font-semibold text-slate-900">{user.fullName}</p>
          <p className="truncate text-[11px] text-slate-500">{user.email}</p>
          <div className="mt-1">
            <Badge tone="teal">{user.primaryRole.replace(/_/g, ' ')}</Badge>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-700"
        >
          <LogOut className="h-4 w-4" />
          {t('nav.logout')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F8FAFC]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-200/80 lg:block">{SidebarContent}</aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-slate-900/40" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-slate-200 bg-white shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-md p-1 text-slate-500 hover:bg-slate-100"
              aria-label="Close navigation"
            >
              <X className="h-5 w-5" />
            </button>
            {SidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur lg:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-slate-900">{user.institutionName}</p>
              <p className="hidden text-[11px] text-slate-500 sm:block">{t('institutionTag')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/"
              className="hidden rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 sm:inline-flex"
            >
              All 3 Portals
            </Link>
            {/* Bilingual Toggle */}
            <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <Globe className="ml-1.5 mr-1 h-3.5 w-3.5 text-slate-400" />
              <button
                onClick={() => setLang('en')}
                className={cn(
                  'rounded-md px-2 py-1 font-medium transition-colors',
                  lang === 'en' ? 'bg-white text-[#1E3A5F] shadow-sm' : 'text-slate-500 hover:text-slate-800',
                )}
              >
                EN
              </button>
              <button
                onClick={() => setLang('mr')}
                className={cn(
                  'rounded-md px-2 py-1 font-medium transition-colors',
                  lang === 'mr' ? 'bg-white text-[#1E3A5F] shadow-sm' : 'text-slate-500 hover:text-slate-800',
                )}
              >
                मराठी
              </button>
            </div>

            <Link
              href="/notifications"
              className="relative rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
              aria-label="Notifications"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#0F766E] px-1 text-[10px] font-semibold text-white">
                  {unreadCount}
                </span>
              )}
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}

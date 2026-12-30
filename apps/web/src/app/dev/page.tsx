'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Activity,
  ArrowRightLeft,
  Building2,
  Database,
  ExternalLink,
  KeyRound,
  LogOut,
  Plus,
  RefreshCw,
  Server,
  ShieldAlert,
  Terminal,
  Trash2,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal } from '@/components/ui';

type DevTab = 'telemetry' | 'tenants' | 'rbac' | 'sessions' | 'audit' | 'events' | 'api';

export default function DeveloperConsolePage() {
  const { user, loading, logout, hasRole } = useApp();
  const router = useRouter();
  const [tab, setTab] = useState<DevTab>('telemetry');
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [tenantOpen, setTenantOpen] = useState(false);
  const [tenantForm, setTenantForm] = useState({
    code: '',
    name: '',
    shortName: '',
    city: 'Satara',
    state: 'Maharashtra',
    board: 'Maharashtra State Board (SSC / HSC)',
  });
  const [toast, setToast] = useState('');

  useEffect(() => {
    if (!loading && !user) {
      router.replace('/login?portal=dev');
    }
  }, [loading, user, router]);

  const loadConsole = useCallback(async () => {
    setRefreshing(true);
    setError('');
    try {
      const res = await apiFetch('/analytics/dev-console');
      setData(res);
    } catch (err: any) {
      setError(err.message || 'Super Admin privileges required for Developer Console');
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (user && hasRole('SUPER_ADMIN')) {
      loadConsole();
    } else if (user && !hasRole('SUPER_ADMIN')) {
      setError('This console requires SUPER_ADMIN role (sign in as superadmin@schoolos.demo).');
    }
  }, [user, hasRole, loadConsole]);

  const handleCreateTenant = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/institution/tenants', { method: 'POST', body: JSON.stringify(tenantForm) });
    setTenantOpen(false);
    setTenantForm({ code: '', name: '', shortName: '', city: 'Satara', state: 'Maharashtra', board: 'Maharashtra State Board (SSC / HSC)' });
    setToast('New SaaS institution tenant provisioned.');
    loadConsole();
  };

  const handleRevokeSession = async (sessionId: string) => {
    await apiFetch(`/analytics/dev-console/sessions/${sessionId}`, { method: 'DELETE' });
    setToast(`Revoked session ${sessionId.slice(0, 10)}…`);
    loadConsole();
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-emerald-400 border-t-transparent" />
      </div>
    );
  }

  const rt = data?.runtime;
  const counts = data?.tableCounts;

  const tabs: { id: DevTab; label: string }[] = [
    { id: 'telemetry', label: 'System Telemetry' },
    { id: 'tenants', label: 'SaaS Tenants' },
    { id: 'rbac', label: 'RBAC Matrix' },
    { id: 'sessions', label: 'Active Sessions' },
    { id: 'audit', label: 'Audit Stream' },
    { id: 'events', label: 'Gateway & Alerts' },
    { id: 'api', label: 'REST / OpenAPI' },
  ];

  return (
    <div className="min-h-screen bg-[#0F172A] text-slate-100">
      {/* Distinct Dark Engineering Header (Slate/Emerald — no purple!) */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0B1120]/95 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Terminal className="h-4.5 w-4.5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-sm font-semibold tracking-tight text-white">Developer &amp; Super Admin Console</span>
                <span className="hidden rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-400 sm:inline">SIDE 3</span>
              </div>
              <p className="font-mono text-[11px] text-slate-400">
                {rt ? `${rt.status} • PG ${rt.dbLatencyMs}ms • Node ${rt.nodeVersion}` : 'Platform Control Plane'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={loadConsole}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} /> Refresh
            </button>
            <Link href="/" className="hidden items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-700 sm:inline-flex">
              <ArrowRightLeft className="h-3.5 w-3.5" /> Switch Side
            </Link>
            <button
              onClick={async () => { await logout(); router.replace('/'); }}
              className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-red-400"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
        {toast && (
          <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs font-medium text-emerald-300">
            {toast}
          </div>
        )}

        {error && (
          <div className="flex items-start justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <p className="font-semibold text-amber-100">Access Restricted by Backend RBAC</p>
                <p className="mt-0.5">{error}</p>
              </div>
            </div>
            <Link href="/login?portal=dev" className="shrink-0 rounded-lg border border-amber-400/40 bg-amber-400/10 px-3 py-1.5 font-medium text-amber-100 hover:bg-amber-400/20">
              Sign in as Super Admin
            </Link>
          </div>
        )}

        {data && (
          <>
            {/* Navigation Tabs */}
            <div className="flex gap-1.5 overflow-x-auto pb-1">
              {tabs.map((item) => (
                <button
                  key={item.id}
                  onClick={() => setTab(item.id)}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
                    tab === item.id
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-slate-800 bg-slate-900/70 text-slate-400 hover:bg-slate-800 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {tab === 'telemetry' && (
              <div className="space-y-6">
                {/* Runtime Strip */}
                <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                    <div className="flex items-center justify-between text-slate-400"><span className="text-xs">API Status</span><Activity className="h-4 w-4 text-emerald-400" /></div>
                    <p className="mt-2 font-mono text-2xl font-semibold text-emerald-400">{rt.status}</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">Uptime {rt.uptimeSeconds}s • {rt.env}</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                    <div className="flex items-center justify-between text-slate-400"><span className="text-xs">PostgreSQL Ping</span><Database className="h-4 w-4 text-sky-400" /></div>
                    <p className="mt-2 font-mono text-2xl font-semibold text-white">{rt.dbLatencyMs} ms</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">PostgreSQL 16 + Prisma</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                    <div className="flex items-center justify-between text-slate-400"><span className="text-xs">Memory (RSS / Heap)</span><Server className="h-4 w-4 text-amber-400" /></div>
                    <p className="mt-2 font-mono text-2xl font-semibold text-white">{rt.memoryRssMb} MB</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">Heap used: {rt.heapUsedMb} MB</p>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                    <div className="flex items-center justify-between text-slate-400"><span className="text-xs">Active Sessions</span><KeyRound className="h-4 w-4 text-teal-400" /></div>
                    <p className="mt-2 font-mono text-2xl font-semibold text-white">{counts.activeSessions}</p>
                    <p className="mt-1 font-mono text-[11px] text-slate-400">Pay: {rt.paymentMode}</p>
                  </div>
                </div>

                {/* Live Table Row Counts */}
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-semibold text-white">Live PostgreSQL Table Row Counts</h2>
                    <span className="font-mono text-[11px] text-slate-400">
                      Storage: {rt.storageDriver} • Notifications: {rt.notificationsMode}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    {Object.entries(counts).map(([key, val]) => (
                      <div key={key} className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
                        <p className="font-mono text-[11px] text-slate-400">{key}</p>
                        <p className="mt-1 font-mono text-lg font-semibold text-emerald-300">{String(val)}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'tenants' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-white">Multi-Tenant SaaS Institutions ({data.tenants.length})</h2>
                  <Button size="sm" variant="teal" onClick={() => setTenantOpen(true)}>
                    <Plus className="h-3.5 w-3.5" /> Onboard Tenant
                  </Button>
                </div>
                <div className="grid gap-4 md:grid-cols-2">
                  {data.tenants.map((tn: any) => (
                    <div key={tn.id} className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5">
                          <Building2 className="h-4.5 w-4.5 text-emerald-400" />
                          <div>
                            <p className="text-sm font-semibold text-white">{tn.name}</p>
                            <p className="font-mono text-[11px] text-slate-400">{tn.code} • {tn.city}, {tn.state}</p>
                          </div>
                        </div>
                        <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                          {tn.isActive ? 'ACTIVE' : 'PAUSED'}
                        </span>
                      </div>
                      <div className="mt-4 flex flex-wrap gap-2 font-mono text-[11px] text-slate-300">
                        <span className="rounded bg-slate-800 px-2 py-1">{tn._count.students} students</span>
                        <span className="rounded bg-slate-800 px-2 py-1">{tn._count.teachers} teachers</span>
                        <span className="rounded bg-slate-800 px-2 py-1">{tn._count.users} users</span>
                        <span className="rounded bg-slate-800 px-2 py-1">{tn._count.auditLogs} audit events</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'rbac' && (
              <div className="space-y-4">
                <h2 className="text-sm font-semibold text-white">Role-Based Access Control Matrix (8 System Roles)</h2>
                <div className="grid gap-4 md:grid-cols-2">
                  {data.roles.map((r: any) => (
                    <div key={r.code} className="rounded-xl border border-slate-800 bg-slate-900 p-4">
                      <div className="flex items-center justify-between">
                        <p className="font-mono text-sm font-semibold text-emerald-300">{r.code}</p>
                        <span className="font-mono text-[11px] text-slate-400">{r.userCount} users • {r.permissions.length} perms</span>
                      </div>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {r.permissions.map((perm: string) => (
                          <span key={perm} className="rounded border border-slate-700 bg-slate-950 px-2 py-0.5 font-mono text-[10px] text-slate-300">
                            {perm}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {tab === 'sessions' && (
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                <h2 className="mb-3 text-sm font-semibold text-white">Active Revocable Sessions ({data.activeSessions.length})</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr><th className="py-2">User</th><th className="py-2">Session ID</th><th className="py-2">IP</th><th className="py-2">Created</th><th className="py-2 text-right">Action</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {data.activeSessions.map((s: any) => (
                        <tr key={s.id}>
                          <td className="py-2.5"><p className="font-medium text-white">{s.userName}</p><p className="font-mono text-[11px] text-slate-400">{s.userEmail}</p></td>
                          <td className="py-2.5 font-mono text-[11px] text-slate-400">{s.id.slice(0, 14)}…</td>
                          <td className="py-2.5 font-mono text-[11px] text-slate-400">{s.ipAddress || '—'}</td>
                          <td className="py-2.5 text-slate-400">{new Date(s.createdAt).toLocaleString('en-IN')}</td>
                          <td className="py-2.5 text-right">
                            <button
                              onClick={() => handleRevokeSession(s.id)}
                              className="inline-flex items-center gap-1 rounded border border-red-500/30 bg-red-500/10 px-2 py-1 text-[11px] font-medium text-red-300 hover:bg-red-500/20"
                            >
                              <Trash2 className="h-3 w-3" /> Revoke
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'audit' && (
              <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                <h2 className="mb-3 text-sm font-semibold text-white">Immutable Platform Audit Stream (Latest 40)</h2>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr><th className="py-2">Time</th><th className="py-2">Tenant</th><th className="py-2">Actor</th><th className="py-2">Action</th><th className="py-2">Entity</th></tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/80">
                      {data.recentAuditLogs.map((l: any) => (
                        <tr key={l.id}>
                          <td className="py-2 font-mono text-[11px] text-slate-400">{new Date(l.createdAt).toLocaleTimeString('en-IN')}</td>
                          <td className="py-2 font-mono text-[11px] text-slate-300">{l.institution?.code}</td>
                          <td className="py-2 text-slate-300">{l.actor?.email || 'system'}</td>
                          <td className="py-2"><span className="rounded bg-sky-500/10 px-2 py-0.5 font-mono text-[10px] text-sky-300">{l.action}</span></td>
                          <td className="py-2 font-mono text-[11px] text-slate-400">{l.entityType}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {tab === 'events' && (
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                  <h2 className="mb-3 text-sm font-semibold text-white">Payment Gateway Events ({rt.paymentMode})</h2>
                  <div className="space-y-2 text-xs">
                    {data.recentPayments.map((tx: any) => (
                      <div key={tx.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                        <div>
                          <p className="font-mono font-semibold text-slate-200">{tx.eventType}</p>
                          <p className="text-[11px] text-slate-400">{tx.payment?.student?.fullName} • {new Date(tx.createdAt).toLocaleString('en-IN')}</p>
                        </div>
                        <span className={`font-mono text-[10px] ${tx.signatureOk ? 'text-emerald-400' : 'text-amber-400'}`}>
                          {tx.signatureOk ? 'HMAC OK' : 'INIT'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900 p-5">
                  <h2 className="mb-3 text-sm font-semibold text-white">Notification Dispatch Log ({rt.notificationsMode})</h2>
                  <div className="space-y-2 text-xs">
                    {data.recentNotifications.map((n: any) => (
                      <div key={n.id} className="rounded-lg border border-slate-800 bg-slate-950/60 p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-emerald-300">{n.eventKey}</span>
                          <span className="font-mono text-[10px] text-slate-400">{n.channel} • {n.status}</span>
                        </div>
                        <p className="mt-1 text-slate-200">{n.title}</p>
                        <p className="font-mono text-[10px] text-slate-500">→ {n.user?.email}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {tab === 'api' && (
              <div className="space-y-4 rounded-xl border border-slate-800 bg-slate-900 p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-sm font-semibold text-white">REST API &amp; OpenAPI Specification</h2>
                    <p className="text-xs text-slate-400">All endpoints enforce JWT session check, tenant scope, and RBAC permission guards.</p>
                  </div>
                  <a
                    href="/api/docs"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                  >
                    Open Swagger UI <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
                <div className="space-y-2 font-mono text-xs">
                  {data.endpoints.map((ep: any) => (
                    <div key={`${ep.method}-${ep.path}`} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2.5">
                      <div className="flex items-center gap-3">
                        <span className={`w-14 rounded px-1.5 py-0.5 text-center text-[10px] font-bold ${ep.method === 'GET' ? 'bg-sky-500/15 text-sky-300' : 'bg-emerald-500/15 text-emerald-300'}`}>
                          {ep.method}
                        </span>
                        <span className="text-slate-100">{ep.path}</span>
                      </div>
                      <div className="flex items-center gap-3 text-[11px]">
                        <span className="text-slate-400">{ep.desc}</span>
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-amber-300">{ep.auth}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-4 text-[11px] text-slate-500">
          <span className="font-mono">SchoolOS Platform Control Plane</span>
          <div className="flex items-center gap-4">
            <Link href="/family" className="hover:text-teal-400">Family &amp; Student Portal</Link>
            <Link href="/staff" className="hover:text-sky-400">Faculty &amp; Admin Desk</Link>
          </div>
        </div>

        <Modal open={tenantOpen} title="Onboard New SaaS Institution Tenant" onClose={() => setTenantOpen(false)}>
          <form onSubmit={handleCreateTenant} className="space-y-3 text-slate-900">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Tenant Code</Label><Input required value={tenantForm.code} onChange={(e) => setTenantForm({ ...tenantForm, code: e.target.value })} placeholder="e.g. NPS-PUNE" /></div>
              <div><Label>Short Name</Label><Input required value={tenantForm.shortName} onChange={(e) => setTenantForm({ ...tenantForm, shortName: e.target.value })} /></div>
            </div>
            <div><Label>Institution Name</Label><Input required value={tenantForm.name} onChange={(e) => setTenantForm({ ...tenantForm, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>City</Label><Input value={tenantForm.city} onChange={(e) => setTenantForm({ ...tenantForm, city: e.target.value })} /></div>
              <div><Label>Board</Label><Input value={tenantForm.board} onChange={(e) => setTenantForm({ ...tenantForm, board: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setTenantOpen(false)}>Cancel</Button>
              <Button type="submit" variant="teal">Provision Tenant</Button>
            </div>
          </form>
        </Modal>
      </main>
    </div>
  );
}

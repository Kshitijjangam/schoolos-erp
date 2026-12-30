'use client';

import React, { useEffect, useState } from 'react';
import { Building2, Plus } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, Input, Label, Modal } from '@/components/ui';
import { apiFetch } from '@/lib/api';

export default function SuperAdminPage() {
  const [tenants, setTenants] = useState<any[]>([]);
  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({ code: '', name: '', shortName: '', city: 'Satara', state: 'Maharashtra', board: 'Maharashtra State Board (SSC / HSC)' });
  const [toast, setToast] = useState('');

  const load = () => apiFetch('/institution/tenants').then(setTenants).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/institution/tenants', { method: 'POST', body: JSON.stringify(form) });
    setOpen(false);
    setForm({ code: '', name: '', shortName: '', city: 'Satara', state: 'Maharashtra', board: 'Maharashtra State Board (SSC / HSC)' });
    setToast('New SaaS institution tenant onboarded.');
    load();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {toast && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">{toast}</div>}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Super Admin — SaaS Multi-Tenant Console</h1>
            <p className="text-sm text-slate-500">Onboard and manage isolated school &amp; junior college tenants</p>
          </div>
          <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Onboard Institution</Button>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {tenants.map((t) => (
            <Card key={t.id}>
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2"><Building2 className="h-4 w-4 text-[#1E3A5F]" /> {t.name}</CardTitle>
                  <Badge tone={t.isActive ? 'green' : 'red'}>{t.code}</Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-slate-600">
                <p>{t.city}, {t.state} • {t.board}</p>
                <div className="flex flex-wrap gap-3 pt-1">
                  <Badge tone="blue">{t._count.students} Students</Badge>
                  <Badge tone="teal">{t._count.teachers} Teachers</Badge>
                  <Badge tone="slate">{t._count.classes} Classes</Badge>
                  <Badge tone="slate">{t._count.users} Users</Badge>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Modal open={open} title="Onboard New Institution Tenant" onClose={() => setOpen(false)}>
          <form onSubmit={handleCreate} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div><Label>Tenant Code</Label><Input required value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} placeholder="e.g. KRP-PUNE" /></div>
              <div><Label>Short Name</Label><Input required value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} /></div>
            </div>
            <div><Label>Institution Name</Label><Input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><Label>City</Label><Input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} /></div>
              <div><Label>Board</Label><Input value={form.board} onChange={(e) => setForm({ ...form, board: e.target.value })} /></div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit">Create Tenant</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}

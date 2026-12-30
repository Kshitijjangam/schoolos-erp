'use client';

import React, { useEffect, useState } from 'react';
import { Bell, CheckCheck } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState } from '@/components/ui';
import { apiFetch } from '@/lib/api';

export default function NotificationsPage() {
  const [data, setData] = useState<{ items: any[]; unreadCount: number }>({ items: [], unreadCount: 0 });

  const load = () => apiFetch('/comms/notifications').then(setData).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const markRead = async (id: string) => {
    await apiFetch(`/comms/notifications/${id}/read`, { method: 'PATCH' });
    load();
  };

  const markAll = async () => {
    await apiFetch('/comms/notifications/read-all', { method: 'POST' });
    load();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Notifications Center</h1>
            <p className="text-sm text-slate-500">Categorized Success, Warning, Info &amp; Alert delivery stream ({data.unreadCount} unread)</p>
          </div>
          {data.unreadCount > 0 && (
            <Button variant="outline" size="sm" onClick={markAll}>
              <CheckCheck className="h-4 w-4" /> Mark All Read
            </Button>
          )}
        </div>

        <Card>
          <CardHeader><CardTitle className="flex items-center gap-2"><Bell className="h-4 w-4" /> Recent Alerts</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {data.items.length === 0 ? <EmptyState title="All caught up — no notifications" /> : data.items.map((n) => (
              <div
                key={n.id}
                className={`flex flex-wrap items-start justify-between gap-3 rounded-lg border p-3.5 text-xs ${n.readAt ? 'border-slate-100 bg-white' : 'border-[#0F766E]/30 bg-teal-50/30'}`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={n.category === 'SUCCESS' ? 'green' : n.category === 'WARNING' ? 'amber' : n.category === 'ALERT' ? 'red' : 'blue'}>
                      {n.category}
                    </Badge>
                    <span className="font-semibold text-slate-900">{n.title}</span>
                  </div>
                  <p className="text-slate-600">{n.body}</p>
                  <p className="text-[11px] text-slate-400">{new Date(n.createdAt).toLocaleString('en-IN')} • {n.channel}</p>
                </div>
                {!n.readAt && (
                  <Button size="sm" variant="ghost" onClick={() => markRead(n.id)}>Mark read</Button>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

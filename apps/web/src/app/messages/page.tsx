'use client';

import React, { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Input, Label, Modal, Select, Textarea } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function MessagesPage() {
  const { user } = useApp();
  const [conversations, setConversations] = useState<any[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [reply, setReply] = useState('');
  const [contacts, setContacts] = useState<{ teachers: any[]; leadership: any[] }>({ teachers: [], leadership: [] });
  const [newOpen, setNewOpen] = useState(false);
  const [newForm, setNewForm] = useState({ recipientId: '', subject: '', initialMessage: '' });

  const load = async () => {
    const list = await apiFetch<any[]>('/comms/conversations');
    setConversations(list);
    if (!selectedId && list[0]) setSelectedId(list[0].id);
  };

  useEffect(() => {
    load().catch(() => {});
    apiFetch('/comms/contacts').then(setContacts).catch(() => {});
  }, []);

  const selected = conversations.find((c) => c.id === selectedId);

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected || !reply.trim()) return;
    await apiFetch(`/comms/conversations/${selected.id}/messages`, { method: 'POST', body: JSON.stringify({ body: reply }) });
    setReply('');
    load();
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    const conv = await apiFetch<any>('/comms/conversations', {
      method: 'POST',
      body: JSON.stringify({
        subject: newForm.subject,
        participantIds: [newForm.recipientId],
        initialMessage: newForm.initialMessage,
      }),
    });
    setNewOpen(false);
    setNewForm({ recipientId: '', subject: '', initialMessage: '' });
    await load();
    setSelectedId(conv.id);
  };

  return (
    <AppShell>
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-xl font-semibold tracking-tight text-slate-900">Parent–Teacher–Principal Messaging</h1>
            <p className="text-sm text-slate-500">Audited institutional communication threads</p>
          </div>
          <Button onClick={() => setNewOpen(true)}>New Message</Button>
        </div>

        <div className="grid gap-5 lg:grid-cols-3">
          <Card className="lg:col-span-1">
            <CardHeader><CardTitle>Conversations ({conversations.length})</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {conversations.length === 0 ? <EmptyState title="No messages yet" /> : conversations.map((c) => (
                <button
                  key={c.id}
                  onClick={() => setSelectedId(c.id)}
                  className={`w-full rounded-lg border p-3 text-left text-xs transition-colors ${selectedId === c.id ? 'border-[#1E3A5F] bg-[#1E3A5F]/5' : 'border-slate-100 hover:bg-slate-50'}`}
                >
                  <p className="font-semibold text-slate-900">{c.subject}</p>
                  <p className="mt-1 truncate text-slate-500">{c.messages?.[c.messages.length - 1]?.body || 'No messages'}</p>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle>{selected?.subject || 'Select a thread'}</CardTitle>
                {selected && <Badge tone="teal">{selected.channelType}</Badge>}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {selected ? (
                <>
                  <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
                    {selected.messages.map((m: any) => {
                      const mine = m.senderId === user?.id;
                      return (
                        <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
                          <div className={`max-w-[80%] rounded-xl px-3.5 py-2.5 text-xs ${mine ? 'bg-[#1E3A5F] text-white' : 'bg-slate-100 text-slate-800'}`}>
                            <p className="mb-1 font-semibold opacity-80">{m.sender?.fullName}</p>
                            <p className="leading-relaxed">{m.body}</p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <form onSubmit={handleSend} className="flex gap-2 border-t border-slate-100 pt-3">
                    <Input placeholder="Write your reply..." value={reply} onChange={(e) => setReply(e.target.value)} />
                    <Button type="submit"><Send className="h-4 w-4" /></Button>
                  </form>
                </>
              ) : (
                <EmptyState title="Select a conversation or start a new thread" />
              )}
            </CardContent>
          </Card>
        </div>

        <Modal open={newOpen} title="Start New Conversation" onClose={() => setNewOpen(false)}>
          <form onSubmit={handleCreate} className="space-y-3">
            <div>
              <Label>Recipient</Label>
              <Select required value={newForm.recipientId} onChange={(e) => setNewForm({ ...newForm, recipientId: e.target.value })}>
                <option value="">Select teacher or principal...</option>
                {contacts.teachers.map((tc) => <option key={tc.userId} value={tc.userId}>{tc.fullName} — {tc.department}</option>)}
                {contacts.leadership.map((ld) => <option key={ld.id} value={ld.id}>{ld.fullName} (Leadership)</option>)}
              </Select>
            </div>
            <div><Label>Subject</Label><Input required value={newForm.subject} onChange={(e) => setNewForm({ ...newForm, subject: e.target.value })} /></div>
            <div><Label>Message</Label><Textarea required value={newForm.initialMessage} onChange={(e) => setNewForm({ ...newForm, initialMessage: e.target.value })} /></div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setNewOpen(false)}>Cancel</Button>
              <Button type="submit">Send Message</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppShell>
  );
}

'use client';

import React, { useEffect, useState } from 'react';
import { ShieldAlert, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/AppShell';
import { Badge, Button, Card, CardContent, CardHeader, CardTitle, EmptyState, Label, Select, Textarea } from '@/components/ui';
import { apiFetch } from '@/lib/api';
import { useApp } from '@/lib/auth-context';

export default function AiAssistantPage() {
  const { hasPermission } = useApp();
  const [draftType, setDraftType] = useState('CIRCULAR');
  const [prompt, setPrompt] = useState('');
  const [drafts, setDrafts] = useState<any[]>([]);
  const [toast, setToast] = useState('');

  const load = () => apiFetch('/analytics/ai/drafts').then(setDrafts).catch(() => {});
  useEffect(() => {
    load();
  }, []);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await apiFetch('/analytics/ai/draft', { method: 'POST', body: JSON.stringify({ draftType, prompt }) });
    setPrompt('');
    setToast('Draft generated for human review. Nothing was auto-published.');
    load();
  };

  const handleReview = async (id: string, status: 'APPROVED' | 'REJECTED') => {
    await apiFetch(`/analytics/ai/drafts/${id}/review`, { method: 'PATCH', body: JSON.stringify({ status }) });
    setToast(`Draft marked ${status}.`);
    load();
  };

  return (
    <AppShell>
      <div className="space-y-5">
        {toast && <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800">{toast}</div>}
        <div>
          <h1 className="flex items-center gap-2 text-xl font-semibold tracking-tight text-slate-900">
            <Sparkles className="h-5 w-5 text-[#0F766E]" />
            Optional AI Draft Studio (Human-in-the-Loop)
          </h1>
          <p className="text-sm text-slate-500">Draft circulars, announcements, progress summaries, and read-only report queries</p>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            <strong>Safety Guardrail:</strong> AI outputs are strictly reviewable drafts. AI never modifies examination marks,
            fee records, disciplinary decisions, or automatically publishes student information.
          </p>
        </div>

        <Card>
          <CardHeader><CardTitle>Create Reviewable Draft</CardTitle></CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-3">
              <div className="max-w-xs">
                <Label>Draft Type</Label>
                <Select value={draftType} onChange={(e) => setDraftType(e.target.value)}>
                  <option value="CIRCULAR">Circular Draft</option>
                  <option value="ANNOUNCEMENT">Announcement Draft</option>
                  <option value="REPORT_QUERY">Read-Only Report Query</option>
                  <option value="PROGRESS_SUMMARY">Academic Progress Summary</option>
                </Select>
              </div>
              <div>
                <Label>Instruction / Topic</Label>
                <Textarea
                  required
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Annual Sports Day schedule and uniform guidelines for Std I to X..."
                />
              </div>
              <Button type="submit" variant="teal">Generate Draft</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Draft Review Queue ({drafts.length})</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {drafts.length === 0 ? <EmptyState title="No drafts created yet" /> : drafts.map((d) => (
              <div key={d.id} className="space-y-2 rounded-lg border border-slate-200 p-4 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{d.draftType} — {d.prompt}</span>
                  <Badge tone={d.status === 'APPROVED' ? 'green' : d.status === 'REJECTED' ? 'red' : 'amber'}>{d.status}</Badge>
                </div>
                <pre className="whitespace-pre-wrap rounded-lg bg-slate-50 p-3 font-sans text-xs text-slate-700">{d.outputText}</pre>
                {hasPermission('ai.review') && d.status === 'DRAFT' && (
                  <div className="flex gap-2">
                    <Button size="sm" variant="teal" onClick={() => handleReview(d.id, 'APPROVED')}>Approve Draft</Button>
                    <Button size="sm" variant="outline" onClick={() => handleReview(d.id, 'REJECTED')}>Reject</Button>
                  </div>
                )}
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </AppShell>
  );
}

import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { MessageCircle, Briefcase, Check } from 'lucide-react';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { pickUrl } from '../utils/waLink';

// The shortcut inside each lead in the leads list.
// New lead: one button (WhatsApp or WhatsApp Business, decided by the lead's category). After it opens, the question appears here.
// The Yes / No container then stays on the lead and shows the saved answer. "No" stays "No" until you change it yourself.
export default function QuickOutreach({ lead }) {
  const qc = useQueryClient(); const { notify } = useApp(); const [asking, setAsking] = useState(false); const [err, setErr] = useState('');
  const business = lead.quickChannel === 'whatsapp_business'; const state = lead.sentState; const pending = asking || lead.status === 'Outreach Opened';
  const refresh = () => ['leads', 'lead', 'followups', 'goals-today', 'lead-website'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }));
  const start = useMutation({
    mutationFn: async (force) => {
      const w = window.open('', '_blank'); // opened right away so phone browsers allow the new tab
      try {
        const r = await api('/outreach/quick-start', { method: 'POST', body: { leadId: lead.id, force } });
        const url = pickUrl(r.links, r.channel === 'whatsapp_business'); if (w) { w.opener = null; w.location.href = url; } else window.location.href = url; return r;
      } catch (e) { w?.close(); throw e; }
    },
    onSuccess: (r) => { setErr(''); setAsking(true); refresh(); if (r.missing?.some((m) => m !== 'contact_name')) notify('Some details were missing for this message. Check it in WhatsApp before sending.'); },
    onError: (e) => { if (e.body?.code === 'ALREADY_CONTACTED' && window.confirm(e.message + ' Open WhatsApp anyway?')) start.mutate(true); else setErr(e.message); },
  });
  const answer = useMutation({
    mutationFn: (sent) => api('/outreach/confirm-sent', { method: 'POST', body: { leadId: lead.id, sent, channel: lead.quickChannel || 'whatsapp' } }),
    onSuccess: (_r, sent) => { setAsking(false); setErr(''); refresh(); notify(sent ? 'Marked as sent' : 'Marked as not sent'); },
    onError: (e) => setErr(e.message),
  });
  const sendBtn = (label) => <button className="btn btn-primary !min-h-[34px] !px-3 text-xs" disabled={start.isPending} onClick={() => start.mutate(false)} title="Uses the initial message template for this lead's category">{business ? <Briefcase size={14} /> : <MessageCircle size={14} />}{label}</button>;
  const idle = lead.status === 'New' && !pending && !state;
  if (!idle && !pending && !state) return null;
  const yesOn = state === 'sent' && !pending; const noOn = state === 'not_sent' && !pending;
  return (
    <div className="space-y-1.5 min-w-[150px]">
      {idle && sendBtn(business ? 'Send on WhatsApp Business' : 'Send on WhatsApp')}
      {(pending || state) && <>
        {pending && <div className="text-xs font-medium">Did you send it?</div>}
        <div role="group" aria-label="Did you send the message?" className="inline-flex rounded-lg border border-line overflow-hidden text-xs">
          <button className={`px-2.5 py-1.5 inline-flex items-center gap-1 ${yesOn ? 'bg-ok text-white font-semibold' : 'bg-white hover:bg-canvas'}`} aria-pressed={yesOn} disabled={answer.isPending || yesOn} onClick={() => answer.mutate(true)}>{yesOn && <Check size={12} />}Yes, sent</button>
          <button className={`px-2.5 py-1.5 border-l border-line inline-flex items-center gap-1 ${noOn ? 'bg-slate-200 font-semibold' : 'bg-white hover:bg-canvas'}`} aria-pressed={noOn} disabled={answer.isPending || noOn} onClick={() => answer.mutate(false)}>{noOn && <Check size={12} />}No, not sent</button>
        </div>
        {noOn && lead.status === 'New' && <div>{sendBtn('Send again')}</div>}
      </>}
      {err && <p role="alert" className="text-xs text-danger max-w-[240px]">{err}</p>}
    </div>);
}

import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save } from 'lucide-react';
import { PageHeader } from '../../components/Layout';
import { Skeleton, ErrorBox, Field } from '../../components/ui';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { Spin, Notice, BRAND, PLATFORM, WEEKDAYS } from './socialUi';

const ORDER = [1, 2, 3, 4, 5, 6, 0]; const label = (b) => (b ? BRAND[b].name : 'Rest or review');
export default function SocialSettings() {
    const { notify } = useApp(); const qc = useQueryClient();
    const s = useQuery({ queryKey: ['social', 'settings'], queryFn: () => api('/social/settings') }); const d = useQuery({ queryKey: ['social', 'dashboard'], queryFn: () => api('/social/dashboard') });
    const [f, setF] = useState(null);
    useEffect(() => { if (s.data) setF({ days: Object.fromEntries(ORDER.map((n) => [n, s.data.schedule.find((e) => e.day === n)?.brand || 'follow'])), postsPerDay: s.data.postsPerDay, weekPostsPerDay: s.data.weekPostsPerDay, outreachLookbackDays: s.data.outreachLookbackDays, platforms: s.data.platforms }); }, [s.data]);
    const save = useMutation({ mutationFn: () => api('/social/settings', { method: 'PUT', body: { schedule: ORDER.filter((n) => f.days[n] !== 'follow').map((n) => ({ day: n, brand: f.days[n] })), postsPerDay: +f.postsPerDay, weekPostsPerDay: +f.weekPostsPerDay, outreachLookbackDays: +f.outreachLookbackDays, platforms: f.platforms } }), onSuccess: (r) => { qc.setQueryData(['social', 'settings'], r); qc.invalidateQueries({ queryKey: ['social'] }); notify('Settings saved'); }, onError: (e) => notify(e.message) });
    if (s.isLoading || !f) return <Skeleton rows={5}/>; if (s.error) return <ErrorBox error={s.error} retry={s.refetch}/>;
    const outreachFocus = (n) => d.data?.week.days.find((x) => new Date(x.date + 'T12:00:00Z').getUTCDay() === n)?.outreachFocus; const caps = d.data?.capabilities;
    return <>
    <PageHeader title="Social media settings" desc="Control which brand each day promotes and how much the AI plans." action={<button className="btn btn-primary" disabled={save.isPending} onClick={() => save.mutate()}>{save.isPending ? <Spin/> : <Save size={16}/>}Save settings</button>}/>
    <section className="card p-4 mb-5"><h2 className="font-semibold">Weekly content schedule</h2><p className="text-sm text-muted mb-3">By default each day follows your LeadPilot outreach schedule. Choose a different brand for any day without changing your outreach goals.</p>
      <div className="space-y-2">{ORDER.map((n) => <div key={n} className="grid grid-cols-[100px_1fr] sm:grid-cols-[140px_1fr] items-center gap-3"><div className="text-sm font-medium">{WEEKDAYS[n]}</div>
        <select className="input" aria-label={`${WEEKDAYS[n]} focus`} value={f.days[n]} onChange={(e) => setF({ ...f, days: { ...f.days, [n]: e.target.value } })}><option value="follow">Follow outreach schedule{d.data ? ` (${label(outreachFocus(n))})` : ''}</option>{Object.entries(BRAND).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}<option value="general">General business content (choose brand when generating)</option><option value="rest">Rest or review</option></select></div>)}</div></section>
    <section className="card p-4 mb-5"><h2 className="font-semibold mb-3">Planning</h2><div className="grid sm:grid-cols-3 gap-3">
      <Field label="Posts to recommend each day"><input type="number" min={1} max={5} className="input" value={f.postsPerDay} onChange={(e) => setF({ ...f, postsPerDay: e.target.value })}/></Field>
      <Field label="Posts per day in a weekly plan"><input type="number" min={1} max={3} className="input" value={f.weekPostsPerDay} onChange={(e) => setF({ ...f, weekPostsPerDay: e.target.value })}/></Field>
      <Field label="Outreach look-back (days)"><input type="number" min={1} max={30} className="input" value={f.outreachLookbackDays} onChange={(e) => setF({ ...f, outreachLookbackDays: e.target.value })}/></Field></div>
      <div className="mt-4"><div className="label">Platforms the AI may use</div><div className="flex flex-wrap gap-2">{s.data.allPlatforms.map((p) => <button key={p} aria-pressed={f.platforms.includes(p)} onClick={() => setF({ ...f, platforms: f.platforms.includes(p) ? f.platforms.filter((x) => x !== p) : [...f.platforms, p] })} className={`rounded-full border px-3 py-1.5 text-sm min-h-[36px] ${f.platforms.includes(p) ? 'bg-primary text-white border-primary' : 'bg-white border-line'}`}>{PLATFORM[p].label}</button>)}</div></div></section>
    {caps && <section className="card p-4"><h2 className="font-semibold mb-2">Connections</h2><ul className="text-sm space-y-2">
      <li><span className="font-medium">Text AI (Gemini):</span> {caps.text.available ? `ready, model ${caps.text.model}` : <span className="text-danger">not set up. {caps.text.reason}</span>}</li>
      <li><span className="font-medium">Image generation:</span> {caps.image.available ? `ready, model ${caps.image.model}. Availability depends on your Gemini plan.` : <span className="text-danger">unavailable. {caps.image.reason}</span>}</li>
      <li><span className="font-medium">Video generation:</span> not connected. {caps.video.reason}</li>
      <li><span className="font-medium">Publishing:</span> manual (copy, download, open the platform, mark as published). Social account connections are not part of this version.</li></ul>
      <div className="mt-3"><Notice tone="info">Server settings: <code>GEMINI_API_KEY</code>, <code>SOCIAL_IMAGE_MODEL</code>, <code>SOCIAL_IMAGE_ENABLED</code>, <code>SOCIAL_UPLOAD_MAX_MB</code>. Keys never leave the server.</Notice></div></section>}
  </>;
}

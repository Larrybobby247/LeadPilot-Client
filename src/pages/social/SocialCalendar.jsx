import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronLeft, ChevronRight, Sparkles, CalendarRange } from 'lucide-react';
import { PageHeader } from '../../components/Layout';
import { Skeleton, ErrorBox, Modal, Field } from '../../components/ui';
import { api, qs } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { PostStatus, BrandChip, FormatBadge, PlatformChips, Spin, STATUS, STATUS_KEYS, BRAND, FORMAT, addDaysKey, mondayOf, prettyDay, todayKey, hasPending } from './socialUi';

const BORDER = { recommended: '#3986D9', draft: '#7B8498', approved: '#159B69', scheduled: '#6366F1', published: '#159B69', archived: '#D94B58' };
const monthStart = (k) => k.slice(0, 7) + '-01';
const monthLabel = (k) => new Date(k + 'T12:00:00Z').toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shiftMonth = (k, n) => { const [y, m] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1 + n, 1)).toISOString().slice(0, 10); };

export default function SocialCalendar() {
    const { notify } = useApp(); const qc = useQueryClient(); const today = todayKey();
    const [view, setView] = useState('week'); const [anchor, setAnchor] = useState(today); const [brand, setBrand] = useState(''); const [status, setStatus] = useState(''); const [sel, setSel] = useState(today); const [quick, setQuick] = useState(null);
    const range = useMemo(() => { if (view === 'week') { const s = mondayOf(anchor); return { from: s, to: addDaysKey(s, 6) }; } const s = mondayOf(monthStart(anchor)); return { from: s, to: addDaysKey(s, 41) }; }, [view, anchor]);
    const q = useQuery({ queryKey: ['social', 'calendar', range.from, range.to, brand, status], queryFn: () => api('/social/calendar' + qs({ ...range, brand, status })), placeholderData: (p) => p, refetchInterval: (x) => (hasPending(x.state.data?.items) ? 4000 : false) });
    const refresh = () => qc.invalidateQueries({ queryKey: ['social'] });
    const week = useMutation({ mutationFn: (b) => api('/social/generate/week', { method: 'POST', body: b }), onSuccess: (r) => { refresh(); notify(r.created ? `Weekly plan created: ${r.created} posts. Briefs are being written.` : 'This week already has a plan. Use Regenerate to replace untouched recommendations.'); }, onError: (e) => notify(e.message) });
    const day = useMutation({ mutationFn: (b) => api('/social/generate/day', { method: 'POST', body: b }), onSuccess: (r) => { refresh(); notify(r.cached ? 'This day already has recommendations.' : 'Recommendations created.'); }, onError: (e) => notify(e.message) });
    const items = q.data?.items || []; const days = q.data?.days || []; const byDate = (d) => items.filter((p) => p.date === d); const focusOf = (d) => days.find((x) => x.date === d)?.focus;
    const step = (n) => setAnchor(view === 'week' ? addDaysKey(anchor, 7 * n) : shiftMonth(monthStart(anchor), n)); const weekStart = mondayOf(anchor);
    const Chip = ({ p }) => <button onClick={() => setQuick(p)} className="w-full text-left rounded-md bg-white border border-line px-2 py-1.5 text-xs hover:bg-canvas" style={{ borderLeft: `3px solid ${BORDER[p.status]}` }}><div className="line-clamp-2 font-medium">{p.topic}</div><div className="flex items-center gap-1.5 mt-0.5 text-muted"><FormatBadge f={p.format}/><span>{STATUS[p.status].label}</span></div></button>;
    const GenBtn = ({ d }) => { const f = focusOf(d); if (d < today || !f?.brand) return null; return <button className="text-xs text-primary inline-flex items-center gap-1 min-h-[28px]" disabled={day.isPending} onClick={() => day.mutate({ date: d, brand: f.brand })}><Sparkles size={12}/>Generate</button>; };
    const DayHead = ({ d }) => { const f = focusOf(d); return <div className="flex items-center justify-between gap-2 mb-1.5"><div><div className={`text-xs ${d === today ? 'text-primary font-semibold' : 'text-muted'}`}>{prettyDay(d)}</div>{f && <div className="min-h-[18px]">{f.brand ? <BrandChip brand={f.brand} name={f.brandName}/> : <span className="text-[11px] text-muted">{f.kind === 'general' ? 'General' : 'Rest / review'}</span>}</div>}</div><GenBtn d={d}/></div>; };
    const grid = view === 'month' ? Array.from({ length: 42 }, (_, i) => addDaysKey(range.from, i)) : [];
    return <>
    <PageHeader title="Content calendar" desc="Everything planned, drafted, approved and published, by date. Statuses only change when you change them."
      action={<div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={week.isPending} onClick={() => week.mutate({ weekStart })}>{week.isPending ? <Spin/> : <CalendarRange size={16}/>}Generate weekly plan</button><button className="btn" disabled={week.isPending} onClick={() => confirm('Replace untouched recommendations for this week with new ideas? Drafts, approved and published posts are kept.') && week.mutate({ weekStart, regenerate: true })}>Regenerate week</button></div>}/>
    <div className="flex flex-wrap items-center gap-2 mb-4">
      <div className="flex items-center gap-1"><button className="btn !px-2" aria-label="Previous" onClick={() => step(-1)}><ChevronLeft size={16}/></button><button className="btn" onClick={() => { setAnchor(today); setSel(today); }}>Today</button><button className="btn !px-2" aria-label="Next" onClick={() => step(1)}><ChevronRight size={16}/></button></div>
      <div className="font-medium text-sm min-w-[150px]">{view === 'week' ? `${prettyDay(range.from)} to ${prettyDay(range.to)}` : monthLabel(anchor)}</div>
      <div role="tablist" className="flex rounded-lg border border-line overflow-hidden ml-auto">{['week', 'month'].map((v) => <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)} className={`px-3 py-2 text-sm min-h-[40px] ${view === v ? 'bg-primary text-white' : 'bg-white'}`}>{v === 'week' ? 'Week' : 'Month'}</button>)}</div>
      <select className="input !w-auto" aria-label="Brand" value={brand} onChange={(e) => setBrand(e.target.value)}><option value="">All brands</option>{Object.entries(BRAND).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}</select>
      <select className="input !w-auto" aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}><option value="">All statuses</option>{STATUS_KEYS.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}</select></div>
    {q.isLoading ? <Skeleton rows={5}/> : q.error ? <ErrorBox error={q.error} retry={q.refetch}/> : view === 'week' ?
      <div className="grid gap-2 md:grid-cols-7">{Array.from({ length: 7 }, (_, i) => addDaysKey(range.from, i)).map((d) => <div key={d} className={`card p-2.5 min-h-[120px] ${d === today ? 'ring-2 ring-primary/40' : ''}`}><DayHead d={d}/><div className="space-y-1.5">{byDate(d).map((p) => <Chip key={p.id} p={p}/>)}{!byDate(d).length && <div className="text-xs text-muted">Nothing planned</div>}</div></div>)}</div> :
      <><div className="hidden sm:grid grid-cols-7 text-xs text-muted mb-1 px-1">{['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((w) => <div key={w}>{w}</div>)}</div>
        <div className="grid grid-cols-7 gap-1">{grid.map((d) => { const ps = byDate(d); const inMonth = d.slice(0, 7) === anchor.slice(0, 7); const f = focusOf(d); return <button key={d} onClick={() => setSel(d)} className={`card p-1.5 text-left min-h-[64px] sm:min-h-[110px] ${inMonth ? '' : 'opacity-50'} ${d === sel ? 'ring-2 ring-primary' : ''}`}>
          <div className="flex items-center justify-between"><span className={`text-xs ${d === today ? 'bg-primary text-white rounded-full px-1.5' : ''}`}>{+d.slice(8)}</span>{f?.brand && <span className="w-2 h-2 rounded-full" style={{ background: BRAND[f.brand].color }} title={f.brandName}/>}</div>
          <div className="sm:hidden mt-1 flex flex-wrap gap-0.5">{ps.slice(0, 6).map((p) => <span key={p.id} className="w-2 h-2 rounded-full" style={{ background: BORDER[p.status] }}/>)}</div>
          <div className="hidden sm:block mt-1 space-y-1">{ps.slice(0, 3).map((p) => <div key={p.id} className="truncate rounded bg-canvas px-1.5 py-0.5 text-[11px]" style={{ borderLeft: `3px solid ${BORDER[p.status]}` }}>{p.topic}</div>)}{ps.length > 3 && <div className="text-[11px] text-muted">+{ps.length - 3} more</div>}</div></button>; })}</div>
        <section className="card p-3 mt-3"><DayHead d={sel}/><div className="grid sm:grid-cols-2 gap-2">{byDate(sel).map((p) => <Chip key={p.id} p={p}/>)}{!byDate(sel).length && <div className="text-sm text-muted">Nothing planned for this day.</div>}</div></section></>}
    {quick && <QuickModal post={quick} onClose={() => setQuick(null)} done={() => { setQuick(null); refresh(); }}/>}
  </>;
}
function QuickModal({ post, onClose, done }) {
    const { notify } = useApp(); const [date, setDate] = useState(post.date); const [status, setStatus] = useState(post.status);
    const save = useMutation({ mutationFn: async () => { if (date !== post.date) await api(`/social/posts/${post.id}`, { method: 'PATCH', body: { date } }); if (status !== post.status) await api(`/social/posts/${post.id}/status`, { method: 'POST', body: { status } }); }, onSuccess: () => { notify('Updated'); done(); }, onError: (e) => notify(e.message) });
    return <Modal title={post.topic} desc={post.rationale} onClose={onClose}><div className="flex flex-wrap gap-2 mb-3"><BrandChip brand={post.brand} name={post.brandName}/><FormatBadge f={post.format}/><PostStatus s={post.status}/></div><div className="mb-3"><PlatformChips list={post.platforms}/></div>
      <div className="grid grid-cols-2 gap-3"><Field label="Planned date"><input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)}/></Field><Field label="Status"><select className="input" value={status} onChange={(e) => setStatus(e.target.value)}>{STATUS_KEYS.map((s) => <option key={s} value={s}>{STATUS[s].label}</option>)}</select></Field></div>
      <p className="text-xs text-muted mt-2">Published is never set automatically. Choose it yourself, or use Mark as published in the editor.</p>
      <div className="flex justify-between gap-2 mt-4"><Link to={`/social/posts/${post.id}`} className="btn">Open editor</Link><div className="flex gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={save.isPending || !date || (date === post.date && status === post.status)} onClick={() => save.mutate()}>{save.isPending ? <Spin/> : null}Save</button></div></div></Modal>;
}

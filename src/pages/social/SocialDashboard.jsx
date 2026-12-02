import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Sparkles, RefreshCw, CalendarRange, Megaphone } from 'lucide-react';
import { PageHeader, Empty } from '../../components/Layout';
import { Skeleton, ErrorBox, Stat, Field } from '../../components/ui';
import { api } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { PostCard, Notice, Spin, BrandChip, FORMAT, BRAND, hasPending, prettyDay, prettyLong, todayKey } from './socialUi';

const Num = ({ label, v }) => <div><div className="text-lg font-semibold">{v ?? 0}</div><div className="text-xs text-muted">{label}</div></div>;
export default function SocialDashboard() {
    const { notify } = useApp(); const qc = useQueryClient(); const nav = useNavigate();
    const q = useQuery({ queryKey: ['social', 'dashboard'], queryFn: () => api('/social/dashboard'), refetchInterval: (x) => (hasPending(x.state.data?.today?.posts) ? 4000 : false) });
    const [restBrand, setRestBrand] = useState('ordarly'); const [idea, setIdea] = useState({ brand: 'ordarly', format: '', text: '', date: todayKey() });
    const refresh = () => { qc.invalidateQueries({ queryKey: ['social'] }); };
    const day = useMutation({ mutationFn: (b) => api('/social/generate/day', { method: 'POST', body: b }), onSuccess: (r, b) => { refresh(); notify(r.cached ? 'Today\'s plan already exists. Use Regenerate for fresh ideas.' : `${r.posts.length} recommendations created. Full briefs are being written.`); }, onError: (e) => notify(e.message) });
    const week = useMutation({ mutationFn: (b) => api('/social/generate/week', { method: 'POST', body: b }), onSuccess: (r) => { refresh(); notify(r.created ? `Weekly plan created: ${r.created} posts. Full briefs are being written.` : 'This week already has a plan. Open the calendar to review it.'); }, onError: (e) => notify(e.message) });
    const custom = useMutation({ mutationFn: (b) => api('/social/generate/custom', { method: 'POST', body: b }), onSuccess: (r) => { refresh(); nav(`/social/posts/${r.post.id}`); }, onError: (e) => notify(e.message) });
    if (q.isLoading) return <Skeleton rows={6}/>; if (q.error) return <ErrorBox error={q.error} retry={q.refetch}/>;
    const d = q.data; const t = d.today; const f = t.focus; const brand = f.brand; const busy = day.isPending || week.isPending; const caps = d.capabilities;
    const plan = (mode) => t.plans.find((p) => p.mode === mode && p.brand === (brand || restBrand)); const genBrand = brand || restBrand;
    const gen = (mode) => { const have = plan(mode); if (have && !confirm('This replaces recommendations you have not edited, approved or saved. Drafts, approved and published posts are kept. Continue?')) return; day.mutate({ brand: genBrand, mode, regenerate: !!have }); };
    const posts = t.posts.filter((p) => p.status !== 'archived'); const planNotice = t.plans.map((p) => p.notice).filter(Boolean)[0];
    return <>
    <PageHeader title="Social Media Assistant" desc={`${prettyLong(t.date)}. Plan, create and track content for Ordarly, KeyKonnec and Larry Web Solutions.`}/>
    {!caps.text.available && <div className="mb-4"><Notice tone="danger">AI is not set up. Add <code>GEMINI_API_KEY</code> on the server to generate recommendations.</Notice></div>}

    <section className="card p-4 sm:p-5 mb-5" style={brand ? { borderLeft: `4px solid ${BRAND[brand].color}` } : undefined} aria-label="Today's focus">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="text-xs text-muted">Today's business focus</div>
          <h2 className="text-xl font-semibold">{brand ? f.brandName : f.kind === 'general' ? 'General business content' : 'Rest and review day'}</h2>
          <p className="text-sm text-muted mt-0.5">{f.sourceLabel}{brand ? '. Content follows today\'s outreach category.' : '. No outreach target today; you can still create optional content.'}</p></div>
        {!brand && <Field label="Create content for"><select className="input" value={restBrand} onChange={(e) => setRestBrand(e.target.value)}>{Object.entries(BRAND).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}</select></Field>}</div>
      <div className="flex flex-wrap gap-2 mt-4">
        <button className="btn btn-primary" disabled={busy || !caps.text.available} onClick={() => gen('daily')}>{day.isPending && day.variables?.mode === 'daily' ? <Spin/> : plan('daily') ? <RefreshCw size={16}/> : <Sparkles size={16}/>}{plan('daily') ? 'Regenerate today\'s content' : 'Generate today\'s content'}</button>
        <button className="btn" disabled={busy || !caps.text.available} onClick={() => gen('outreach')}>{day.isPending && day.variables?.mode === 'outreach' ? <Spin/> : <Megaphone size={16}/>}Generate content from today's outreach</button>
        <button className="btn" disabled={busy || !caps.text.available} onClick={() => week.mutate({})}>{week.isPending ? <Spin/> : <CalendarRange size={16}/>}Generate weekly plan</button></div>
      {(busy) && <p className="text-xs text-muted mt-2">The AI is choosing ideas. This usually takes 10 to 30 seconds.</p>}
    </section>

    {planNotice && <div className="mb-4"><Notice tone="info">{planNotice}</Notice></div>}
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-5">
      <Stat label="Recommended today" value={d.counts.recommendedToday} hint={`${d.counts.totalToday} posts planned today`}/><Stat label="Drafts" value={d.counts.drafts}/><Stat label="Approved" value={d.counts.approved}/><Stat label="Published" value={d.counts.published}/><Stat label="Upcoming scheduled" value={d.counts.scheduledUpcoming}/></div>

    {brand && <section className="card p-4 mb-5" aria-label="Outreach intelligence"><h2 className="font-semibold mb-1">Today's outreach, {f.brandName}</h2>
      <p className="text-xs text-muted mb-3">Real figures from LeadPilot. They shape what the AI recommends.</p>
      <div className="grid grid-cols-3 sm:grid-cols-6 gap-3"><Num label="Contacted today" v={t.outreach.contacted}/><Num label="Responses" v={t.outreach.responded}/><Num label="Interested" v={t.outreach.interested}/><Num label="Demo requests" v={t.outreach.demoRequests}/><Num label="Converted" v={t.outreach.converted}/><Num label="Follow-ups done" v={t.outreach.followUpsCompleted}/></div>
      <div className="mt-3 text-sm text-muted">Last {t.outreachRange.days} days: {t.outreachRange.contacted} contacted, {t.outreachRange.responded} responses, {t.outreachRange.demoRequests} demo requests. {t.outreachRange.sufficient ? 'This is enough data to guide content.' : `Fewer than ${t.outreachRange.minRequired} businesses contacted, so the AI uses the brand profile and today's focus instead.`}</div>
      {!!t.outreachRange.themes.length && <div className="mt-3"><div className="text-xs font-medium mb-1">Questions and objections from recorded replies</div><ul className="text-sm list-disc pl-5 space-y-0.5">{t.outreachRange.themes.map((x, i) => <li key={i}>{x}</li>)}</ul></div>}</section>}

    <section className="mb-5" aria-label="Today's recommendations"><div className="flex items-center justify-between mb-2"><h2 className="font-semibold">Today's recommendations</h2><Link to="/social/calendar" className="text-sm text-primary">Open calendar</Link></div>
      {!posts.length ? <Empty title="Nothing planned for today" desc={caps.text.available ? 'Generate today\'s content and the AI will recommend what to post, with complete instructions for each piece.' : 'Set up the AI key first, then generate today\'s content.'}/> : <div className="grid lg:grid-cols-2 gap-3">{posts.map((p) => <PostCard key={p.id} post={p}/>)}</div>}</section>

    <section className="mb-5" aria-label="This week"><h2 className="font-semibold mb-2">This week</h2>
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2">{d.week.days.map((x) => <Link key={x.date} to="/social/calendar" className={`card p-3 ${x.isToday ? 'ring-2 ring-primary/40' : ''}`}><div className="text-xs text-muted">{prettyDay(x.date)}</div>
        <div className="mt-1 min-h-[20px]">{x.focus.brand ? <BrandChip brand={x.focus.brand} name={x.focus.brandName}/> : <span className="text-xs text-muted">{x.focus.kind === 'general' ? 'General' : 'Rest / review'}</span>}</div>
        <div className="text-sm mt-1">{x.total} post{x.total === 1 ? '' : 's'}</div></Link>)}</div></section>

    <section className="card p-4 sm:p-5" aria-label="Quick generator"><h2 className="font-semibold">Quick content generator</h2><p className="text-sm text-muted mb-3">Have an idea? Describe it and the AI picks the best format and platforms, then writes the full brief.</p>
      <div className="grid sm:grid-cols-3 gap-3 mb-3"><Field label="Brand"><select className="input" value={idea.brand} onChange={(e) => setIdea({ ...idea, brand: e.target.value })}>{Object.entries(BRAND).map(([k, b]) => <option key={k} value={k}>{b.name}</option>)}</select></Field>
        <Field label="Format"><select className="input" value={idea.format} onChange={(e) => setIdea({ ...idea, format: e.target.value })}><option value="">Let the AI decide</option>{Object.entries(FORMAT).map(([k, m]) => <option key={k} value={k}>{m.label}</option>)}</select></Field>
        <Field label="Planned date"><input type="date" className="input" min={todayKey()} value={idea.date} onChange={(e) => setIdea({ ...idea, date: e.target.value })}/></Field></div>
      <Field label="Idea or topic"><textarea className="input min-h-[80px]" maxLength={500} placeholder="For example: a short video showing how a hotel receptionist saves time on bookings" value={idea.text} onChange={(e) => setIdea({ ...idea, text: e.target.value })}/></Field>
      <button className="btn btn-primary mt-3" disabled={custom.isPending || idea.text.trim().length < 5 || !caps.text.available} onClick={() => custom.mutate({ brand: idea.brand, date: idea.date || undefined, idea: idea.text.trim(), format: idea.format || undefined })}>{custom.isPending ? <Spin/> : <Sparkles size={16}/>}Generate</button></section>

    <p className="text-xs text-muted mt-5">Connections: text AI {caps.text.available ? 'ready' : 'not set up'}. Image generation {caps.image.available ? `ready (${caps.image.model})` : 'unavailable'}. Video generation not connected: scripts, storyboards and prompts only. Publishing is manual: copy, download, post, then mark as published.</p>
  </>;
}

import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Copy, Download, ExternalLink, Eye, RefreshCw, Save, Sparkles, Trash2, Upload, Bookmark, XCircle } from 'lucide-react';
import { Skeleton, ErrorBox, Modal, Field } from '../../components/ui';
import { api, apiDownload, apiUpload } from '../../services/api';
import { useApp } from '../../context/AppContext';
import ContentEditor from './ContentEditor';
import * as pack from './postPacks';
import { PostStatus, BrandChip, FormatBadge, PlatformChips, Spin, Notice, STATUS, STATUS_KEYS, FORMAT, PLATFORM, useBlobUrl, prettyLong, copyText } from './socialUi';

const pick = (p) => ({ topic: p.topic, date: p.date, platforms: p.platforms, content: p.content || {}, captions: p.captions || {}, notes: p.notes || '' });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const TABS = [['content', 'Content'], ['captions', 'Captions'], ['media', 'Media'], ['publish', 'Publish'], ['details', 'Why and history']];
const ALL_PLATFORMS = ['instagram', 'facebook', 'linkedin', 'tiktok'];

export default function PostStudio() {
    const { id } = useParams(); const nav = useNavigate(); const qc = useQueryClient(); const { notify } = useApp();
    const [tab, setTab] = useState('content'); const [draft, setDraft] = useState(null); const base = useRef(null); const [preview, setPreview] = useState(false); const [regen, setRegen] = useState(false);
    const key = ['social', 'post', id];
    const q = useQuery({ queryKey: key, queryFn: () => api(`/social/posts/${id}`), refetchInterval: (x) => (x.state.data?.specStatus === 'pending' ? 3000 : false) });
    useEffect(() => { if (!q.data) return; const s = pick(q.data); setDraft((cur) => { if (cur && base.current && !same(cur, base.current) && base.current.id === q.data.id) return cur; base.current = { ...s, id: q.data.id }; return { ...s, id: q.data.id }; }); }, [q.data]);
    const post = q.data; const dirty = !!(draft && base.current && !same(draft, base.current));
    const applyServer = (data) => { qc.setQueryData(key, data); const s = { ...pick(data), id: data.id }; base.current = s; setDraft(s); qc.invalidateQueries({ queryKey: ['social', 'calendar'] }); qc.invalidateQueries({ queryKey: ['social', 'dashboard'] }); };
    const saveBody = () => { const b = {}; const o = base.current; for (const k of ['topic', 'date', 'platforms', 'content', 'captions', 'notes']) if (!same(draft[k], o[k])) b[k] = draft[k]; return b; };
    const save = useMutation({ mutationFn: () => api(`/social/posts/${id}`, { method: 'PATCH', body: saveBody() }), onSuccess: (d) => { applyServer(d); notify('Changes saved'); }, onError: (e) => notify(e.issues?.[0]?.message || e.message) });
    const act = useMutation({ mutationFn: async (body) => { if (dirty) await api(`/social/posts/${id}`, { method: 'PATCH', body: saveBody() }); return api(`/social/posts/${id}/status`, { method: 'POST', body }); }, onSuccess: (d, b) => { applyServer(d); setPreview(false); notify(b.rejected ? 'Rejected and archived' : b.savedForLater ? 'Saved for later' : `Status: ${STATUS[b.status].label}`); }, onError: (e) => notify(e.message) });
    const del = useMutation({ mutationFn: () => api(`/social/posts/${id}`, { method: 'DELETE' }), onSuccess: () => { qc.invalidateQueries({ queryKey: ['social'] }); notify('Post deleted'); nav('/social'); }, onError: (e) => notify(e.message) });
    if (q.isLoading || !draft) return <Skeleton rows={6}/>; if (q.error) return <ErrorBox error={q.error} retry={q.refetch}/>;
    const pending = post.specStatus === 'pending'; const hasContent = !!Object.keys(post.content || {}).length; const ready = post.specStatus === 'ready';
    const busy = act.isPending || save.isPending;

    return <div className="pb-24">
    <Link to="/social" className="inline-flex items-center gap-1 text-sm text-muted mb-3"><ArrowLeft size={14}/>Social Media Assistant</Link>
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1"><BrandChip brand={post.brand} name={post.brandName}/><FormatBadge f={post.format}/><span className="text-xs text-muted">{post.categoryLabel}</span><PostStatus s={post.status}/>{post.savedForLater && <span className="text-xs text-muted">Saved for later</span>}{post.edited && <span className="text-xs text-muted">Edited by you</span>}</div>
    <input aria-label="Post title" className="w-full text-xl sm:text-2xl font-semibold bg-transparent border-0 border-b border-transparent hover:border-line focus:border-primary focus:outline-none py-1" value={draft.topic} onChange={(e) => setDraft({ ...draft, topic: e.target.value })}/>
    <div className="flex flex-wrap items-center gap-3 mt-2 text-sm"><label className="flex items-center gap-2"><span className="text-muted">Planned date</span><input type="date" className="input !w-auto !min-h-[36px]" value={draft.date} onChange={(e) => e.target.value && setDraft({ ...draft, date: e.target.value })}/></label><span className="text-muted hidden sm:inline">{prettyLong(draft.date)}</span><PlatformChips list={draft.platforms}/></div>

    {pending && <div className="card p-4 mt-4 flex items-center gap-3"><Spin size={18}/><div><div className="font-medium text-sm">The AI is writing the complete brief</div><div className="text-xs text-muted">Script, scenes, captions and prompts. This page updates by itself.</div></div></div>}
    {post.specStatus === 'failed' && <div className="mt-4"><Notice tone="danger">{post.specError || 'The brief could not be generated.'} <button className="underline ml-1" onClick={() => setRegen(true)}>Try again</button></Notice></div>}
    {!!post.warnings?.length && ready && <div className="mt-4 space-y-2">{post.warnings.map((w, i) => <Notice key={i}>{w}</Notice>)}</div>}

    <div role="tablist" className="flex gap-1 border-b border-line mt-5 mb-4 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">{TABS.map(([k, l]) => <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`px-3.5 py-2.5 text-sm whitespace-nowrap border-b-2 min-h-[44px] ${tab === k ? 'border-primary text-primary font-medium' : 'border-transparent text-muted'}`}>{l}</button>)}</div>

    {tab === 'content' && (hasContent ? <><div className="card p-4 mb-4 bg-canvas"><div className="text-xs font-medium text-muted mb-0.5">Why this post</div><p className="text-sm">{post.rationale || 'No reason recorded.'}</p></div><ContentEditor format={post.format} content={draft.content} onChange={(content) => setDraft({ ...draft, content })}/></> : pending ? <Skeleton rows={4}/> : <p className="text-sm text-muted">There is no content yet. Use Regenerate.</p>)}
    {tab === 'captions' && <CaptionsTab post={post} draft={draft} setDraft={setDraft} notify={notify} onServer={(d) => qc.setQueryData(key, d)} id={id} dirty={dirty}/>}
    {tab === 'media' && <MediaTab post={post} draft={draft} notify={notify} applyServer={applyServer} id={id}/>}
    {tab === 'publish' && <PublishTab post={post} draft={draft} notify={notify} applyServer={applyServer} id={id} act={act}/>}
    {tab === 'details' && <DetailsTab post={post} draft={draft} setDraft={setDraft}/>}

    <div className="fixed bottom-0 inset-x-0 lg:left-[250px] z-30 bg-white border-t border-line px-4 py-2.5"><div className="max-w-[1200px] mx-auto flex flex-wrap items-center gap-2">
      {dirty && <button className="btn btn-primary" disabled={busy} onClick={() => save.mutate()}>{save.isPending ? <Spin/> : <Save size={16}/>}Save changes</button>}
      {dirty && <button className="btn" disabled={busy} onClick={() => setDraft({ ...base.current })}>Discard</button>}
      {!['approved', 'scheduled', 'published'].includes(post.status) && <button className="btn btn-primary" disabled={busy || !ready} onClick={() => setPreview(true)}><Eye size={16}/>Preview and approve</button>}
      {post.status === 'approved' && <button className="btn" disabled={busy} onClick={() => act.mutate({ status: 'scheduled' })}>Schedule for {draft.date}</button>}
      {post.status !== 'published' && <button className="btn" disabled={busy || !ready} onClick={() => setTab('publish')}><Check size={16}/>Mark as published</button>}
      <button className="btn" disabled={busy || pending || post.status === 'published'} onClick={() => setRegen(true)}><RefreshCw size={16}/>Regenerate</button>
      <button className="btn" disabled={busy} onClick={() => act.mutate({ status: 'draft', savedForLater: true })}><Bookmark size={16}/>Save for later</button>
      {post.status !== 'archived' && <button className="btn btn-danger" disabled={busy} onClick={() => confirm('Reject this idea? It moves to Archived and is not used again.') && act.mutate({ status: 'archived', rejected: true })}><XCircle size={16}/>Reject</button>}
      <select aria-label="Set status" className="input !w-auto !min-h-[40px]" value={post.status} disabled={busy} onChange={(e) => act.mutate({ status: e.target.value })}>{STATUS_KEYS.map((s) => <option key={s} value={s}>Status: {STATUS[s].label}</option>)}</select>
      <button className="btn btn-danger ml-auto" disabled={busy} onClick={() => confirm('Delete this post and its images permanently?') && del.mutate()}><Trash2 size={16}/>Delete</button></div></div>

    {preview && <PreviewModal post={post} draft={draft} dirty={dirty} busy={busy} onClose={() => setPreview(false)} onApprove={() => act.mutate({ status: 'approved' })}/>}
    {regen && <RegenModal post={post} onClose={() => setRegen(false)} onDone={() => { setRegen(false); qc.invalidateQueries({ queryKey: key }); notify('Regenerating. The new brief will appear here shortly.'); }} notify={notify} id={id}/>}
  </div>;
}

function CaptionsTab({ post, draft, setDraft, notify, onServer, id, dirty }) {
    const [p, setP] = useState(draft.platforms[0] || 'instagram'); const [instr, setInstr] = useState(''); const cur = draft.platforms.includes(p) ? p : draft.platforms[0]; const cap = draft.captions[cur] || {};
    const allowed = ALL_PLATFORMS.filter((x) => x !== 'tiktok' || post.format === 'video');
    const setCap = (patch) => setDraft({ ...draft, captions: { ...draft.captions, [cur]: { ...cap, ...patch } } });
    const regen = useMutation({ mutationFn: () => api(`/social/posts/${id}/captions/${cur}/regenerate`, { method: 'POST', body: { instructions: instr || undefined } }), onSuccess: (r) => { setDraft({ ...draft, platforms: r.platforms, captions: { ...draft.captions, [r.platform]: r.caption } }); notify('New caption ready. Save to keep it.'); }, onError: (e) => notify(e.message) });
    const toggle = (x) => { const next = draft.platforms.includes(x) ? draft.platforms.filter((y) => y !== x) : [...draft.platforms, x]; if (!next.length) return notify('Keep at least one platform'); setDraft({ ...draft, platforms: next }); if (!draft.platforms.includes(x)) setP(x); };
    const chars = (cap.caption || '').length;
    return <div className="space-y-4">
      <div><div className="text-sm font-medium mb-1">Platforms for this post</div><div className="flex flex-wrap gap-2">{allowed.map((x) => <button key={x} aria-pressed={draft.platforms.includes(x)} onClick={() => toggle(x)} className={`rounded-full border px-3 py-1.5 text-sm min-h-[36px] ${draft.platforms.includes(x) ? 'bg-primary text-white border-primary' : 'bg-white border-line'}`}>{PLATFORM[x].label}</button>)}</div>
        {post.format !== 'video' && <p className="text-xs text-muted mt-1">TikTok is only available for video posts.</p>}</div>
      <div role="tablist" className="flex gap-1 border-b border-line overflow-x-auto">{draft.platforms.map((x) => <button key={x} role="tab" aria-selected={cur === x} onClick={() => setP(x)} className={`px-3 py-2 text-sm border-b-2 whitespace-nowrap ${cur === x ? 'border-primary text-primary font-medium' : 'border-transparent text-muted'}`}>{PLATFORM[x].label}{!draft.captions[x]?.caption && ' *'}</button>)}</div>
      {!cap.caption && <Notice tone="info">No caption for {PLATFORM[cur].label} yet. Generate one below.{dirty ? ' Unsaved edits stay in this page.' : ''}</Notice>}
      <div className="grid sm:grid-cols-2 gap-3"><Field label="Headline"><input className="input" value={cap.headline || ''} onChange={(e) => setCap({ headline: e.target.value })}/></Field><Field label="Hook"><input className="input" value={cap.hook || ''} onChange={(e) => setCap({ hook: e.target.value })}/></Field></div>
      <Field label={`Caption (${chars} characters)`}><textarea className="input min-h-[170px]" value={cap.caption || ''} onChange={(e) => setCap({ caption: e.target.value })}/></Field>
      <Field label="Hashtags (separate with spaces)"><input className="input" value={(cap.hashtags || []).map((h) => '#' + h).join(' ')} onChange={(e) => setCap({ hashtags: e.target.value.split(/[\s,]+/).map((h) => h.replace(/^#+/, '')).filter(Boolean) })}/></Field>
      <Field label="Call to action"><input className="input" value={cap.cta || ''} onChange={(e) => setCap({ cta: e.target.value })}/></Field>
      <div className="flex flex-wrap gap-2"><button className="btn" disabled={!cap.caption} onClick={() => copyAs(pack.captionText(cap), notify, 'Caption copied')}><Copy size={15}/>Copy caption</button><button className="btn" disabled={!cap.hashtags?.length} onClick={() => copyAs(pack.hashtagText(cap), notify, 'Hashtags copied')}><Copy size={15}/>Copy hashtags</button><button className="btn" disabled={!cap.caption} onClick={() => copyAs(pack.fullCaption(cap), notify, 'Caption and hashtags copied')}><Copy size={15}/>Copy all</button></div>
      <div className="card p-3 space-y-2"><Field label="Regenerate this caption (optional instructions)"><input className="input" maxLength={400} placeholder="For example: shorter, more playful, mention demos" value={instr} onChange={(e) => setInstr(e.target.value)}/></Field><button className="btn" disabled={regen.isPending || post.specStatus === 'pending'} onClick={() => regen.mutate()}>{regen.isPending ? <Spin/> : <Sparkles size={15}/>}{cap.caption ? 'Regenerate' : 'Generate'} {PLATFORM[cur].label} caption</button></div>
    </div>;
}
const copyAs = (t, notify, label) => copyText(t, notify, label);

function Thumb({ a, on, onDelete, current }) {
    const { url } = useBlobUrl(`/social/assets/${a.id}/file`);
    return <div className={`relative rounded-lg border overflow-hidden w-24 h-24 shrink-0 bg-canvas ${current ? 'border-primary ring-2 ring-primary/40' : 'border-line'}`}>{url && <button className="w-full h-full" aria-label={`Use this ${a.source} image`} onClick={on}><img src={url} alt="" className="w-full h-full object-cover"/></button>}<button className="absolute top-1 right-1 bg-white/90 rounded p-1 text-danger" aria-label="Delete this image" onClick={onDelete}><Trash2 size={12}/></button><span className="absolute bottom-0 inset-x-0 bg-ink/60 text-white text-[10px] text-center">{a.source}</span></div>;
}
function MediaTab({ post, draft, notify, applyServer, id }) {
    const [prompt, setPrompt] = useState(post.imagePromptDefault || ''); const [err, setErr] = useState(''); const file = useRef(null); const caps = post.capabilities; const primary = post.assets.find((a) => a.primary);
    const img = useBlobUrl(primary ? `/social/assets/${primary.id}/file` : null, primary?.id);
    const gen = useMutation({ mutationFn: () => api(`/social/posts/${id}/image/generate`, { method: 'POST', body: { prompt } }), onMutate: () => setErr(''), onSuccess: (r) => { applyServer(r.post); notify('Image generated'); }, onError: (e) => setErr(e.message) });
    const up = useMutation({ mutationFn: (f) => apiUpload(`/social/posts/${id}/image/upload`, f, f.name), onSuccess: (d) => { applyServer(d); notify('Image uploaded'); }, onError: (e) => notify(e.message) });
    const use = useMutation({ mutationFn: (assetId) => api(`/social/posts/${id}/primary-asset`, { method: 'POST', body: { assetId } }), onSuccess: applyServer, onError: (e) => notify(e.message) });
    const rm = useMutation({ mutationFn: (assetId) => api(`/social/assets/${assetId}`, { method: 'DELETE' }), onSuccess: (d) => { if (d.id) applyServer(d); notify('Image deleted'); }, onError: (e) => notify(e.message) });
    const download = async () => { try { await apiDownload(`/social/assets/${primary.id}/file?download=1`, 'image.png'); api(`/social/posts/${id}/assist`, { method: 'POST', body: { action: 'downloaded_media' } }).catch(() => {}); } catch (e) { notify(e.message); } };
    const c = draft.content || {};
    return <div className="space-y-5">
      <section className="card p-4 space-y-3"><div><h2 className="font-semibold">{post.format === 'image' ? 'Post image' : post.format === 'video' ? 'Cover image / thumbnail (optional)' : post.format === 'carousel' ? 'Cover image (optional)' : 'Image (optional)'}</h2>
        <p className="text-xs text-muted">Generated images show the visual only. Add the headline, text and logo in your design tool using the layout in the Content tab.</p></div>
        {img.loading && primary ? <Skeleton rows={2}/> : img.url ? <img src={img.url} alt="Selected image preview" className="max-h-[420px] rounded-lg border border-line mx-auto"/> : <div className="rounded-lg border border-dashed border-line p-8 text-center text-sm text-muted">No image yet. Generate one from the prompt or upload your own.</div>}
        {img.error && <Notice tone="danger">{img.error.message}</Notice>}
        <Field label="Image prompt"><textarea className="input min-h-[120px]" value={prompt} onChange={(e) => setPrompt(e.target.value)} placeholder="Describe the picture you want"/></Field>
        {!caps.image.available && <Notice>{caps.image.reason} You can still upload your own image.</Notice>}
        {err && <Notice tone="danger">{err}</Notice>}
        <div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={gen.isPending || !caps.image.available || prompt.trim().length < 10} onClick={() => gen.mutate()}>{gen.isPending ? <Spin/> : primary ? <RefreshCw size={16}/> : <Sparkles size={16}/>}{primary ? 'Regenerate image' : 'Generate image'}</button>
          <button className="btn" disabled={up.isPending} onClick={() => file.current?.click()}>{up.isPending ? <Spin/> : <Upload size={16}/>}Upload image</button><input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) up.mutate(f); }}/>
          <button className="btn" disabled={!primary} onClick={download}><Download size={16}/>Download image</button>
          {post.brandInfo.hasLogo && <button className="btn" onClick={() => apiDownload(`/social/brands/${post.brand}/logo?download=1`, 'logo.png').catch((e) => notify(e.message))}><Download size={16}/>Download {post.brandInfo.name} logo</button>}</div>
        {gen.isPending && <p className="text-xs text-muted">Generating can take up to a minute.</p>}
        {post.assets.length > 0 && <div><div className="text-sm font-medium mb-1">Versions ({post.assets.length})</div><div className="flex gap-2 overflow-x-auto pb-1">{post.assets.map((a) => <Thumb key={a.id} a={a} current={a.primary} on={() => use.mutate(a.id)} onDelete={() => confirm('Delete this image?') && rm.mutate(a.id)}/>)}</div></div>}</section>

      {post.format === 'video' && <section className="card p-4 space-y-3"><h2 className="font-semibold">Video production pack</h2><Notice tone="info">{caps.video.reason} This pack is for you or an editor to produce the video. Nothing here is a finished video.</Notice>
        <div className="flex flex-wrap gap-2">{[['Full script', pack.fullScript], ['Storyboard', pack.storyboard], ['Voiceover script', pack.voiceover], ['Editing instructions', pack.editing], ['Video-generation prompts', pack.videoPrompts]].map(([l, fn]) => <button key={l} className="btn" disabled={!c.scenes} onClick={() => copyAs(fn(c), notify, `${l} copied`)}><Copy size={15}/>Copy {l.toLowerCase()}</button>)}</div></section>}
      {post.format === 'carousel' && <section className="card p-4 space-y-3"><h2 className="font-semibold">Carousel pack</h2><p className="text-sm text-muted">Design each slide in your design tool, then export them as images at {post.dimensions?.size}.</p><button className="btn" disabled={!c.slides} onClick={() => copyAs(pack.slidesText(c), notify, 'Slide text copied')}><Copy size={15}/>Copy all slide text</button></section>}
    </div>;
}

function PublishTab({ post, draft, notify, applyServer, id, act }) {
    const primary = post.assets.find((a) => a.primary); const [sel, setSel] = useState(() => draft.platforms.filter((p) => !post.publishedOn.some((x) => x.platform === p))); const [url, setUrl] = useState('');
    const log = (action, platform) => api(`/social/posts/${id}/assist`, { method: 'POST', body: { action, platform } }).catch(() => {});
    const pub = useMutation({ mutationFn: () => api(`/social/posts/${id}/published`, { method: 'POST', body: { platforms: sel, url: url || undefined } }), onSuccess: (d) => { applyServer(d); notify('Marked as published'); setUrl(''); }, onError: (e) => notify(e.message) });
    const dl = async () => { try { await apiDownload(`/social/assets/${primary.id}/file?download=1`, 'image.png'); log('downloaded_media'); } catch (e) { notify(e.message); } };
    return <div className="space-y-4">
      <Notice tone="info">LeadPilot does not post for you or connect to your social accounts yet. Copy the content, post it on the platform, then mark it as published here. Nothing is marked published automatically.</Notice>
      {post.format === 'video' && <Notice>No video file exists. Produce the video from the storyboard first. {primary ? 'The image below can be used as a cover.' : ''}</Notice>}
      {post.status !== 'approved' && post.status !== 'scheduled' && post.status !== 'published' && <Notice>This post is {STATUS[post.status].label.toLowerCase()}. You can still publish it, but approving it first keeps your calendar accurate.</Notice>}
      <div className="grid md:grid-cols-2 gap-3">{draft.platforms.map((p) => { const cap = draft.captions[p] || {}; const done = post.publishedOn.find((x) => x.platform === p); return <div key={p} className="card p-4 space-y-2"><div className="flex items-center justify-between"><div className="font-medium">{PLATFORM[p].label}</div>{done && <span className="text-xs text-ok">Published {new Date(done.at).toLocaleDateString()}</span>}</div>
        <p className="text-sm text-muted line-clamp-3 whitespace-pre-wrap">{cap.caption || 'No caption yet. Add one on the Captions tab.'}</p>
        <div className="flex flex-wrap gap-2"><button className="btn" disabled={!cap.caption} onClick={() => { copyAs(pack.captionText(cap), notify, 'Caption copied'); log('copied_caption', p); }}><Copy size={14}/>Caption</button><button className="btn" disabled={!cap.hashtags?.length} onClick={() => { copyAs(pack.hashtagText(cap), notify, 'Hashtags copied'); log('copied_hashtags', p); }}><Copy size={14}/>Hashtags</button>
          {primary && <button className="btn" onClick={dl}><Download size={14}/>Image</button>}<a className="btn" href={post.openLinks[p]} target="_blank" rel="noopener noreferrer" onClick={() => log('opened_platform', p)}><ExternalLink size={14}/>Open {PLATFORM[p].label}</a></div>
        <label className="flex items-center gap-2 text-sm pt-1"><input type="checkbox" checked={sel.includes(p)} onChange={(e) => setSel(e.target.checked ? [...sel, p] : sel.filter((x) => x !== p))}/>I published this on {PLATFORM[p].label}</label></div>; })}</div>
      <div className="card p-4 space-y-3"><Field label="Link to the published post (optional)"><input className="input" placeholder="https://" value={url} onChange={(e) => setUrl(e.target.value)}/></Field>
        <div className="flex flex-wrap gap-2"><button className="btn btn-primary" disabled={pub.isPending} onClick={() => pub.mutate()}>{pub.isPending ? <Spin/> : <Check size={16}/>}Mark as published{sel.length ? ` (${sel.length})` : ''}</button>{post.status === 'published' && <button className="btn" disabled={act.isPending} onClick={() => confirm('Move this post back to Draft?') && act.mutate({ status: 'draft' })}>Undo: back to draft</button>}</div></div>
      {!!post.publishLog.length && <div className="card p-4"><h3 className="font-semibold text-sm mb-2">Publishing history</h3><ul className="text-sm space-y-1">{post.publishLog.map((l, i) => <li key={i} className="flex justify-between gap-3"><span>{l.action.replace(/_/g, ' ')}{l.platform ? `, ${PLATFORM[l.platform]?.label}` : ''}{l.url && <> <a className="text-primary" href={l.url} target="_blank" rel="noopener noreferrer">link</a></>}</span><span className="text-muted whitespace-nowrap">{new Date(l.at).toLocaleString()}</span></li>)}</ul></div>}
    </div>;
}

function DetailsTab({ post, draft, setDraft }) {
    return <div className="space-y-4">
      <div className="card p-4"><h2 className="font-semibold mb-1">Why this post is recommended</h2><p className="text-sm">{post.rationale || 'No reason recorded.'}</p>
        <div className="mt-3 text-sm"><span className="font-medium">Based on: </span>{post.basis === 'outreach' ? 'LeadPilot outreach data' : 'The brand profile and the day\'s business focus'}</div>
        {post.evidence && <div className="mt-1 text-sm"><span className="font-medium">Supporting data: </span>{post.evidence}</div>}</div>
      {!!post.assumptions?.length && <div className="card p-4"><h3 className="font-semibold text-sm mb-1">Assumptions (not verified facts)</h3><ul className="list-disc pl-5 text-sm space-y-0.5">{post.assumptions.map((a, i) => <li key={i}>{a}</li>)}</ul><p className="text-xs text-muted mt-2">Check these before publishing. The AI is told never to invent customers, results, prices or features.</p></div>}
      <Field label="Your notes"><textarea className="input min-h-[90px]" value={draft.notes} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} maxLength={2000}/></Field>
      <div className="card p-4"><h3 className="font-semibold text-sm mb-2">History</h3>{post.history.length ? <ul className="text-sm space-y-1">{post.history.map((h, i) => <li key={i} className="flex justify-between gap-3"><span>{h.action.replace(/_/g, ' ')}{h.from && h.to ? `: ${h.from} to ${h.to}` : ''}{h.note ? ` (${h.note})` : ''}</span><span className="text-muted whitespace-nowrap">{new Date(h.at).toLocaleString()}</span></li>)}</ul> : <p className="text-sm text-muted">No history yet.</p>}</div>
    </div>;
}

function PreviewModal({ post, draft, dirty, busy, onClose, onApprove }) {
    const [p, setP] = useState(draft.platforms[0]); const cap = draft.captions[p] || {}; const c = draft.content || {}; const primary = post.assets.find((a) => a.primary); const img = useBlobUrl(primary ? `/social/assets/${primary.id}/file` : null, primary?.id); const col = post.brandInfo.colors;
    return <Modal title="Preview before approval" desc={dirty ? 'Includes your unsaved edits. Approving saves them first.' : 'This is how the content will look. Nothing is published.'} onClose={onClose}>
      <div role="tablist" className="flex gap-1 border-b border-line mb-3 overflow-x-auto">{draft.platforms.map((x) => <button key={x} role="tab" aria-selected={p === x} onClick={() => setP(x)} className={`px-3 py-2 text-sm border-b-2 whitespace-nowrap ${p === x ? 'border-primary text-primary font-medium' : 'border-transparent text-muted'}`}>{PLATFORM[x].label}</button>)}</div>
      <div className="rounded-lg border border-line overflow-hidden">
        {post.format !== 'text' && (img.url ? <img src={img.url} alt="Selected" className="w-full max-h-[300px] object-contain bg-canvas"/> : <div className="p-6 text-center" style={{ background: col.primary, color: '#fff' }}><div className="text-xs opacity-80 mb-1">Layout preview. Image not created yet.</div><div className="text-xl font-semibold">{c.headline || c.cover?.headline || c.hook || post.topic}</div>{(c.supportingText || c.cover?.text) && <div className="text-sm opacity-90 mt-1">{c.supportingText || c.cover?.text}</div>}</div>)}
        {post.format === 'video' && <div className="p-3 border-t border-line text-sm"><div className="font-medium mb-1">Storyboard ({c.durationSeconds}s, {c.dimensions?.aspect})</div><ol className="space-y-1 text-muted">{(c.scenes || []).map((s) => <li key={s.n}><span className="font-medium text-ink">{s.start}-{s.end}s</span> {s.onScreenText || s.voiceover || s.visual}</li>)}</ol></div>}
        {post.format === 'carousel' && <div className="p-3 border-t border-line flex gap-2 overflow-x-auto">{[c.cover, ...(c.slides || []), c.finalSlide].filter(Boolean).map((s, i) => <div key={i} className="w-36 shrink-0 rounded-lg p-2 text-xs" style={{ background: i === 0 ? col.primary : '#F7F8FC', color: i === 0 ? '#fff' : '#172033' }}><div className="font-semibold">{s.headline}</div><div className="opacity-80 mt-1">{s.text}</div></div>)}</div>}
        {post.format === 'text' && <div className="p-3 text-sm whitespace-pre-wrap">{c.body}</div>}
        <div className="p-3 border-t border-line text-sm space-y-1"><div className="text-xs text-muted">{post.brandName} on {PLATFORM[p].label}</div>{cap.headline && <div className="font-semibold">{cap.headline}</div>}<div className="whitespace-pre-wrap">{cap.caption || <span className="text-danger">No caption for this platform yet.</span>}</div><div className="text-primary">{pack.hashtagText(cap)}</div></div></div>
      {draft.platforms.some((x) => !draft.captions[x]?.caption) && <div className="mt-3"><Notice>Some platforms have no caption yet. You can approve now and add them later.</Notice></div>}
      <div className="flex justify-end gap-2 mt-4"><button className="btn" onClick={onClose}>Back to editing</button><button className="btn btn-primary" disabled={busy} onClick={onApprove}>{busy ? <Spin/> : <Check size={16}/>}Approve</button></div></Modal>;
}

function RegenModal({ post, onClose, onDone, notify, id }) {
    const [mode, setMode] = useState('rewrite'); const [format, setFormat] = useState(''); const [instructions, setInstructions] = useState('');
    const m = useMutation({ mutationFn: () => api(`/social/posts/${id}/regenerate`, { method: 'POST', body: { newIdea: mode === 'idea', format: format || undefined, instructions: instructions || undefined } }), onSuccess: onDone, onError: (e) => notify(e.message) });
    return <Modal title="Regenerate this post" desc="The current content and your edits to it will be replaced. Images you added are kept." onClose={onClose}><div className="space-y-3">
      <div className="space-y-2">{[['rewrite', 'Rewrite this idea', 'Keep the topic and write the brief again.'], ['idea', 'Try a different idea', 'Replace the topic with a new recommendation.']].map(([k, l, d]) => <label key={k} className="flex gap-2 items-start text-sm"><input type="radio" name="mode" className="mt-1" checked={mode === k} onChange={() => setMode(k)}/><span><span className="font-medium">{l}</span><br/><span className="text-muted">{d}</span></span></label>)}</div>
      <Field label="Format"><select className="input" value={format} onChange={(e) => setFormat(e.target.value)}><option value="">{mode === 'idea' ? 'Let the AI decide' : `Keep ${FORMAT[post.format].label}`}</option>{Object.entries(FORMAT).filter(([k]) => k !== post.format || mode === 'idea').map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></Field>
      <Field label={mode === 'idea' ? 'What kind of idea? (optional)' : 'Instructions (optional)'}><textarea className="input min-h-[80px]" maxLength={500} placeholder="For example: make it shorter, focus on saving time, use a question as the hook" value={instructions} onChange={(e) => setInstructions(e.target.value)}/></Field>
      <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-primary" disabled={m.isPending} onClick={() => m.mutate()}>{m.isPending ? <Spin/> : <RefreshCw size={16}/>}Regenerate</button></div></div></Modal>;
}

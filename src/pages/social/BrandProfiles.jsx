import { useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Save, Upload, Trash2 } from 'lucide-react';
import { PageHeader } from '../../components/Layout';
import { Skeleton, ErrorBox, Field } from '../../components/ui';
import { api, apiUpload } from '../../services/api';
import { useApp } from '../../context/AppContext';
import { Spin, Notice, BRAND, PLATFORM, useBlobUrl } from './socialUi';

const toForm = (b) => ({ name: b.name, industry: b.industry, audience: b.audience, objective: b.objective, tone: b.tone, productInfo: b.productInfo, pricing: b.pricing, cta: b.cta, websiteUrl: b.websiteUrl, messaging: (b.messaging || []).join('\n'), sellingPoints: (b.sellingPoints || []).join('\n'), colors: { ...b.colors }, socials: { ...b.socials } });
const lines = (s) => s.split('\n').map((x) => x.trim()).filter(Boolean);
export default function BrandProfiles() {
    const { notify } = useApp(); const qc = useQueryClient(); const [key, setKey] = useState('ordarly'); const [form, setForm] = useState(null); const file = useRef(null);
    const q = useQuery({ queryKey: ['social', 'brands'], queryFn: () => api('/social/brands') }); const brand = q.data?.items.find((b) => b.brand === key);
    useEffect(() => { if (brand) setForm(toForm(brand)); }, [key, brand?.updatedAt, q.data]); // eslint-disable-line react-hooks/exhaustive-deps
    const logo = useBlobUrl(brand?.hasLogo ? `/social/brands/${key}/logo` : null, brand?.updatedAt);
    const sync = (d) => { qc.setQueryData(['social', 'brands'], (old) => old && { items: old.items.map((b) => (b.brand === d.brand ? d : b)) }); qc.invalidateQueries({ queryKey: ['social', 'dashboard'] }); };
    const save = useMutation({ mutationFn: () => api(`/social/brands/${key}`, { method: 'PUT', body: { ...form, messaging: lines(form.messaging), sellingPoints: lines(form.sellingPoints) } }), onSuccess: (d) => { sync(d); notify('Brand profile saved'); }, onError: (e) => notify(e.message) });
    const up = useMutation({ mutationFn: (f) => apiUpload(`/social/brands/${key}/logo`, f, f.name), onSuccess: (d) => { sync(d); notify('Logo uploaded'); }, onError: (e) => notify(e.message) });
    const rm = useMutation({ mutationFn: () => api(`/social/brands/${key}/logo`, { method: 'DELETE' }), onSuccess: (d) => { sync(d); notify('Logo removed'); }, onError: (e) => notify(e.message) });
    if (q.isLoading) return <Skeleton rows={5}/>; if (q.error) return <ErrorBox error={q.error} retry={q.refetch}/>; if (!form || !brand) return <Skeleton rows={5}/>;
    const set = (k, v) => setForm({ ...form, [k]: v }); const dirty = JSON.stringify(form) !== JSON.stringify(toForm(brand));
    const T = (label, k, rows, hint) => <Field label={label}>{rows ? <textarea className="input" style={{ minHeight: rows * 24 }} value={form[k]} onChange={(e) => set(k, e.target.value)}/> : <input className="input" value={form[k]} onChange={(e) => set(k, e.target.value)}/>}{hint && <p className="text-xs text-muted mt-1">{hint}</p>}</Field>;
    return <>
    <PageHeader title="Brand profiles" desc="Each brand keeps its own product facts, pricing, colours and tone. The AI only ever sees one brand at a time." action={<button className="btn btn-primary" disabled={!dirty || save.isPending} onClick={() => save.mutate()}>{save.isPending ? <Spin/> : <Save size={16}/>}Save profile</button>}/>
    <div role="tablist" className="flex gap-1 border-b border-line mb-4 overflow-x-auto">{Object.entries(BRAND).map(([k, b]) => <button key={k} role="tab" aria-selected={key === k} onClick={() => setKey(k)} className={`px-4 py-2.5 text-sm border-b-2 whitespace-nowrap flex items-center gap-2 ${key === k ? 'border-primary text-primary font-medium' : 'border-transparent text-muted'}`}><span className="w-2.5 h-2.5 rounded-full" style={{ background: b.color }}/>{b.name}</button>)}</div>
    {!form.pricing && <div className="mb-4"><Notice tone="info">No pricing is saved for this brand, so the AI will never mention a price. Add it below if you want pricing in content.</Notice></div>}
    <div className="grid lg:grid-cols-3 gap-4">
      <div className="lg:col-span-2 space-y-3">
        <div className="grid sm:grid-cols-2 gap-3">{T('Brand name', 'name')}{T('Industry', 'industry')}</div>{T('Target audience', 'audience', 2)}{T('Main objective', 'objective')}{T('Brand tone', 'tone', 2)}
        {T('Product or service information', 'productInfo', 4, 'Only facts written here (and your selling points) are treated as true. Do not add features you do not offer.')}{T('Key selling points (one per line)', 'sellingPoints', 4)}{T('Brand messaging themes (one per line)', 'messaging', 4)}{T('Pricing information', 'pricing', 3)}
        <div className="grid sm:grid-cols-2 gap-3">{T('Website URL', 'websiteUrl')}{T('Preferred call to action', 'cta')}</div>
        <div><div className="label">Social media accounts (optional)</div><div className="grid sm:grid-cols-2 gap-3">{Object.keys(PLATFORM).map((p) => <Field key={p} label={PLATFORM[p].label}><input className="input" placeholder="Profile link or handle" value={form.socials[p] || ''} onChange={(e) => setForm({ ...form, socials: { ...form.socials, [p]: e.target.value } })}/></Field>)}</div><p className="text-xs text-muted mt-1">A full link is used by the "Open" button when publishing manually.</p></div></div>
      <div className="space-y-4"><div className="card p-4"><h2 className="font-semibold mb-2">Logo</h2>{logo.url ? <img src={logo.url} alt={`${form.name} logo`} className="max-h-24 mb-3 rounded border border-line bg-white p-2"/> : <div className="text-sm text-muted mb-3">{brand.hasLogo && logo.loading ? 'Loading...' : 'No logo uploaded.'}</div>}
          <div className="flex gap-2"><button className="btn" disabled={up.isPending} onClick={() => file.current?.click()}>{up.isPending ? <Spin/> : <Upload size={15}/>}Upload</button>{brand.hasLogo && <button className="btn btn-danger" disabled={rm.isPending} onClick={() => confirm('Remove this logo?') && rm.mutate()}><Trash2 size={15}/>Remove</button>}</div>
          <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) up.mutate(f); }}/><p className="text-xs text-muted mt-2">PNG, JPG or WebP, up to 2 MB.</p></div>
        <div className="card p-4"><h2 className="font-semibold mb-2">Brand colours</h2><div className="space-y-2">{['primary', 'secondary', 'accent'].map((c) => <div key={c} className="flex items-center gap-2"><input type="color" aria-label={`${c} colour`} className="w-10 h-10 rounded border border-line p-0.5 bg-white" value={form.colors[c] || '#000000'} onChange={(e) => setForm({ ...form, colors: { ...form.colors, [c]: e.target.value.toUpperCase() } })}/><div className="flex-1"><div className="text-sm capitalize">{c}</div><input className="input !min-h-[34px]" value={form.colors[c] || ''} onChange={(e) => setForm({ ...form, colors: { ...form.colors, [c]: e.target.value } })}/></div></div>)}</div><p className="text-xs text-muted mt-2">Starting colours match LeadPilot's workspace colours. Change them to your real brand colours.</p></div></div></div>
  </>;
}

import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Image as ImageIcon, Video, GalleryHorizontal, FileText, Loader2, AlertTriangle } from 'lucide-react';
import { apiBlobUrl } from '../../services/api';

export const STATUS = {
    recommended: { label: 'Recommended', cls: 'bg-blue-50 text-blue-700' },
    draft: { label: 'Draft', cls: 'bg-slate-100 text-slate-700' },
    approved: { label: 'Approved', cls: 'bg-[#E6F5EF] text-ok' },
    scheduled: { label: 'Scheduled', cls: 'bg-indigo-50 text-indigo-700' },
    published: { label: 'Published', cls: 'bg-ok text-white' },
    archived: { label: 'Archived', cls: 'bg-[#FBE9EB] text-danger' },
};
export const STATUS_KEYS = Object.keys(STATUS);
export const PLATFORM = { instagram: { label: 'Instagram', short: 'IG', cls: 'bg-pink-50 text-pink-700' }, facebook: { label: 'Facebook', short: 'FB', cls: 'bg-blue-50 text-blue-700' }, linkedin: { label: 'LinkedIn', short: 'IN', cls: 'bg-sky-50 text-sky-800' }, tiktok: { label: 'TikTok', short: 'TT', cls: 'bg-slate-100 text-slate-800' } };
export const FORMAT = { image: { label: 'Image', Icon: ImageIcon }, video: { label: 'Video / Reel', Icon: Video }, carousel: { label: 'Carousel', Icon: GalleryHorizontal }, text: { label: 'Text post', Icon: FileText } };
export const BRAND = { ordarly: { name: 'Ordarly', color: '#159B69' }, keykonnec: { name: 'KeyKonnec', color: '#0F9D9A' }, website: { name: 'Larry Web Solutions', color: '#3157D5' } };
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export const PostStatus = ({ s }) => <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${STATUS[s]?.cls || ''}`}>{STATUS[s]?.label || s}</span>;
export const BrandChip = ({ brand, name }) => <span className="inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap"><span className="w-2.5 h-2.5 rounded-full" style={{ background: BRAND[brand]?.color }}/>{name || BRAND[brand]?.name}</span>;
export const FormatBadge = ({ f }) => { const m = FORMAT[f]; if (!m) return null; return <span className="inline-flex items-center gap-1 text-xs text-muted whitespace-nowrap"><m.Icon size={13} aria-hidden/>{m.label}</span>; };
export const PlatformChips = ({ list = [] }) => <span className="inline-flex flex-wrap gap-1">{list.map((p) => <span key={p} title={PLATFORM[p]?.label} className={`rounded px-1.5 py-0.5 text-[11px] font-medium ${PLATFORM[p]?.cls}`}>{PLATFORM[p]?.label}</span>)}</span>;
export const Spin = ({ size = 14 }) => <Loader2 size={size} className="animate-spin" aria-hidden/>;
export const Notice = ({ children, tone = 'warn' }) => <div role="status" className={`rounded-lg px-3 py-2 text-sm flex gap-2 items-start ${tone === 'warn' ? 'bg-[#FDF3E2] text-[#7A500C]' : tone === 'danger' ? 'bg-[#FBE9EB] text-danger' : 'bg-blue-50 text-blue-800'}`}><AlertTriangle size={16} className="mt-0.5 shrink-0" aria-hidden/><div>{children}</div></div>;

export const todayKey = () => new Date().toLocaleDateString('en-CA');
export const addDaysKey = (k, n) => { const [y, m, d] = k.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const mondayOf = (k) => { const wd = new Date(k + 'T12:00:00Z').getUTCDay(); return addDaysKey(k, -((wd + 6) % 7)); };
export const prettyDay = (k) => new Date(k + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const prettyLong = (k) => new Date(k + 'T12:00:00Z').toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
export const hasPending = (posts = []) => posts.some((p) => p.specStatus === 'pending');

export async function copyText(text, notify, label = 'Copied') {
    try { await navigator.clipboard.writeText(text); }
    catch {
        const t = document.createElement('textarea'); t.value = text; t.style.position = 'fixed'; t.style.opacity = '0'; document.body.appendChild(t); t.select();
        let ok = false; try { ok = document.execCommand('copy'); } catch { /* ignore */ } t.remove(); if (!ok) { notify('Could not copy. Select the text and copy it manually.'); return false; }
    }
    notify(label); return true;
}
// Loads an authenticated image into an object URL. path = null shows nothing.
export function useBlobUrl(path, version) {
    const [state, set] = useState({ url: null, error: null, loading: !!path });
    useEffect(() => {
        let dead = false, made = null; if (!path) { set({ url: null, error: null, loading: false }); return; } set((s) => ({ ...s, loading: true, error: null }));
        apiBlobUrl(path).then((u) => { made = u; if (dead) URL.revokeObjectURL(u); else set({ url: u, error: null, loading: false }); }).catch((e) => !dead && set({ url: null, error: e, loading: false }));
        return () => { dead = true; if (made) URL.revokeObjectURL(made); };
    }, [path, version]);
    return state;
}

export function PostCard({ post }) {
    return <Link to={`/social/posts/${post.id}`} className="card p-4 block hover:border-primary/50 transition-colors">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 mb-1.5"><BrandChip brand={post.brand} name={post.brandName}/><FormatBadge f={post.format}/><span className="text-xs text-muted">{post.categoryLabel}</span><span className="ml-auto flex items-center gap-2">{post.savedForLater && <span className="text-xs text-muted">Saved for later</span>}<PostStatus s={post.status}/></span></div>
      <div className="font-medium leading-snug">{post.topic}</div>
      {post.rationale && <p className="text-sm text-muted mt-1 line-clamp-2">{post.rationale}</p>}
      <div className="mt-2 flex flex-wrap items-center gap-2"><PlatformChips list={post.platforms}/>
        {post.specStatus === 'pending' && <span className="inline-flex items-center gap-1 text-xs text-primary"><Spin size={12}/>Writing the full brief...</span>}
        {post.specStatus === 'failed' && <span className="text-xs text-danger">Brief failed. Open to retry.</span>}
        {post.warnings > 0 && <span className="text-xs text-[#9A6410]">Needs a fact check</span>}
        {post.hasMedia && <span className="text-xs text-muted">Has image</span>}</div>
    </Link>;
}

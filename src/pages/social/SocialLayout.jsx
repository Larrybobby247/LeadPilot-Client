import { NavLink, Outlet } from 'react-router-dom';
import { LayoutDashboard, CalendarDays, Palette, SlidersHorizontal } from 'lucide-react';
const TABS = [{ to: '/social', label: 'Dashboard', Icon: LayoutDashboard, end: true }, { to: '/social/calendar', label: 'Content calendar', Icon: CalendarDays }, { to: '/social/brands', label: 'Brand profiles', Icon: Palette }, { to: '/social/settings', label: 'Settings', Icon: SlidersHorizontal }];
export default function SocialLayout() {
    return <>
    <nav aria-label="Social Media Assistant" className="flex gap-1 border-b border-line mb-5 overflow-x-auto -mx-4 px-4 sm:mx-0 sm:px-0">
      {TABS.map(({ to, label, Icon, end }) => <NavLink key={to} to={to} end={end} className={({ isActive }) => `flex items-center gap-2 px-3.5 py-2.5 text-sm whitespace-nowrap border-b-2 min-h-[44px] ${isActive ? 'border-primary text-primary font-medium' : 'border-transparent text-muted hover:text-ink'}`}><Icon size={16} aria-hidden/>{label}</NavLink>)}
    </nav>
    <Outlet />
  </>;
}

import {
  Activity,
  Bell,
  CalendarDays,
  Cpu,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  QrCode,
  Settings,
  Users,
  X,
} from 'lucide-react';
import { useRoom101 } from '../context/Room101Context';
import type { NavSection } from '../types/room101';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof LayoutDashboard;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'attendance', label: 'Attendance', icon: QrCode },
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'teachers', label: 'Teachers', icon: Users },
  { id: 'timetable', label: 'Timetable', icon: CalendarDays },
  { id: 'automation', label: 'Classroom Automation', icon: Cpu },
  { id: 'environment', label: 'Environment', icon: Activity },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  const {
    activeSection,
    setActiveSection,
    settings,
    profile,
    activeRole,
    notifications,
    logout,
  } = useRoom101();

  const unreadCount = notifications.filter((n) => n.status === 'unread').length;

  const handleSelect = (id: NavSection) => {
    setActiveSection(id);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside className="w-64 h-full bg-[#111614] border-r border-[#24302A] flex flex-col justify-between select-none">
      <div>
        <div className="h-16 px-5 border-b border-[#24302A] flex items-center justify-between">
          <div className="min-w-0">
            <div className="text-base font-bold tracking-tight text-[#F1F6F3] truncate">
              {settings.classroomName || 'ROOM 101'}
            </div>
            <div className="text-[11px] text-[#7E9085] truncate">Smart Classroom OS</div>
          </div>
          <button
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="lg:hidden p-1.5 text-[#8A9C91] hover:text-white rounded-md"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="p-3 space-y-1" aria-label="Primary Navigation">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeSection === item.id;
            return (
              <button
                key={item.id}
                onClick={() => handleSelect(item.id)}
                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md text-[13px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[#192821] text-emerald-300 border border-emerald-500/30'
                    : 'text-[#9FB0A5] hover:text-[#E8EFEA] hover:bg-[#161E1A] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-emerald-400' : 'text-[#74877C]'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className="text-[11px] font-mono tabular-nums text-amber-300">
                    {unreadCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="p-4 border-t border-[#24302A] space-y-3">
        <div className="min-w-0">
          <div className="text-xs font-medium text-[#E8EFEA] truncate">
            {profile?.displayName || 'Staff Member'}
          </div>
          <div className="text-[11px] text-[#7E9085] capitalize flex items-center gap-1.5">
            <span>{activeRole}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{profile?.email}</span>
          </div>
        </div>
        <button
          onClick={() => void logout()}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-md border border-[#24302A] bg-[#141A17] hover:bg-[#1B241F] text-xs font-medium text-[#B8C7BE] transition-colors whitespace-nowrap cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign Out
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 shrink-0 no-print">{sidebarContent}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/70" onClick={onCloseMobile} />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

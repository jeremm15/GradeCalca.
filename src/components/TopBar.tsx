import { Menu, QrCode, Wifi, WifiOff } from 'lucide-react';
import { useRoom101 } from '../context/Room101Context';
import { formatTimeWithSeconds, getWeekdayName } from '../lib/timeUtils';
import type { NavSection, UserRole } from '../types/room101';

const SECTION_TITLES: Record<NavSection, string> = {
  overview: 'Overview',
  attendance: 'Attendance System',
  students: 'Student Management',
  teachers: 'Teacher Management',
  timetable: 'Weekly Timetable',
  automation: 'Classroom Automation',
  environment: 'Environment Monitoring',
  notifications: 'Notification Center',
  settings: 'System Settings',
};

interface TopBarProps {
  onOpenMobileMenu: () => void;
}

export function TopBar({ onOpenMobileMenu }: TopBarProps) {
  const {
    activeSection,
    setActiveSection,
    settings,
    now,
    todayDate,
    hardwareBridge,
    realRole,
    activeRole,
    setPreviewRole,
  } = useRoom101();

  const weekday = getWeekdayName(now);

  return (
    <header className="h-16 px-4 lg:px-8 border-b border-[#24302A] bg-[#111614]/85 backdrop-blur-md sticky top-0 z-30 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={onOpenMobileMenu}
          aria-label="Open navigation"
          className="lg:hidden p-2 rounded-md border border-[#24302A] text-[#B8C7BE] hover:text-white"
        >
          <Menu className="w-4 h-4" />
        </button>
        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="font-semibold text-[#8A9C91] whitespace-nowrap hidden sm:inline">
            {settings.classroomName || 'ROOM 101'}
          </span>
          <span className="text-[#4B5D53] hidden sm:inline" aria-hidden="true">/</span>
          <h1 className="font-semibold text-[#F1F6F3] truncate">
            {SECTION_TITLES[activeSection]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-4 lg:gap-6 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-xs text-[#9FB0A5] tabular-nums">
          <span>{weekday}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono">{todayDate}</span>
          <span aria-hidden="true">·</span>
          <span className="font-mono text-[#E8EFEA]">{formatTimeWithSeconds(now)}</span>
        </div>

        <button
          onClick={() => setActiveSection('environment')}
          title={hardwareBridge.lastError || 'View hardware connection telemetry'}
          className="hidden sm:inline-flex items-center gap-2 text-xs text-[#9FB0A5] hover:text-[#E8EFEA] transition-colors whitespace-nowrap cursor-pointer"
        >
          {hardwareBridge.esp32Connected ? (
            <>
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <Wifi className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-300">ESP32 Connected</span>
            </>
          ) : (
            <>
              <span className="w-2 h-2 rounded-full bg-red-500" />
              <WifiOff className="w-3.5 h-3.5 text-red-400" />
              <span className="text-[#9FB0A5]">ESP32 Disconnected</span>
            </>
          )}
        </button>

        {realRole === 'admin' && (
          <div className="hidden xl:flex items-center gap-1.5 text-xs">
            <label htmlFor="role-preview-select" className="text-[#7E9085] whitespace-nowrap">
              View as:
            </label>
            <select
              id="role-preview-select"
              value={activeRole}
              onChange={(e) => {
                const val = e.target.value as UserRole;
                setPreviewRole(val === 'admin' ? null : val);
              }}
              className="bg-[#161D19] border border-[#24302A] rounded-md px-2.5 py-1.5 text-xs text-[#E8EFEA] focus:outline-none focus:border-emerald-500"
            >
              <option value="admin">Admin</option>
              <option value="principal">Principal</option>
              <option value="coordinator">Coordinator</option>
              <option value="teacher">Teacher</option>
            </select>
          </div>
        )}

        <button
          onClick={() => setActiveSection('attendance')}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <QrCode className="w-3.5 h-3.5" />
          <span>QR Scanner</span>
        </button>
      </div>
    </header>
  );
}

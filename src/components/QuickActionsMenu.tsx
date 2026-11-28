import { useState } from 'react';
import {
  Bell,
  ChevronUp,
  Lightbulb,
  QrCode,
  RefreshCw,
  X,
  Zap,
} from 'lucide-react';
import { useRoom101 } from '../context/Room101Context';

export function QuickActionsMenu() {
  const {
    automation,
    activeRole,
    notifications,
    requestStartAttendance,
    updateAutomation,
    refreshEnvironmentData,
    setActiveSection,
  } = useRoom101();

  const [open, setOpen] = useState(false);
  const [togglingLights, setTogglingLights] = useState(false);
  const [refreshingEnv, setRefreshingEnv] = useState(false);
  const [feedback, setFeedback] = useState<string>('');

  const canControlDevices = activeRole === 'admin' || activeRole === 'coordinator';
  const unreadAlerts = notifications.filter((n) => n.status === 'unread').length;

  const showTempFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((current) => (current === msg ? '' : current));
    }, 3500);
  };

  const handleStartAttendance = () => {
    setOpen(false);
    requestStartAttendance();
  };

  const handleToggleLights = async () => {
    if (!canControlDevices || togglingLights) return;
    setTogglingLights(true);
    try {
      const nextState = !automation.lightsState;
      await updateAutomation({ lightsState: nextState, lightsMode: 'manual' }, true);
      showTempFeedback(`Lights turned ${nextState ? 'ON' : 'OFF'} (Manual mode)`);
    } finally {
      setTogglingLights(false);
    }
  };

  const handleRefreshEnvironment = async () => {
    if (refreshingEnv) return;
    setRefreshingEnv(true);
    try {
      const res = await refreshEnvironmentData();
      showTempFeedback(res.message);
    } finally {
      setRefreshingEnv(false);
    }
  };

  return (
    <div className="fixed bottom-5 right-5 z-40 flex flex-col items-end gap-2.5 no-print">
      {open && (
        <div
          role="menu"
          aria-label="Quick Actions"
          className="w-72 bg-[#141A17]/95 backdrop-blur-md border border-[#24302A] rounded-lg p-3 shadow-2xl space-y-2 transition-all duration-150 origin-bottom-right"
        >
          <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[#24302A]">
            <span className="text-xs font-semibold text-[#F1F6F3]">Quick Actions</span>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close Quick Actions"
              className="p-1 rounded text-[#8A9C91] hover:text-[#F1F6F3] transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-1.5">
            <button
              role="menuitem"
              onClick={handleStartAttendance}
              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md bg-[#1A221E] hover:bg-[#222D27] border border-[#24302A] text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <QrCode className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-medium text-[#F1F6F3] whitespace-nowrap">
                  Start Attendance
                </span>
              </span>
              <span className="text-[11px] text-[#8A9C91] whitespace-nowrap">QR Scan</span>
            </button>

            <button
              role="menuitem"
              disabled={!canControlDevices || togglingLights}
              onClick={() => void handleToggleLights()}
              title={
                canControlDevices
                  ? 'Toggle Room 101 lights'
                  : 'Admin or Coordinator role required to control devices'
              }
              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md bg-[#1A221E] hover:bg-[#222D27] disabled:opacity-50 border border-[#24302A] text-left transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Lightbulb
                  className={`w-4 h-4 shrink-0 ${
                    automation.lightsState ? 'text-emerald-400' : 'text-[#8A9C91]'
                  }`}
                />
                <span className="text-xs font-medium text-[#F1F6F3] whitespace-nowrap">
                  {togglingLights ? 'Updating Lights...' : 'Toggle Lights'}
                </span>
              </span>
              <span
                className={`text-[11px] font-mono whitespace-nowrap ${
                  automation.lightsState ? 'text-emerald-400' : 'text-[#8A9C91]'
                }`}
              >
                {automation.lightsState ? 'ON' : 'OFF'}
              </span>
            </button>

            <button
              role="menuitem"
              disabled={refreshingEnv}
              onClick={() => void handleRefreshEnvironment()}
              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md bg-[#1A221E] hover:bg-[#222D27] disabled:opacity-60 border border-[#24302A] text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <RefreshCw
                  className={`w-4 h-4 text-emerald-400 shrink-0 ${
                    refreshingEnv ? 'animate-spin' : ''
                  }`}
                />
                <span className="text-xs font-medium text-[#F1F6F3] whitespace-nowrap">
                  {refreshingEnv ? 'Refreshing...' : 'Refresh Environment Data'}
                </span>
              </span>
              <span className="text-[11px] text-[#8A9C91] whitespace-nowrap">Sync</span>
            </button>

            <button
              role="menuitem"
              onClick={() => {
                setOpen(false);
                setActiveSection('notifications');
              }}
              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-md bg-[#1A221E] hover:bg-[#222D27] border border-[#24302A] text-left transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5 min-w-0">
                <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="text-xs font-medium text-[#F1F6F3] whitespace-nowrap">
                  Review Notifications
                </span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-[#8A9C91] whitespace-nowrap">
                {unreadAlerts > 0 ? `${unreadAlerts} unread` : 'Clear'}
              </span>
            </button>
          </div>

          {feedback && (
            <div className="px-2 py-1.5 rounded bg-[#111614] border border-[#24302A] text-[11px] text-emerald-300">
              {feedback}
            </div>
          )}
        </div>
      )}

      <button
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold border border-emerald-400/30 shadow-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
      >
        <Zap className="w-3.5 h-3.5 shrink-0" />
        <span>Quick Actions</span>
        <ChevronUp
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>
    </div>
  );
}

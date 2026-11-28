import { useMemo, useState } from 'react';
import { Bell, Check, CheckCheck, ShieldAlert, Volume2 } from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';

export function NotificationsView() {
  const { notifications, updateNotificationStatus } = useRoom101();

  const [typeFilter, setTypeFilter] = useState<'all' | 'teacher_absence' | 'noise_alert'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread' | 'read' | 'resolved'>('all');

  const filtered = useMemo(() => {
    return notifications
      .filter((n) => typeFilter === 'all' || n.type === typeFilter)
      .filter((n) => statusFilter === 'all' || n.status === statusFilter);
  }, [notifications, typeFilter, statusFilter]);

  const formatTimestamp = (ts: unknown) => {
    if (ts && typeof (ts as { toDate?: () => Date }).toDate === 'function') {
      return (ts as { toDate: () => Date }).toDate().toLocaleString();
    }
    return 'Recorded';
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-[#F1F6F3] flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              <span>Notification Centre</span>
            </h2>
            <p className="text-xs text-[#8A9C91]">
              Principal teacher absence escalations and Coordinator sustained noise alerts persisted in Firestore.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-[#111614] border border-[#24302A] rounded-md">
              {(
                [
                  { id: 'all', label: 'All Types' },
                  { id: 'teacher_absence', label: 'Principal (Absence)' },
                  { id: 'noise_alert', label: 'Coordinator (Noise)' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setTypeFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    typeFilter === tab.id
                      ? 'bg-[#1D2822] text-emerald-300'
                      : 'text-[#8A9C91] hover:text-[#E8EFEA]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(e.target.value as 'all' | 'unread' | 'read' | 'resolved')
              }
              className="px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
            >
              <option value="all">All Statuses</option>
              <option value="unread">Unread</option>
              <option value="read">Read</option>
              <option value="resolved">Resolved</option>
            </select>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#7E9085]">
            No notifications match the selected filters.
          </div>
        ) : (
          <div className="divide-y divide-[#1D2621]">
            {filtered.map((n) => (
              <div
                key={n.id}
                className="py-4 first:pt-2 last:pb-2 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {n.type === 'teacher_absence' ? (
                      <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0" />
                    ) : (
                      <Volume2 className="w-4 h-4 text-red-400 shrink-0" />
                    )}
                    <span className="font-semibold text-[#F1F6F3]">{n.title}</span>
                    <span className="text-[#7E9085]">·</span>
                    <span className="capitalize text-[#9FB0A5]">{n.recipientRole}</span>
                    <span className="text-[#7E9085]">·</span>
                    <span
                      className={`font-mono capitalize ${
                        n.status === 'resolved'
                          ? 'text-emerald-400'
                          : n.status === 'unread'
                          ? 'text-amber-400'
                          : 'text-[#9FB0A5]'
                      }`}
                    >
                      {n.status}
                    </span>
                  </div>

                  <p className="text-xs text-[#B8C7BE]">{n.message}</p>

                  {n.type === 'teacher_absence' && (
                    <div className="text-[11px] font-mono tabular-nums text-[#8A9C91] flex flex-wrap gap-x-3 gap-y-1">
                      <span>Teacher: {n.teacherName}</span>
                      <span>Subject: {n.subject}</span>
                      <span>Period: P{n.periodNumber}</span>
                      <span>Expected: {n.expectedArrival}</span>
                      <span>Overdue: {n.overdueMinutes} min</span>
                      <span>Logged: {formatTimestamp(n.createdAt)}</span>
                    </div>
                  )}

                  {n.type === 'noise_alert' && (
                    <div className="text-[11px] font-mono tabular-nums text-[#8A9C91] flex flex-wrap gap-x-3 gap-y-1">
                      <span>Noise: {n.noiseLevel} dB ({n.noiseStatus})</span>
                      <span>Duration: {n.alertDurationSec}s</span>
                      <span>Logged: {formatTimestamp(n.createdAt)}</span>
                    </div>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {n.status === 'unread' && (
                    <button
                      onClick={() => void updateNotificationStatus(n.id, 'read')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-xs font-medium text-[#E8EFEA] whitespace-nowrap cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Mark Read
                    </button>
                  )}
                  {n.status !== 'resolved' && (
                    <button
                      onClick={() => void updateNotificationStatus(n.id, 'resolved')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-500 text-xs font-medium text-white whitespace-nowrap cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Resolve
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

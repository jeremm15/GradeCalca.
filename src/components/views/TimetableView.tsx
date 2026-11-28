import { useMemo, useState } from 'react';
import { CalendarDays, Edit2, Plus, Trash2, X } from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';
import { getWeekdayName } from '../../lib/timeUtils';
import type { TimetablePeriod, Weekday } from '../../types/room101';

const DAYS: Weekday[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

export function TimetableView() {
  const {
    timetable,
    teachers,
    now,
    currentPeriod,
    activeRole,
    saveTimetablePeriod,
    deleteTimetablePeriod,
  } = useRoom101();

  const canEdit = activeRole === 'admin' || activeRole === 'principal';
  const todayWeekday = getWeekdayName(now);
  const [selectedDay, setSelectedDay] = useState<Weekday>(
    todayWeekday === 'Sunday' ? 'Monday' : todayWeekday
  );

  const [modalOpen, setModalOpen] = useState(false);
  const [editingPeriod, setEditingPeriod] = useState<TimetablePeriod | null>(null);
  const [dayOfWeek, setDayOfWeek] = useState<Weekday>(selectedDay);
  const [periodNumber, setPeriodNumber] = useState<number>(1);
  const [startTime, setStartTime] = useState('08:30');
  const [endTime, setEndTime] = useState('09:20');
  const [subject, setSubject] = useState('');
  const [teacherId, setTeacherId] = useState('');
  const [className, setClassName] = useState('10-A');
  const [isBreak, setIsBreak] = useState(false);
  const [gracePeriodMinutes, setGracePeriodMinutes] = useState(5);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const dayPeriods = useMemo(() => {
    return timetable
      .filter((p) => p.dayOfWeek === selectedDay)
      .sort((a, b) => a.periodNumber - b.periodNumber);
  }, [timetable, selectedDay]);

  const openAdd = () => {
    setEditingPeriod(null);
    setDayOfWeek(selectedDay);
    setPeriodNumber(dayPeriods.length + 1);
    setStartTime('08:30');
    setEndTime('09:20');
    setSubject('');
    setTeacherId(teachers[0]?.teacherId || '');
    setClassName('10-A');
    setIsBreak(false);
    setGracePeriodMinutes(5);
    setErrorMsg('');
    setModalOpen(true);
  };

  const openEdit = (p: TimetablePeriod) => {
    setEditingPeriod(p);
    setDayOfWeek(p.dayOfWeek);
    setPeriodNumber(p.periodNumber);
    setStartTime(p.startTime);
    setEndTime(p.endTime);
    setSubject(p.subject);
    setTeacherId(p.teacherId);
    setClassName(p.className);
    setIsBreak(p.isBreak);
    setGracePeriodMinutes(p.gracePeriodMinutes);
    setErrorMsg('');
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !startTime || !endTime || !className.trim()) {
      setErrorMsg('Please complete all schedule fields.');
      return;
    }

    const matchedTeacher = teachers.find((t) => t.teacherId === teacherId);
    const finalTeacherId = isBreak ? 'BREAK' : teacherId || 'UNASSIGNED';
    const finalTeacherName = isBreak
      ? 'Break Period'
      : matchedTeacher?.name || 'Assigned Teacher';

    setSaving(true);
    setErrorMsg('');
    try {
      await saveTimetablePeriod(
        {
          dayOfWeek,
          periodNumber: Number(periodNumber),
          startTime,
          endTime,
          subject: subject.trim(),
          teacherId: finalTeacherId,
          teacherName: finalTeacherName,
          className: className.trim(),
          isBreak,
          gracePeriodMinutes: isBreak ? 0 : Number(gracePeriodMinutes),
        },
        editingPeriod?.id
      );
      setModalOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save period.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F6F3] flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-emerald-400" />
              <span>Weekly Timetable &amp; Expected Teacher Resolver</span>
            </h2>
            <p className="text-xs text-[#8A9C91]">
              The active period automatically determines the expected teacher and arrival grace deadline.
            </p>
          </div>
          {canEdit && (
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Period
            </button>
          )}
        </div>

        {/* Day Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111614] border border-[#24302A] rounded-md w-fit">
          {DAYS.map((day) => (
            <button
              key={day}
              onClick={() => setSelectedDay(day)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                selectedDay === day
                  ? 'bg-[#1D2822] text-emerald-300'
                  : 'text-[#8A9C91] hover:text-[#E8EFEA]'
              }`}
            >
              {day}
              {day === todayWeekday && (
                <span className="ml-1.5 text-[10px] text-emerald-400">· Today</span>
              )}
            </button>
          ))}
        </div>

        {/* Schedule Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24302A] text-[#7E9085]">
                <th className="py-2.5 pr-4 font-medium">Period</th>
                <th className="py-2.5 px-4 font-medium">Time Window</th>
                <th className="py-2.5 px-4 font-medium">Subject</th>
                <th className="py-2.5 px-4 font-medium">Class</th>
                <th className="py-2.5 px-4 font-medium">Assigned Teacher</th>
                <th className="py-2.5 px-4 font-medium">Grace Period</th>
                {canEdit && <th className="py-2.5 pl-4 text-right font-medium">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2621]">
              {dayPeriods.length === 0 ? (
                <tr>
                  <td colSpan={canEdit ? 7 : 6} className="py-8 text-center text-[#7E9085]">
                    No periods configured for {selectedDay}.
                  </td>
                </tr>
              ) : (
                dayPeriods.map((p) => {
                  const isCurrent = currentPeriod?.id === p.id;
                  return (
                    <tr
                      key={p.id}
                      className={
                        isCurrent
                          ? 'bg-emerald-950/35 text-[#F1F6F3]'
                          : 'hover:bg-[#18201C] text-[#CBD6CF]'
                      }
                    >
                      <td className="py-2.5 pr-4 font-mono tabular-nums whitespace-nowrap">
                        Period {p.periodNumber}
                        {isCurrent && (
                          <span className="ml-2 font-sans text-[11px] text-emerald-400">
                            Active Now
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 font-mono tabular-nums whitespace-nowrap">
                        {p.startTime} – {p.endTime}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-[#F1F6F3]">
                        {p.subject}
                        {p.isBreak && (
                          <span className="ml-2 text-[11px] text-[#7E9085]">(Break)</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4">{p.className}</td>
                      <td className="py-2.5 px-4 text-[#9FB0A5]">{p.teacherName}</td>
                      <td className="py-2.5 px-4 font-mono tabular-nums">
                        {p.isBreak ? '—' : `${p.gracePeriodMinutes} min`}
                      </td>
                      {canEdit && (
                        <td className="py-2.5 pl-4 text-right">
                          <div className="inline-flex items-center gap-2">
                            <button
                              onClick={() => openEdit(p)}
                              aria-label={`Edit period ${p.periodNumber}`}
                              className="p-1.5 rounded border border-[#24302A] hover:bg-[#222C27] text-[#9FB0A5] hover:text-white cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => void deleteTimetablePeriod(p.id)}
                              aria-label={`Delete period ${p.periodNumber}`}
                              className="p-1.5 rounded border border-[#24302A] hover:bg-red-950/60 text-[#9FB0A5] hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#141A17] border border-[#24302A] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#24302A] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F1F6F3]">
                {editingPeriod ? 'Edit Period' : 'Add Timetable Period'}
              </h3>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 text-[#8A9C91] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="p-5 space-y-4">
              {errorMsg && (
                <div className="p-3 rounded bg-red-950/40 border border-red-800/60 text-xs text-red-300">
                  {errorMsg}
                </div>
              )}
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#9FB0A5]">Day of Week</label>
                  <select
                    value={dayOfWeek}
                    onChange={(e) => setDayOfWeek(e.target.value as Weekday)}
                    className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                  >
                    {DAYS.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#9FB0A5]">Period #</label>
                  <input
                    type="number"
                    min={1}
                    max={12}
                    value={periodNumber}
                    onChange={(e) => setPeriodNumber(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#9FB0A5]">Start Time</label>
                  <input
                    type="time"
                    value={startTime}
                    onChange={(e) => setStartTime(e.target.value)}
                    className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#9FB0A5]">End Time</label>
                  <input
                    type="time"
                    value={endTime}
                    onChange={(e) => setEndTime(e.target.value)}
                    className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
                    required
                  />
                </div>
              </div>

              <div className="flex items-center gap-2">
                <input
                  id="period-is-break"
                  type="checkbox"
                  checked={isBreak}
                  onChange={(e) => setIsBreak(e.target.checked)}
                  className="rounded border-[#24302A] bg-[#111614] text-emerald-500"
                />
                <label htmlFor="period-is-break" className="text-xs text-[#CBD6CF]">
                  This slot is a Break period
                </label>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#9FB0A5]">
                  {isBreak ? 'Break Label' : 'Subject'}
                </label>
                <input
                  type="text"
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder={isBreak ? 'Morning Break' : 'Physics'}
                  className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                  required
                />
              </div>

              {!isBreak && (
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#9FB0A5]">Assigned Teacher</label>
                  <select
                    value={teacherId}
                    onChange={(e) => setTeacherId(e.target.value)}
                    className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                  >
                    {teachers.map((t) => (
                      <option key={t.teacherId} value={t.teacherId}>
                        {t.name} ({t.teacherId})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#9FB0A5]">Class</label>
                  <input
                    type="text"
                    value={className}
                    onChange={(e) => setClassName(e.target.value)}
                    className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                    required
                  />
                </div>
                {!isBreak && (
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[#9FB0A5]">
                      Teacher Grace (min)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={gracePeriodMinutes}
                      onChange={(e) => setGracePeriodMinutes(Number(e.target.value))}
                      className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
                    />
                  </div>
                )}
              </div>

              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-md border border-[#24302A] text-xs font-medium text-[#B8C7BE] hover:bg-[#1A221E] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : 'Save Period'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

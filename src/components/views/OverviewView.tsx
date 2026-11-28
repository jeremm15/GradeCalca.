import {
  Activity,
  AirVent,
  ArrowRight,
  Bell,
  Clock,
  Fan,
  Lightbulb,
  Thermometer,
  UserCheck,
  UserX,
  Volume2,
  Droplets,
  WifiOff,
} from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';
import { formatTimeWithSeconds, getWeekdayName } from '../../lib/timeUtils';
import { QuickActionsMenu } from '../QuickActionsMenu';

export function OverviewView() {
  const {
    now,
    todayDate,
    currentPeriod,
    students,
    attendance,
    timetable,
    classroomStatus,
    latestSensor,
    hardwareBridge,
    automation,
    notifications,
    settings,
    setActiveSection,
    setClassroomOccupied,
    activeRole,
  } = useRoom101();

  const weekday = getWeekdayName(now);
  const todayPeriods = timetable
    .filter((p) => p.dayOfWeek === weekday)
    .sort((a, b) => a.periodNumber - b.periodNumber);

  const todayStudentRecords = attendance.filter(
    (a) => a.date === todayDate && a.personType === 'student'
  );
  const presentStudentIds = new Set(todayStudentRecords.map((a) => a.personId));
  const totalStudents = students.length;
  const studentsPresent = presentStudentIds.size;
  const studentsAbsent = Math.max(0, totalStudents - studentsPresent);
  const attendancePct =
    totalStudents > 0 ? Math.round((studentsPresent / totalStudents) * 100) : 0;

  const expectedTeacherName =
    currentPeriod && !currentPeriod.isBreak ? currentPeriod.teacherName : 'No scheduled teacher';
  const expectedTeacherId =
    currentPeriod && !currentPeriod.isBreak ? currentPeriod.teacherId : '';

  const teacherCheckedInToday = expectedTeacherId
    ? attendance.some(
        (a) =>
          a.date === todayDate &&
          a.personType === 'teacher' &&
          a.personId === expectedTeacherId &&
          a.periodNumber === (currentPeriod?.periodNumber ?? 0)
      )
    : classroomStatus.teacherPresent;

  const teacherPresent = Boolean(teacherCheckedInToday || classroomStatus.teacherPresent);

  const recentNotifications = notifications.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Live Classroom Status Header Strip */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 lg:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-1.5">
            <div className="text-xs font-mono text-[#8A9C91] tabular-nums flex flex-wrap items-center gap-2">
              <span>{settings.classroomName}</span>
              <span aria-hidden="true">·</span>
              <span>{weekday}</span>
              <span aria-hidden="true">·</span>
              <span>{todayDate}</span>
              <span aria-hidden="true">·</span>
              <span className="text-[#E8EFEA]">{formatTimeWithSeconds(now)}</span>
            </div>
            <h2 className="text-xl lg:text-2xl font-bold text-[#F1F6F3] tracking-tight [text-wrap:balance]">
              {currentPeriod
                ? currentPeriod.isBreak
                  ? `${currentPeriod.subject} (Period ${currentPeriod.periodNumber})`
                  : `${currentPeriod.subject} — Class ${currentPeriod.className}`
                : 'No Active Scheduled Period'}
            </h2>
            <p className="text-xs text-[#9FB0A5] flex flex-wrap items-center gap-2">
              <span>
                {currentPeriod
                  ? `Period ${currentPeriod.periodNumber} (${currentPeriod.startTime}–${currentPeriod.endTime})`
                  : 'Outside scheduled academic hours'}
              </span>
              <span aria-hidden="true">·</span>
              <span>Assigned Teacher: {expectedTeacherName}</span>
            </p>
          </div>

          {/* Live Status Indicators */}
          <div className="flex flex-wrap items-center gap-3">
            <div
              className={`px-3.5 py-2 rounded-md border text-xs font-medium flex items-center gap-2 whitespace-nowrap ${
                classroomStatus.occupied
                  ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
                  : 'bg-[#1A221E] border-[#2A3730] text-[#9FB0A5]'
              }`}
            >
              <Activity className="w-3.5 h-3.5 shrink-0" />
              <span>{classroomStatus.occupied ? 'Classroom Occupied' : 'Classroom Empty'}</span>
            </div>

            <div
              className={`px-3.5 py-2 rounded-md border text-xs font-medium flex items-center gap-2 whitespace-nowrap ${
                teacherPresent
                  ? 'bg-emerald-950/50 border-emerald-700/60 text-emerald-300'
                  : currentPeriod && !currentPeriod.isBreak
                  ? 'bg-amber-950/50 border-amber-700/60 text-amber-300'
                  : 'bg-[#1A221E] border-[#2A3730] text-[#9FB0A5]'
              }`}
            >
              {teacherPresent ? (
                <UserCheck className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <UserX className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>{teacherPresent ? 'Teacher Present' : 'Teacher Missing'}</span>
            </div>

            {(activeRole === 'admin' || activeRole === 'coordinator') && (
              <button
                onClick={() => void setClassroomOccupied(!classroomStatus.occupied)}
                className="px-3 py-2 rounded-md border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-xs font-medium text-[#CBD6CF] transition-colors whitespace-nowrap cursor-pointer"
              >
                {classroomStatus.occupied ? 'Mark Empty' : 'Mark Occupied'}
              </button>
            )}
          </div>
        </div>
      </section>

      {/* Primary KPI Grid: Attendance & Period Teacher */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#8A9C91]">Students Present</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#F1F6F3]">
            {studentsPresent}
            <span className="text-sm font-normal text-[#7E9085]"> / {totalStudents}</span>
          </div>
          <div className="text-xs text-emerald-400">Checked in today</div>
        </div>

        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#8A9C91]">Students Absent</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#F1F6F3]">
            {studentsAbsent}
          </div>
          <div className="text-xs text-[#8A9C91]">Pending or absent</div>
        </div>

        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#8A9C91]">Attendance Rate</div>
          <div className="text-3xl font-bold font-mono tabular-nums text-emerald-400">
            {attendancePct}%
          </div>
          <div className="text-xs text-[#8A9C91]">Daily classroom ratio</div>
        </div>

        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#8A9C91]">Teacher Attendance Status</div>
          <div
            className={`text-lg font-semibold ${
              teacherPresent ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {teacherPresent ? 'Checked In' : currentPeriod && !currentPeriod.isBreak ? 'Not Checked In' : 'Idle'}
          </div>
          <div className="text-xs text-[#8A9C91] truncate">{expectedTeacherName}</div>
        </div>
      </section>

      {/* Environment Telemetry + Device Controls Summary */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Live Sensors (Strict Real Connectivity) */}
        <div className="lg:col-span-6 bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F1F6F3]">Environmental Telemetry</h3>
            <span
              className={`text-xs font-mono ${
                hardwareBridge.esp32Connected ? 'text-emerald-400' : 'text-red-400'
              }`}
            >
              {hardwareBridge.esp32Connected ? 'ESP32 Connected' : 'ESP32 Disconnected'}
            </span>
          </div>

          {!hardwareBridge.esp32Connected || !latestSensor ? (
            <div className="py-6 px-4 rounded-md bg-[#111614] border border-[#24302A] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <WifiOff className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-sm font-medium text-[#E8EFEA]">
                    Sensor Readings Unavailable
                  </div>
                  <p className="text-xs text-[#8A9C91]">
                    {hardwareBridge.lastError || 'Connect the ESP32 DHT/sound node to view live temperature, humidity, and noise.'}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setActiveSection('environment')}
                className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Diagnostics</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-4 pt-1">
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
                  <Thermometer className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Temperature</span>
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#F1F6F3]">
                  {latestSensor.temperature}°C
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
                  <Droplets className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Humidity</span>
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#F1F6F3]">
                  {latestSensor.humidity}%
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
                  <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Noise Level</span>
                </div>
                <div className="text-2xl font-bold font-mono tabular-nums text-[#F1F6F3]">
                  {latestSensor.noiseLevel} dB
                </div>
                <div
                  className={`text-xs font-medium capitalize ${
                    latestSensor.noiseStatus === 'alert'
                      ? 'text-red-400'
                      : latestSensor.noiseStatus === 'warning'
                      ? 'text-amber-400'
                      : 'text-emerald-400'
                  }`}
                >
                  {latestSensor.noiseStatus}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Lights / Fan / AC Status */}
        <div className="lg:col-span-6 bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-[#F1F6F3]">Classroom Devices</h3>
            <button
              onClick={() => setActiveSection('automation')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Manage Controls</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 divide-x divide-[#24302A]">
            <div className="space-y-1.5 pr-2">
              <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
                <Lightbulb className="w-3.5 h-3.5" />
                <span>Lights</span>
              </div>
              <div
                className={`text-lg font-bold font-mono ${
                  automation.lightsState ? 'text-emerald-400' : 'text-[#7E9085]'
                }`}
              >
                {automation.lightsState ? 'ON' : 'OFF'}
              </div>
              <div className="text-[11px] text-[#8A9C91] capitalize">
                {automation.lightsMode} mode
              </div>
            </div>

            <div className="space-y-1.5 pl-4 pr-2">
              <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
                <Fan className="w-3.5 h-3.5" />
                <span>Fan</span>
              </div>
              <div
                className={`text-lg font-bold font-mono ${
                  automation.fanState ? 'text-emerald-400' : 'text-[#7E9085]'
                }`}
              >
                {automation.fanState ? 'ON' : 'OFF'}
              </div>
              <div className="text-[11px] text-[#8A9C91] capitalize">
                {automation.fanMode} mode
              </div>
            </div>

            <div className="space-y-1.5 pl-4">
              <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
                <AirVent className="w-3.5 h-3.5" />
                <span>AC</span>
              </div>
              <div
                className={`text-lg font-bold font-mono ${
                  automation.acState ? 'text-emerald-400' : 'text-[#7E9085]'
                }`}
              >
                {automation.acState ? 'ON' : 'OFF'}
              </div>
              <div className="text-[11px] text-[#8A9C91] capitalize">
                {automation.acMode} mode
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Current Timetable Card & Recent Notifications */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-[#F1F6F3]">
                Today&apos;s Timetable ({weekday})
              </h3>
            </div>
            <button
              onClick={() => setActiveSection('timetable')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>Full Schedule</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {todayPeriods.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#8A9C91]">
              No classes scheduled for {weekday}.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-[#24302A] text-[#7E9085]">
                    <th className="py-2 pr-3 font-medium">Period</th>
                    <th className="py-2 px-3 font-medium">Time</th>
                    <th className="py-2 px-3 font-medium">Subject</th>
                    <th className="py-2 pl-3 font-medium">Teacher</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1D2621]">
                  {todayPeriods.map((p) => {
                    const isCurrent = currentPeriod?.id === p.id;
                    return (
                      <tr
                        key={p.id}
                        className={
                          isCurrent ? 'bg-emerald-950/35 text-[#F1F6F3]' : 'text-[#B8C7BE]'
                        }
                      >
                        <td className="py-2.5 pr-3 font-mono tabular-nums whitespace-nowrap">
                          P{p.periodNumber}
                          {isCurrent && (
                            <span className="ml-2 text-[11px] font-sans text-emerald-400">
                              Active
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 font-mono tabular-nums whitespace-nowrap">
                          {p.startTime}–{p.endTime}
                        </td>
                        <td className="py-2.5 px-3 font-medium">
                          {p.subject}
                          {p.isBreak && (
                            <span className="ml-2 text-[11px] text-[#7E9085]">Break</span>
                          )}
                        </td>
                        <td className="py-2.5 pl-3 text-[#9FB0A5]">{p.teacherName}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Bell className="w-4 h-4 text-emerald-400" />
              <h3 className="text-sm font-semibold text-[#F1F6F3]">Recent Notifications</h3>
            </div>
            <button
              onClick={() => setActiveSection('notifications')}
              className="text-xs font-medium text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 whitespace-nowrap cursor-pointer"
            >
              <span>View All</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {recentNotifications.length === 0 ? (
            <div className="py-8 text-center text-xs text-[#8A9C91]">
              No active notifications. All teacher check-ins and noise levels are nominal.
            </div>
          ) : (
            <div className="divide-y divide-[#1D2621]">
              {recentNotifications.map((n) => (
                <div key={n.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-[#E8EFEA] truncate">{n.title}</span>
                    <span
                      className={`text-[11px] font-mono capitalize shrink-0 ${
                        n.status === 'resolved'
                          ? 'text-emerald-400'
                          : n.status === 'unread'
                          ? 'text-amber-400'
                          : 'text-[#8A9C91]'
                      }`}
                    >
                      {n.status}
                    </span>
                  </div>
                  <p className="text-xs text-[#8A9C91] line-clamp-2">{n.message}</p>
                  <div className="text-[11px] text-[#6E8075] capitalize">
                    {n.recipientRole} alert
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </section>

      <QuickActionsMenu />
    </div>
  );
}

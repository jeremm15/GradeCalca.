import { useEffect, useMemo, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  Search,
  AlertCircle,
  Clock,
  Send,
} from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';
import { downloadCsv } from '../../lib/timeUtils';

interface CameraOption {
  id: string;
  label: string;
}

export function AttendanceView() {
  const {
    students,
    attendance,
    todayDate,
    currentPeriod,
    recordQrAttendance,
    pendingScannerStart,
    clearPendingScannerStart,
  } = useRoom101();

  const [scanning, setScanning] = useState(false);
  const [cameras, setCameras] = useState<CameraOption[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [cameraError, setCameraError] = useState<string>('');
  const [manualQrInput, setManualQrInput] = useState('');
  const [lastScanFeedback, setLastScanFeedback] = useState<{
    ok: boolean;
    duplicate?: boolean;
    message: string;
    personName?: string;
    personId?: string;
    entryTime?: string;
    status?: string;
  } | null>(null);

  const [statusTab, setStatusTab] = useState<'all' | 'present' | 'late' | 'absent'>('all');
  const [filterDate, setFilterDate] = useState<string>(todayDate);
  const [filterClass, setFilterClass] = useState<string>('all');
  const [searchTerm, setSearchTerm] = useState<string>('');

  const scannerRef = useRef<Html5Qrcode | null>(null);
  const lastDecodedRef = useRef<{ text: string; at: number }>({ text: '', at: 0 });
  const recordQrRef = useRef(recordQrAttendance);
  recordQrRef.current = recordQrAttendance;

  useEffect(() => {
    Html5Qrcode.getCameras()
      .then((devices) => {
        const mapped = devices.map((d, idx) => ({
          id: d.id,
          label: d.label || `Camera ${idx + 1}`,
        }));
        setCameras(mapped);
        if (mapped.length > 0 && !selectedCameraId) {
          setSelectedCameraId(mapped[0].id);
        }
      })
      .catch(() => {
        // Cameras will be requested on start
      });

    return () => {
      const inst = scannerRef.current;
      if (inst) {
        if (inst.isScanning) {
          inst.stop().then(() => inst.clear()).catch(() => {});
        } else {
          try {
            inst.clear();
          } catch {
            // ignore
          }
        }
      }
    };
  }, [selectedCameraId]);

  const startScanner = async () => {
    setCameraError('');
    try {
      const inst = new Html5Qrcode('room101-qr-reader');
      scannerRef.current = inst;

      const cameraConfig = selectedCameraId
        ? selectedCameraId
        : { facingMode: 'environment' };

      await inst.start(
        cameraConfig,
        { fps: 10, qrbox: { width: 220, height: 220 } },
        async (decodedText) => {
          const nowMs = Date.now();
          if (
            lastDecodedRef.current.text === decodedText &&
            nowMs - lastDecodedRef.current.at < 3500
          ) {
            return;
          }
          lastDecodedRef.current = { text: decodedText, at: nowMs };
          const result = await recordQrRef.current(decodedText, 'webcam');
          setLastScanFeedback(result);
        },
        () => {
          // Ignore per-frame decode misses
        }
      );
      setScanning(true);
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : 'Unable to access laptop camera. Check browser camera permissions.'
      );
      setScanning(false);
    }
  };

  const startScannerRef = useRef(startScanner);
  startScannerRef.current = startScanner;

  useEffect(() => {
    if (pendingScannerStart) {
      clearPendingScannerStart();
      if (!scanning) {
        void startScannerRef.current();
      }
    }
  }, [pendingScannerStart, clearPendingScannerStart, scanning]);

  const stopScanner = async () => {
    const inst = scannerRef.current;
    if (!inst) {
      setScanning(false);
      return;
    }
    try {
      if (inst.isScanning) {
        await inst.stop();
      }
      inst.clear();
    } catch {
      // ignore
    } finally {
      scannerRef.current = null;
      setScanning(false);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualQrInput.trim()) return;
    const result = await recordQrAttendance(manualQrInput.trim(), 'manual');
    setLastScanFeedback(result);
    if (result.ok) setManualQrInput('');
  };

  const classes = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students]
  );

  // Build daily roster status (Present / Late / Absent) for selected date & class
  const rosterForDate = useMemo(() => {
    const dateRecords = attendance.filter(
      (a) => a.date === filterDate && a.personType === 'student'
    );
    return students
      .filter((s) => filterClass === 'all' || s.className === filterClass)
      .filter(
        (s) =>
          !searchTerm.trim() ||
          s.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          s.studentId.toLowerCase().includes(searchTerm.toLowerCase())
      )
      .map((s) => {
        const rec = dateRecords.find((r) => r.personId === s.studentId);
        return {
          student: s,
          status: rec ? rec.status : ('absent' as const),
          entryTime: rec?.entryTime || '—',
          periodNumber: rec?.periodNumber ?? null,
          source: rec?.source || '—',
        };
      })
      .filter((row) => statusTab === 'all' || row.status === statusTab);
  }, [students, attendance, filterDate, filterClass, searchTerm, statusTab]);

  const counts = useMemo(() => {
    const dateRecords = attendance.filter(
      (a) => a.date === filterDate && a.personType === 'student'
    );
    const filteredStudents = students.filter(
      (s) => filterClass === 'all' || s.className === filterClass
    );
    let present = 0;
    let late = 0;
    let absent = 0;
    filteredStudents.forEach((s) => {
      const rec = dateRecords.find((r) => r.personId === s.studentId);
      if (!rec) absent++;
      else if (rec.status === 'late') late++;
      else present++;
    });
    return { present, late, absent, total: filteredStudents.length };
  }, [students, attendance, filterDate, filterClass]);

  const historyRecords = useMemo(() => {
    return attendance
      .filter((a) => !filterDate || a.date === filterDate)
      .filter((a) => filterClass === 'all' || a.className === filterClass)
      .filter(
        (a) =>
          !searchTerm.trim() ||
          a.personName.toLowerCase().includes(searchTerm.toLowerCase()) ||
          a.personId.toLowerCase().includes(searchTerm.toLowerCase())
      );
  }, [attendance, filterDate, filterClass, searchTerm]);

  const handleExportCsv = () => {
    downloadCsv(
      `room101-attendance-${filterDate}.csv`,
      ['Date', 'Type', 'ID', 'Name', 'Class', 'Period', 'Entry Time', 'Status', 'Source'],
      historyRecords.map((r) => [
        r.date,
        r.personType,
        r.personId,
        r.personName,
        r.className,
        r.periodNumber,
        r.entryTime,
        r.status,
        r.source,
      ])
    );
  };

  return (
    <div className="space-y-6">
      {/* Webcam QR Scanner & Live Recognition Panel */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-[#F1F6F3]">Live Webcam QR Scanner</h2>
              <p className="text-xs text-[#8A9C91]">
                {currentPeriod
                  ? `Active Period ${currentPeriod.periodNumber}: ${currentPeriod.subject} (${currentPeriod.startTime}–${currentPeriod.endTime})`
                  : 'General attendance mode (no active scheduled period)'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {cameras.length > 0 && !scanning && (
                <select
                  value={selectedCameraId}
                  onChange={(e) => setSelectedCameraId(e.target.value)}
                  className="bg-[#111614] border border-[#24302A] rounded-md px-2.5 py-2 text-xs text-[#E8EFEA] max-w-[180px]"
                >
                  {cameras.map((cam) => (
                    <option key={cam.id} value={cam.id}>
                      {cam.label}
                    </option>
                  ))}
                </select>
              )}
              {!scanning ? (
                <button
                  onClick={() => void startScanner()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" />
                  Start QR Scanner
                </button>
              ) : (
                <button
                  onClick={() => void stopScanner()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-red-600 hover:bg-red-500 text-white text-xs font-medium transition-colors whitespace-nowrap cursor-pointer"
                >
                  <CameraOff className="w-3.5 h-3.5" />
                  Stop Scanner
                </button>
              )}
            </div>
          </div>

          <div className="relative rounded-md overflow-hidden border border-[#24302A] bg-[#0D110F] min-h-[260px] flex items-center justify-center">
            <div id="room101-qr-reader" className="w-full" />
            {!scanning && (
              <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center space-y-2 pointer-events-none">
                <Camera className="w-8 h-8 text-[#4B5D53]" />
                <p className="text-xs text-[#8A9C91]">
                  Click Start QR Scanner to activate laptop webcam preview and scan student or teacher QR badges.
                </p>
              </div>
            )}
          </div>

          {cameraError && (
            <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-300">
              {cameraError}
            </div>
          )}
        </div>

        {/* Recognition Confirmation & Quick ID Entry */}
        <div className="lg:col-span-5 bg-[#141A17] border border-[#24302A] rounded-lg p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <h3 className="text-sm font-semibold text-[#F1F6F3]">Scan Recognition Output</h3>

            {lastScanFeedback ? (
              <div
                className={`p-4 rounded-md border space-y-2 ${
                  lastScanFeedback.ok
                    ? 'bg-emerald-950/40 border-emerald-700/60'
                    : lastScanFeedback.duplicate
                    ? 'bg-amber-950/40 border-amber-700/60'
                    : 'bg-red-950/40 border-red-800/60'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-semibold">
                  {lastScanFeedback.ok ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  ) : (
                    <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                  )}
                  <span className="text-[#F1F6F3]">
                    {lastScanFeedback.ok
                      ? 'Attendance Recorded'
                      : lastScanFeedback.duplicate
                      ? 'Duplicate Entry Blocked'
                      : 'Scan Error'}
                  </span>
                </div>
                {lastScanFeedback.personName && (
                  <div className="pt-1 space-y-0.5">
                    <div className="text-base font-bold text-[#F1F6F3]">
                      {lastScanFeedback.personName}
                    </div>
                    <div className="text-xs font-mono text-[#B8C7BE]">
                      ID: {lastScanFeedback.personId} · Entry: {lastScanFeedback.entryTime} ·{' '}
                      <span className="uppercase">{lastScanFeedback.status}</span>
                    </div>
                  </div>
                )}
                <p className="text-xs text-[#B8C7BE]">{lastScanFeedback.message}</p>
              </div>
            ) : (
              <div className="p-4 rounded-md border border-[#24302A] bg-[#111614] text-xs text-[#8A9C91]">
                Waiting for QR scan from laptop webcam or external Python OpenCV camera bridge.
              </div>
            )}

            <form onSubmit={(e) => void handleManualSubmit(e)} className="space-y-2 pt-2">
              <label htmlFor="manual-qr-input" className="block text-xs font-medium text-[#9FB0A5]">
                Manual ID / USB Scanner Input
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="manual-qr-input"
                  type="text"
                  value={manualQrInput}
                  onChange={(e) => setManualQrInput(e.target.value)}
                  placeholder="e.g. STU-101 or ROOM101:TEACHER:TCH-01"
                  className="flex-1 bg-[#111614] border border-[#24302A] rounded-md px-3 py-2 text-xs font-mono text-[#E8EFEA] placeholder:text-[#5C6E63] focus:outline-none focus:border-emerald-500"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-xs font-medium text-[#E8EFEA] whitespace-nowrap cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Check In
                </button>
              </div>
            </form>
          </div>

          <div className="pt-3 border-t border-[#24302A] grid grid-cols-3 gap-3 text-center">
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-emerald-400">
                {counts.present}
              </div>
              <div className="text-[11px] text-[#8A9C91]">Present</div>
            </div>
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-amber-400">
                {counts.late}
              </div>
              <div className="text-[11px] text-[#8A9C91]">Late</div>
            </div>
            <div>
              <div className="text-lg font-bold font-mono tabular-nums text-[#9FB0A5]">
                {counts.absent}
              </div>
              <div className="text-[11px] text-[#8A9C91]">Absent</div>
            </div>
          </div>
        </div>
      </section>

      {/* Filters & Export */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-[#111614] border border-[#24302A] rounded-md w-fit">
            {(['all', 'present', 'late', 'absent'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setStatusTab(tab)}
                className={`px-3 py-1.5 text-xs font-medium rounded capitalize transition-colors whitespace-nowrap cursor-pointer ${
                  statusTab === tab
                    ? 'bg-[#1D2822] text-emerald-300'
                    : 'text-[#8A9C91] hover:text-[#E8EFEA]'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6E8075] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search student or ID..."
                className="pl-8 pr-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA] placeholder:text-[#5C6E63] focus:outline-none focus:border-emerald-500"
              />
            </div>

            <input
              type="date"
              value={filterDate}
              onChange={(e) => setFilterDate(e.target.value)}
              className="px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA] focus:outline-none focus:border-emerald-500"
            />

            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA] focus:outline-none focus:border-emerald-500"
            >
              <option value="all">All Classes</option>
              {classes.map((c) => (
                <option key={c} value={c}>
                  Class {c}
                </option>
              ))}
            </select>

            <button
              onClick={handleExportCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-xs font-medium text-[#E8EFEA] whitespace-nowrap cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
          </div>
        </div>

        {/* Daily Student Status Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24302A] text-[#7E9085]">
                <th className="py-2.5 pr-4 font-medium">Student ID</th>
                <th className="py-2.5 px-4 font-medium">Name</th>
                <th className="py-2.5 px-4 font-medium">Class</th>
                <th className="py-2.5 px-4 font-medium">Roll No.</th>
                <th className="py-2.5 px-4 font-medium">Entry Time</th>
                <th className="py-2.5 px-4 font-medium">Source</th>
                <th className="py-2.5 pl-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2621]">
              {rosterForDate.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#7E9085]">
                    No student records match the current filters.
                  </td>
                </tr>
              ) : (
                rosterForDate.map((row) => (
                  <tr key={row.student.studentId} className="hover:bg-[#18201C] text-[#CBD6CF]">
                    <td className="py-2.5 pr-4 font-mono tabular-nums">{row.student.studentId}</td>
                    <td className="py-2.5 px-4 font-medium text-[#F1F6F3]">{row.student.name}</td>
                    <td className="py-2.5 px-4">{row.student.className}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{row.student.rollNumber}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{row.entryTime}</td>
                    <td className="py-2.5 px-4 text-[#8A9C91]">{row.source}</td>
                    <td className="py-2.5 pl-4">
                      <span
                        className={`font-medium capitalize ${
                          row.status === 'present'
                            ? 'text-emerald-400'
                            : row.status === 'late'
                            ? 'text-amber-400'
                            : 'text-[#7E9085]'
                        }`}
                      >
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Complete Attendance History */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-emerald-400" />
          <h3 className="text-sm font-semibold text-[#F1F6F3]">
            Attendance Log ({filterDate})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24302A] text-[#7E9085]">
                <th className="py-2.5 pr-4 font-medium">Entry Time</th>
                <th className="py-2.5 px-4 font-medium">Role</th>
                <th className="py-2.5 px-4 font-medium">ID</th>
                <th className="py-2.5 px-4 font-medium">Name</th>
                <th className="py-2.5 px-4 font-medium">Period</th>
                <th className="py-2.5 px-4 font-medium">Source</th>
                <th className="py-2.5 pl-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2621]">
              {historyRecords.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#7E9085]">
                    No QR attendance check-ins recorded for {filterDate} yet.
                  </td>
                </tr>
              ) : (
                historyRecords.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#18201C] text-[#CBD6CF]">
                    <td className="py-2.5 pr-4 font-mono tabular-nums">{rec.entryTime}</td>
                    <td className="py-2.5 px-4 capitalize text-[#9FB0A5]">{rec.personType}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{rec.personId}</td>
                    <td className="py-2.5 px-4 font-medium text-[#F1F6F3]">{rec.personName}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">
                      {rec.periodNumber > 0 ? `P${rec.periodNumber}` : 'General'}
                    </td>
                    <td className="py-2.5 px-4 text-[#8A9C91]">{rec.source}</td>
                    <td className="py-2.5 pl-4">
                      <span
                        className={`font-medium capitalize ${
                          rec.status === 'present' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {rec.status}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

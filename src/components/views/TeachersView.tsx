import { useMemo, useState } from 'react';
import { Edit2, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';
import type { Teacher } from '../../types/room101';
import { QrCodeModal } from '../QrCodeModal';

export function TeachersView() {
  const { teachers, attendance, activeRole, addTeacher, updateTeacher, deleteTeacher } =
    useRoom101();
  const canEdit = activeRole === 'admin';

  const [search, setSearch] = useState('');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTeacher, setEditingTeacher] = useState<Teacher | null>(null);
  const [teacherId, setTeacherId] = useState('');
  const [name, setName] = useState('');
  const [subjectsText, setSubjectsText] = useState('');
  const [classesText, setClassesText] = useState('10-A');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [qrTeacher, setQrTeacher] = useState<Teacher | null>(null);

  const filteredTeachers = useMemo(() => {
    return teachers.filter(
      (t) =>
        !search.trim() ||
        t.name.toLowerCase().includes(search.toLowerCase()) ||
        t.teacherId.toLowerCase().includes(search.toLowerCase()) ||
        t.subjects.some((s) => s.toLowerCase().includes(search.toLowerCase()))
    );
  }, [teachers, search]);

  const teacherAttendance = useMemo(() => {
    return attendance.filter((a) => a.personType === 'teacher');
  }, [attendance]);

  const openAdd = () => {
    setEditingTeacher(null);
    setTeacherId(`TCH-${String(teachers.length + 1).padStart(2, '0')}`);
    setName('');
    setSubjectsText('');
    setClassesText('10-A');
    setErrorMsg('');
    setFormOpen(true);
  };

  const openEdit = (t: Teacher) => {
    setEditingTeacher(t);
    setTeacherId(t.teacherId);
    setName(t.name);
    setSubjectsText(t.subjects.join(', '));
    setClassesText(t.assignedClasses.join(', '));
    setErrorMsg('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const subjects = subjectsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const assignedClasses = classesText
      .split(',')
      .map((c) => c.trim())
      .filter(Boolean);

    if (!teacherId.trim() || !name.trim() || subjects.length === 0 || assignedClasses.length === 0) {
      setErrorMsg('Teacher ID, name, at least one subject, and one assigned class are required.');
      return;
    }

    setSaving(true);
    setErrorMsg('');
    try {
      if (editingTeacher) {
        await updateTeacher(editingTeacher.teacherId, { name, subjects, assignedClasses });
      } else {
        await addTeacher({ teacherId, name, subjects, assignedClasses });
      }
      setFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save teacher.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Faculty Directory */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F6F3]">
              Faculty &amp; QR Check-In Registry ({teachers.length})
            </h2>
            <p className="text-xs text-[#8A9C91]">
              Teachers scan their assigned QR card upon entering Room 101 to confirm arrival.
            </p>
          </div>
          {canEdit && (
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Teacher
            </button>
          )}
        </div>

        <div className="relative max-w-md">
          <Search className="w-3.5 h-3.5 text-[#6E8075] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search teacher by name, ID, or subject..."
            className="w-full pl-8 pr-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA] placeholder:text-[#5C6E63] focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24302A] text-[#7E9085]">
                <th className="py-2.5 pr-4 font-medium">Teacher ID</th>
                <th className="py-2.5 px-4 font-medium">Name</th>
                <th className="py-2.5 px-4 font-medium">Subjects</th>
                <th className="py-2.5 px-4 font-medium">Assigned Classes</th>
                <th className="py-2.5 pl-4 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2621]">
              {filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#7E9085]">
                    No teachers found.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((t) => (
                  <tr key={t.teacherId} className="hover:bg-[#18201C] text-[#CBD6CF]">
                    <td className="py-2.5 pr-4 font-mono tabular-nums">{t.teacherId}</td>
                    <td className="py-2.5 px-4 font-medium text-[#F1F6F3]">{t.name}</td>
                    <td className="py-2.5 px-4 text-[#9FB0A5]">{t.subjects.join(' · ')}</td>
                    <td className="py-2.5 px-4 font-mono">{t.assignedClasses.join(', ')}</td>
                    <td className="py-2.5 pl-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => setQrTeacher(t)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-emerald-300 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          QR Check-In Card
                        </button>
                        {canEdit && (
                          <>
                            <button
                              onClick={() => openEdit(t)}
                              aria-label={`Edit ${t.name}`}
                              className="p-1.5 rounded border border-[#24302A] hover:bg-[#222C27] text-[#9FB0A5] hover:text-white cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => void deleteTeacher(t.teacherId)}
                              aria-label={`Delete ${t.name}`}
                              className="p-1.5 rounded border border-[#24302A] hover:bg-red-950/60 text-[#9FB0A5] hover:text-red-300 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Teacher Attendance & Late Arrival History */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-[#F1F6F3]">
            Teacher Attendance &amp; Late Arrival History
          </h3>
          <p className="text-xs text-[#8A9C91]">
            Verified QR check-in timestamps and late arrival evaluations against period grace periods.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24302A] text-[#7E9085]">
                <th className="py-2.5 pr-4 font-medium">Date</th>
                <th className="py-2.5 px-4 font-medium">Teacher ID</th>
                <th className="py-2.5 px-4 font-medium">Teacher Name</th>
                <th className="py-2.5 px-4 font-medium">Period</th>
                <th className="py-2.5 px-4 font-medium">Arrival Time</th>
                <th className="py-2.5 px-4 font-medium">Source</th>
                <th className="py-2.5 pl-4 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2621]">
              {teacherAttendance.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-[#7E9085]">
                    No teacher QR check-ins recorded yet.
                  </td>
                </tr>
              ) : (
                teacherAttendance.map((rec) => (
                  <tr key={rec.id} className="hover:bg-[#18201C] text-[#CBD6CF]">
                    <td className="py-2.5 pr-4 font-mono tabular-nums">{rec.date}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{rec.personId}</td>
                    <td className="py-2.5 px-4 font-medium text-[#F1F6F3]">{rec.personName}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">
                      {rec.periodNumber > 0 ? `P${rec.periodNumber}` : 'General'}
                    </td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{rec.entryTime}</td>
                    <td className="py-2.5 px-4 text-[#8A9C91]">{rec.source}</td>
                    <td className="py-2.5 pl-4">
                      <span
                        className={`font-medium capitalize ${
                          rec.status === 'present' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {rec.status === 'late' ? 'Late Arrival' : 'On Time'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#141A17] border border-[#24302A] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#24302A] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F1F6F3]">
                {editingTeacher ? 'Edit Teacher' : 'Add Teacher'}
              </h3>
              <button
                onClick={() => setFormOpen(false)}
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
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#9FB0A5]">Teacher ID</label>
                <input
                  type="text"
                  value={teacherId}
                  disabled={Boolean(editingTeacher)}
                  onChange={(e) => setTeacherId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA] disabled:opacity-60"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#9FB0A5]">Teacher Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#9FB0A5]">
                  Subjects (comma-separated)
                </label>
                <input
                  type="text"
                  value={subjectsText}
                  onChange={(e) => setSubjectsText(e.target.value)}
                  placeholder="Physics, Applied Mechanics"
                  className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#9FB0A5]">
                  Assigned Classes (comma-separated)
                </label>
                <input
                  type="text"
                  value={classesText}
                  onChange={(e) => setClassesText(e.target.value)}
                  placeholder="10-A, 10-B"
                  className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                  required
                />
              </div>
              <div className="pt-2 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setFormOpen(false)}
                  className="px-4 py-2 rounded-md border border-[#24302A] text-xs font-medium text-[#B8C7BE] hover:bg-[#1A221E] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium disabled:opacity-50 cursor-pointer"
                >
                  {saving ? 'Saving...' : editingTeacher ? 'Save Changes' : 'Create Teacher'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrCodeModal
        open={Boolean(qrTeacher)}
        onClose={() => setQrTeacher(null)}
        title={qrTeacher?.name || ''}
        subtitle={qrTeacher ? `Teacher ID: ${qrTeacher.teacherId}` : ''}
        metaLine={qrTeacher ? `${qrTeacher.subjects.join(' · ')} · Classes ${qrTeacher.assignedClasses.join(', ')}` : ''}
        qrPayload={qrTeacher?.qrPayload || ''}
        filename={qrTeacher ? `${qrTeacher.teacherId}-${qrTeacher.name}` : 'teacher-qr'}
      />
    </div>
  );
}

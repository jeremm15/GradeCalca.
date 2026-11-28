import { useMemo, useState } from 'react';
import { Edit2, Plus, QrCode, Search, Trash2, X } from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';
import type { Student } from '../../types/room101';
import { QrCodeModal } from '../QrCodeModal';

export function StudentsView() {
  const { students, activeRole, addStudent, updateStudent, deleteStudent } = useRoom101();
  const canEdit = activeRole === 'admin';

  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');

  const [formOpen, setFormOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [studentId, setStudentId] = useState('');
  const [name, setName] = useState('');
  const [className, setClassName] = useState('10-A');
  const [rollNumber, setRollNumber] = useState('');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const [qrStudent, setQrStudent] = useState<Student | null>(null);

  const classes = useMemo(
    () => Array.from(new Set(students.map((s) => s.className))).sort(),
    [students]
  );

  const filtered = useMemo(() => {
    return students
      .filter((s) => classFilter === 'all' || s.className === classFilter)
      .filter(
        (s) =>
          !search.trim() ||
          s.name.toLowerCase().includes(search.toLowerCase()) ||
          s.studentId.toLowerCase().includes(search.toLowerCase()) ||
          s.rollNumber.toLowerCase().includes(search.toLowerCase())
      );
  }, [students, classFilter, search]);

  const openAdd = () => {
    setEditingStudent(null);
    setStudentId(`STU-${101 + students.length}`);
    setName('');
    setClassName('10-A');
    setRollNumber(String(students.length + 1).padStart(2, '0'));
    setErrorMsg('');
    setFormOpen(true);
  };

  const openEdit = (s: Student) => {
    setEditingStudent(s);
    setStudentId(s.studentId);
    setName(s.name);
    setClassName(s.className);
    setRollNumber(s.rollNumber);
    setErrorMsg('');
    setFormOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId.trim() || !name.trim() || !className.trim() || !rollNumber.trim()) {
      setErrorMsg('All student fields are required.');
      return;
    }
    setSaving(true);
    setErrorMsg('');
    try {
      if (editingStudent) {
        await updateStudent(editingStudent.studentId, { name, className, rollNumber });
      } else {
        await addStudent({ studentId, name, className, rollNumber });
      }
      setFormOpen(false);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save student.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-[#F1F6F3]">
              Enrolled Students ({students.length})
            </h2>
            <p className="text-xs text-[#8A9C91]">
              Manage student records and generate printable QR attendance badges.
            </p>
          </div>
          {canEdit && (
            <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add Student
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-[#6E8075] absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by name, Student ID, or roll number..."
              className="w-full pl-8 pr-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA] placeholder:text-[#5C6E63] focus:outline-none focus:border-emerald-500"
            />
          </div>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA] focus:outline-none focus:border-emerald-500"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                Class {c}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24302A] text-[#7E9085]">
                <th className="py-2.5 pr-4 font-medium">Student ID</th>
                <th className="py-2.5 px-4 font-medium">Name</th>
                <th className="py-2.5 px-4 font-medium">Class</th>
                <th className="py-2.5 px-4 font-medium">Roll No.</th>
                <th className="py-2.5 px-4 font-medium">QR Payload</th>
                <th className="py-2.5 pl-4 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2621]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#7E9085]">
                    No students found.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.studentId} className="hover:bg-[#18201C] text-[#CBD6CF]">
                    <td className="py-2.5 pr-4 font-mono tabular-nums">{s.studentId}</td>
                    <td className="py-2.5 px-4 font-medium text-[#F1F6F3]">{s.name}</td>
                    <td className="py-2.5 px-4">{s.className}</td>
                    <td className="py-2.5 px-4 font-mono tabular-nums">{s.rollNumber}</td>
                    <td className="py-2.5 px-4 font-mono text-[#7E9085]">{s.qrPayload}</td>
                    <td className="py-2.5 pl-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() => setQrStudent(s)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-emerald-300 transition-colors whitespace-nowrap cursor-pointer"
                        >
                          <QrCode className="w-3.5 h-3.5" />
                          QR Card
                        </button>
                        {canEdit && (
                          <>
                            <button
                              onClick={() => openEdit(s)}
                              aria-label={`Edit ${s.name}`}
                              className="p-1.5 rounded border border-[#24302A] hover:bg-[#222C27] text-[#9FB0A5] hover:text-white cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              onClick={() => void deleteStudent(s.studentId)}
                              aria-label={`Delete ${s.name}`}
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
      </div>

      {/* Add / Edit Student Modal */}
      {formOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="w-full max-w-md bg-[#141A17] border border-[#24302A] rounded-lg overflow-hidden">
            <div className="px-5 py-4 border-b border-[#24302A] flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F1F6F3]">
                {editingStudent ? 'Edit Student' : 'Add Student'}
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
                <label className="block text-xs font-medium text-[#9FB0A5]">Student ID</label>
                <input
                  type="text"
                  value={studentId}
                  disabled={Boolean(editingStudent)}
                  onChange={(e) => setStudentId(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA] disabled:opacity-60"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[#9FB0A5]">Full Name</label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
                  required
                />
              </div>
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
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[#9FB0A5]">Roll Number</label>
                  <input
                    type="text"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
                    required
                  />
                </div>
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
                  {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Create Student'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <QrCodeModal
        open={Boolean(qrStudent)}
        onClose={() => setQrStudent(null)}
        title={qrStudent?.name || ''}
        subtitle={qrStudent ? `Student ID: ${qrStudent.studentId}` : ''}
        metaLine={
          qrStudent ? `Class ${qrStudent.className} · Roll No. ${qrStudent.rollNumber}` : ''
        }
        qrPayload={qrStudent?.qrPayload || ''}
        filename={qrStudent ? `${qrStudent.studentId}-${qrStudent.name}` : 'student-qr'}
      />
    </div>
  );
}

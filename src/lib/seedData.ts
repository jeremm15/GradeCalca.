import { doc, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore';
import { CLASSROOM_ID } from './firebase';
import type { Weekday } from '../types/room101';

export const SEED_STUDENTS = [
  { studentId: 'STU-101', name: 'Aarav Mehta', className: '10-A', rollNumber: '01' },
  { studentId: 'STU-102', name: 'Diya Nair', className: '10-A', rollNumber: '02' },
  { studentId: 'STU-103', name: 'Rohan Kulkarni', className: '10-A', rollNumber: '03' },
  { studentId: 'STU-104', name: 'Ananya Verma', className: '10-A', rollNumber: '04' },
  { studentId: 'STU-105', name: 'Kabir Sharma', className: '10-A', rollNumber: '05' },
  { studentId: 'STU-106', name: 'Meera Iyer', className: '10-A', rollNumber: '06' },
  { studentId: 'STU-107', name: 'Siddharth Rao', className: '10-A', rollNumber: '07' },
  { studentId: 'STU-108', name: 'Ishita Banerjee', className: '10-A', rollNumber: '08' },
  { studentId: 'STU-109', name: 'Vikram Joshi', className: '10-A', rollNumber: '09' },
  { studentId: 'STU-110', name: 'Nandini Menon', className: '10-A', rollNumber: '10' },
  { studentId: 'STU-111', name: 'Arjun Deshmukh', className: '10-A', rollNumber: '11' },
  { studentId: 'STU-112', name: 'Priya Krishnan', className: '10-A', rollNumber: '12' },
];

export const SEED_TEACHERS = [
  {
    teacherId: 'TCH-01',
    name: 'Dr. Kavita Subramanian',
    subjects: ['Physics', 'Applied Mechanics'],
    assignedClasses: ['10-A', '10-B'],
  },
  {
    teacherId: 'TCH-02',
    name: 'Prof. Rajeev Malhotra',
    subjects: ['Mathematics', 'Statistics'],
    assignedClasses: ['10-A'],
  },
  {
    teacherId: 'TCH-03',
    name: 'Ms. Neha Chatterjee',
    subjects: ['Computer Science', 'IoT Systems'],
    assignedClasses: ['10-A', '10-B'],
  },
  {
    teacherId: 'TCH-04',
    name: 'Mr. Suresh Pillai',
    subjects: ['Chemistry'],
    assignedClasses: ['10-A'],
  },
  {
    teacherId: 'TCH-05',
    name: 'Ms. Elena Dsouza',
    subjects: ['English Literature'],
    assignedClasses: ['10-A', '10-B'],
  },
];

interface SeedSlot {
  periodNumber: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  className: string;
  isBreak: boolean;
  gracePeriodMinutes: number;
}

const DAILY_TEMPLATE: Record<Weekday, SeedSlot[]> = {
  Monday: [
    { periodNumber: 1, startTime: '08:30', endTime: '09:20', subject: 'Physics', teacherId: 'TCH-01', teacherName: 'Dr. Kavita Subramanian', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 2, startTime: '09:25', endTime: '10:15', subject: 'Mathematics', teacherId: 'TCH-02', teacherName: 'Prof. Rajeev Malhotra', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 3, startTime: '10:15', endTime: '10:35', subject: 'Morning Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 4, startTime: '10:35', endTime: '11:25', subject: 'Computer Science', teacherId: 'TCH-03', teacherName: 'Ms. Neha Chatterjee', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 5, startTime: '11:30', endTime: '12:20', subject: 'Chemistry', teacherId: 'TCH-04', teacherName: 'Mr. Suresh Pillai', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 6, startTime: '12:20', endTime: '13:00', subject: 'Lunch Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 7, startTime: '13:00', endTime: '13:55', subject: 'English Literature', teacherId: 'TCH-05', teacherName: 'Ms. Elena Dsouza', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
  ],
  Tuesday: [
    { periodNumber: 1, startTime: '08:30', endTime: '09:20', subject: 'Mathematics', teacherId: 'TCH-02', teacherName: 'Prof. Rajeev Malhotra', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 2, startTime: '09:25', endTime: '10:15', subject: 'Computer Science', teacherId: 'TCH-03', teacherName: 'Ms. Neha Chatterjee', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 3, startTime: '10:15', endTime: '10:35', subject: 'Morning Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 4, startTime: '10:35', endTime: '11:25', subject: 'Physics', teacherId: 'TCH-01', teacherName: 'Dr. Kavita Subramanian', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 5, startTime: '11:30', endTime: '12:20', subject: 'English Literature', teacherId: 'TCH-05', teacherName: 'Ms. Elena Dsouza', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 6, startTime: '12:20', endTime: '13:00', subject: 'Lunch Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 7, startTime: '13:00', endTime: '13:55', subject: 'Chemistry', teacherId: 'TCH-04', teacherName: 'Mr. Suresh Pillai', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
  ],
  Wednesday: [
    { periodNumber: 1, startTime: '08:30', endTime: '09:20', subject: 'Chemistry', teacherId: 'TCH-04', teacherName: 'Mr. Suresh Pillai', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 2, startTime: '09:25', endTime: '10:15', subject: 'Physics', teacherId: 'TCH-01', teacherName: 'Dr. Kavita Subramanian', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 3, startTime: '10:15', endTime: '10:35', subject: 'Morning Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 4, startTime: '10:35', endTime: '11:25', subject: 'Mathematics', teacherId: 'TCH-02', teacherName: 'Prof. Rajeev Malhotra', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 5, startTime: '11:30', endTime: '12:20', subject: 'IoT Systems', teacherId: 'TCH-03', teacherName: 'Ms. Neha Chatterjee', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 6, startTime: '12:20', endTime: '13:00', subject: 'Lunch Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 7, startTime: '13:00', endTime: '13:55', subject: 'English Literature', teacherId: 'TCH-05', teacherName: 'Ms. Elena Dsouza', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
  ],
  Thursday: [
    { periodNumber: 1, startTime: '08:30', endTime: '09:20', subject: 'English Literature', teacherId: 'TCH-05', teacherName: 'Ms. Elena Dsouza', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 2, startTime: '09:25', endTime: '10:15', subject: 'Chemistry', teacherId: 'TCH-04', teacherName: 'Mr. Suresh Pillai', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 3, startTime: '10:15', endTime: '10:35', subject: 'Morning Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 4, startTime: '10:35', endTime: '11:25', subject: 'Computer Science', teacherId: 'TCH-03', teacherName: 'Ms. Neha Chatterjee', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 5, startTime: '11:30', endTime: '12:20', subject: 'Mathematics', teacherId: 'TCH-02', teacherName: 'Prof. Rajeev Malhotra', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 6, startTime: '12:20', endTime: '13:00', subject: 'Lunch Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 7, startTime: '13:00', endTime: '13:55', subject: 'Applied Mechanics', teacherId: 'TCH-01', teacherName: 'Dr. Kavita Subramanian', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
  ],
  Friday: [
    { periodNumber: 1, startTime: '08:30', endTime: '09:20', subject: 'Computer Science', teacherId: 'TCH-03', teacherName: 'Ms. Neha Chatterjee', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 2, startTime: '09:25', endTime: '10:15', subject: 'Physics', teacherId: 'TCH-01', teacherName: 'Dr. Kavita Subramanian', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 3, startTime: '10:15', endTime: '10:35', subject: 'Morning Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 4, startTime: '10:35', endTime: '11:25', subject: 'Statistics', teacherId: 'TCH-02', teacherName: 'Prof. Rajeev Malhotra', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 5, startTime: '11:30', endTime: '12:20', subject: 'English Literature', teacherId: 'TCH-05', teacherName: 'Ms. Elena Dsouza', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 6, startTime: '12:20', endTime: '13:00', subject: 'Lunch Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 7, startTime: '13:00', endTime: '13:55', subject: 'Chemistry', teacherId: 'TCH-04', teacherName: 'Mr. Suresh Pillai', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
  ],
  Saturday: [
    { periodNumber: 1, startTime: '09:00', endTime: '09:50', subject: 'IoT Systems', teacherId: 'TCH-03', teacherName: 'Ms. Neha Chatterjee', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 2, startTime: '09:55', endTime: '10:45', subject: 'Applied Mechanics', teacherId: 'TCH-01', teacherName: 'Dr. Kavita Subramanian', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
    { periodNumber: 3, startTime: '10:45', endTime: '11:05', subject: 'Morning Break', teacherId: 'BREAK', teacherName: 'Break Period', className: '10-A', isBreak: true, gracePeriodMinutes: 0 },
    { periodNumber: 4, startTime: '11:05', endTime: '12:00', subject: 'Mathematics', teacherId: 'TCH-02', teacherName: 'Prof. Rajeev Malhotra', className: '10-A', isBreak: false, gracePeriodMinutes: 5 },
  ],
};

export async function seedRoom101Database(db: Firestore): Promise<void> {
  const batch = writeBatch(db);

  for (const s of SEED_STUDENTS) {
    batch.set(doc(db, 'students', s.studentId), {
      studentId: s.studentId,
      name: s.name,
      className: s.className,
      rollNumber: s.rollNumber,
      qrPayload: `ROOM101:STUDENT:${s.studentId}`,
      classroomId: CLASSROOM_ID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const t of SEED_TEACHERS) {
    batch.set(doc(db, 'teachers', t.teacherId), {
      teacherId: t.teacherId,
      name: t.name,
      subjects: t.subjects,
      assignedClasses: t.assignedClasses,
      qrPayload: `ROOM101:TEACHER:${t.teacherId}`,
      classroomId: CLASSROOM_ID,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  (Object.keys(DAILY_TEMPLATE) as Weekday[]).forEach((day) => {
    DAILY_TEMPLATE[day].forEach((slot) => {
      const docId = `${day.toLowerCase()}_p${slot.periodNumber}`;
      batch.set(doc(db, 'timetable', docId), {
        dayOfWeek: day,
        periodNumber: slot.periodNumber,
        startTime: slot.startTime,
        endTime: slot.endTime,
        subject: slot.subject,
        teacherId: slot.teacherId,
        teacherName: slot.teacherName,
        className: slot.className,
        isBreak: slot.isBreak,
        gracePeriodMinutes: slot.gracePeriodMinutes,
        classroomId: CLASSROOM_ID,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    });
  });

  batch.set(doc(db, 'classroom_status', CLASSROOM_ID), {
    occupied: false,
    occupantCount: 0,
    teacherPresent: false,
    activeTeacherId: '',
    activeTeacherName: '',
    currentPeriodNumber: 0,
    classroomId: CLASSROOM_ID,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'automation_settings', CLASSROOM_ID), {
    automationEnabled: true,
    lightsState: false,
    lightsMode: 'auto',
    lightsEntryAuto: true,
    fanState: false,
    fanMode: 'auto',
    fanEntryAuto: true,
    fanTempAuto: true,
    fanOnTemp: 25,
    acState: false,
    acMode: 'auto',
    acOnTemp: 27,
    acOffTemp: 22,
    occupancyShutdownDelaySec: 120,
    manualOverrideDurationMin: 15,
    classroomId: CLASSROOM_ID,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'device_status', CLASSROOM_ID), {
    esp32Connected: false,
    lastSeen: '',
    lastError: 'Awaiting initial ESP32 telemetry or heartbeat packet.',
    firmwareVersion: 'Not reported',
    ipAddress: 'Unavailable',
    cameraBridgeConnected: false,
    cameraLastSeen: '',
    classroomId: CLASSROOM_ID,
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'settings', CLASSROOM_ID), {
    classroomName: 'ROOM 101',
    noiseThreshold: 70,
    noiseDurationSec: 15,
    teacherGracePeriodMin: 5,
    studentLateGraceMin: 10,
    principalAlertsEnabled: true,
    coordinatorAlertsEnabled: true,
    autoResolveTeacherAlerts: true,
    hardwareEndpointUrl: typeof window !== 'undefined' ? window.location.origin : '',
    classroomId: CLASSROOM_ID,
    updatedAt: serverTimestamp(),
  });

  await batch.commit();
}

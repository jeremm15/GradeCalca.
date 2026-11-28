export type UserRole = 'admin' | 'principal' | 'coordinator' | 'teacher';

export type NavSection =
  | 'overview'
  | 'attendance'
  | 'students'
  | 'teachers'
  | 'timetable'
  | 'automation'
  | 'environment'
  | 'notifications'
  | 'settings';

export type Weekday = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  teacherId?: string;
  classroomId: 'room_101';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StaffRoleEntry {
  uid: string;
  displayName: string;
  role: UserRole;
  teacherId?: string;
  classroomId: 'room_101';
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  studentId: string;
  name: string;
  className: string;
  rollNumber: string;
  qrPayload: string;
  classroomId: 'room_101';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Teacher {
  id: string;
  teacherId: string;
  name: string;
  subjects: string[];
  assignedClasses: string[];
  qrPayload: string;
  classroomId: 'room_101';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TimetablePeriod {
  id: string;
  dayOfWeek: Weekday;
  periodNumber: number;
  startTime: string;
  endTime: string;
  subject: string;
  teacherId: string;
  teacherName: string;
  className: string;
  isBreak: boolean;
  gracePeriodMinutes: number;
  classroomId: 'room_101';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AttendanceRecord {
  id: string;
  personType: 'student' | 'teacher';
  personId: string;
  personName: string;
  className: string;
  date: string;
  periodNumber: number;
  entryTime: string;
  status: 'present' | 'late';
  source: 'webcam' | 'python_bridge' | 'manual';
  recordedByUid: string;
  classroomId: 'room_101';
  createdAt?: unknown;
}

export interface ClassroomStatus {
  occupied: boolean;
  occupantCount: number;
  teacherPresent: boolean;
  activeTeacherId: string;
  activeTeacherName: string;
  currentPeriodNumber: number;
  lastEntryAt?: string;
  emptySince?: string;
  classroomId: 'room_101';
  updatedAt?: unknown;
}

export interface SensorReading {
  id: string;
  temperature: number;
  humidity: number;
  noiseLevel: number;
  noiseStatus: 'normal' | 'warning' | 'alert';
  deviceId: string;
  classroomId: 'room_101';
  recordedAt?: unknown;
  recordedAtMs?: number;
}

export interface AutomationSettings {
  automationEnabled: boolean;
  lightsState: boolean;
  lightsMode: 'auto' | 'manual';
  lightsEntryAuto: boolean;
  fanState: boolean;
  fanMode: 'auto' | 'manual';
  fanEntryAuto: boolean;
  fanTempAuto: boolean;
  fanOnTemp: number;
  acState: boolean;
  acMode: 'auto' | 'manual';
  acOnTemp: number;
  acOffTemp: number;
  occupancyShutdownDelaySec: number;
  manualOverrideDurationMin: number;
  manualOverrideUntil?: string;
  classroomId: 'room_101';
  updatedAt?: unknown;
}

export interface DeviceStatus {
  esp32Connected: boolean;
  lastSeen: string;
  lastError: string;
  firmwareVersion: string;
  ipAddress?: string;
  cameraBridgeConnected: boolean;
  cameraLastSeen?: string;
  classroomId: 'room_101';
  updatedAt?: unknown;
}

export interface NotificationItem {
  id: string;
  type: 'teacher_absence' | 'noise_alert';
  recipientRole: 'principal' | 'coordinator';
  title: string;
  message: string;
  dedupeKey: string;
  teacherId?: string;
  teacherName?: string;
  subject?: string;
  periodNumber?: number;
  expectedArrival?: string;
  overdueMinutes?: number;
  noiseLevel?: number;
  noiseStatus?: string;
  alertDurationSec?: number;
  status: 'unread' | 'read' | 'resolved';
  classroomId: 'room_101';
  createdAt?: unknown;
  resolvedAt?: string;
}

export interface RoomSettings {
  classroomName: string;
  noiseThreshold: number;
  noiseDurationSec: number;
  teacherGracePeriodMin: number;
  studentLateGraceMin: number;
  principalAlertsEnabled: boolean;
  coordinatorAlertsEnabled: boolean;
  autoResolveTeacherAlerts: boolean;
  hardwareEndpointUrl?: string;
  classroomId: 'room_101';
  updatedAt?: unknown;
}

export interface LiveHardwareBridgeStatus {
  esp32Connected: boolean;
  lastSeen: string | null;
  lastError: string;
  firmwareVersion: string;
  ipAddress: string;
  cameraBridgeConnected: boolean;
  cameraLastSeen: string | null;
  latestReading: {
    temperature: number;
    humidity: number;
    noiseLevel: number;
    deviceId: string;
    recordedAt: string;
  } | null;
  pendingCommands: {
    automationEnabled: boolean;
    lightsState: boolean;
    lightsMode: 'auto' | 'manual';
    fanState: boolean;
    fanMode: 'auto' | 'manual';
    acState: boolean;
    acMode: 'auto' | 'manual';
    updatedAt: string;
  };
}

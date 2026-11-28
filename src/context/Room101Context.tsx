import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  CLASSROOM_ID,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testConnection,
} from '../lib/firebase';
import { seedRoom101Database } from '../lib/seedData';
import {
  formatDateISO,
  formatTime24,
  parseQrIdentifier,
  resolveCurrentPeriod,
  sanitizeDocId,
  timeToMinutes,
} from '../lib/timeUtils';
import type {
  AttendanceRecord,
  AutomationSettings,
  ClassroomStatus,
  DeviceStatus,
  LiveHardwareBridgeStatus,
  NavSection,
  NotificationItem,
  RoomSettings,
  SensorReading,
  StaffRoleEntry,
  Student,
  Teacher,
  TimetablePeriod,
  UserProfile,
  UserRole,
} from '../types/room101';

interface ScanResult {
  ok: boolean;
  duplicate?: boolean;
  personType?: 'student' | 'teacher';
  personId?: string;
  personName?: string;
  status?: 'present' | 'late';
  entryTime?: string;
  message: string;
}

interface Room101ContextValue {
  user: User | null;
  authReady: boolean;
  authError: string | null;
  profile: UserProfile | null;
  realRole: UserRole;
  activeRole: UserRole;
  setPreviewRole: (role: UserRole | null) => void;
  previewRole: UserRole | null;
  activeSection: NavSection;
  setActiveSection: (s: NavSection) => void;
  signInWithGoogle: () => Promise<void>;
  logout: () => Promise<void>;

  now: Date;
  todayDate: string;
  currentPeriod: TimetablePeriod | null;

  students: Student[];
  teachers: Teacher[];
  timetable: TimetablePeriod[];
  attendance: AttendanceRecord[];
  classroomStatus: ClassroomStatus;
  sensorData: SensorReading[];
  latestSensor: SensorReading | null;
  automation: AutomationSettings;
  deviceStatus: DeviceStatus;
  hardwareBridge: LiveHardwareBridgeStatus;
  notifications: NotificationItem[];
  settings: RoomSettings;
  staffRoles: StaffRoleEntry[];
  dataLoading: boolean;
  seeding: boolean;

  addStudent: (input: { studentId: string; name: string; className: string; rollNumber: string }) => Promise<void>;
  updateStudent: (studentId: string, input: { name: string; className: string; rollNumber: string }) => Promise<void>;
  deleteStudent: (studentId: string) => Promise<void>;

  addTeacher: (input: { teacherId: string; name: string; subjects: string[]; assignedClasses: string[] }) => Promise<void>;
  updateTeacher: (teacherId: string, input: { name: string; subjects: string[]; assignedClasses: string[] }) => Promise<void>;
  deleteTeacher: (teacherId: string) => Promise<void>;

  saveTimetablePeriod: (input: Omit<TimetablePeriod, 'id' | 'classroomId' | 'createdAt' | 'updatedAt'>, existingId?: string) => Promise<void>;
  deleteTimetablePeriod: (periodId: string) => Promise<void>;

  recordQrAttendance: (rawQr: string, source?: 'webcam' | 'python_bridge' | 'manual') => Promise<ScanResult>;
  updateAutomation: (patch: Partial<AutomationSettings>, isManualToggle?: boolean) => Promise<void>;
  updateSettings: (patch: Partial<RoomSettings>) => Promise<void>;
  updateNotificationStatus: (id: string, status: 'read' | 'resolved') => Promise<void>;
  updateStaffRole: (targetUid: string, role: UserRole) => Promise<void>;
  reseedAcademicData: () => Promise<void>;
  setClassroomOccupied: (occupied: boolean) => Promise<void>;
  pendingScannerStart: boolean;
  requestStartAttendance: () => void;
  clearPendingScannerStart: () => void;
  refreshEnvironmentData: () => Promise<{ esp32Connected: boolean; message: string }>;
}

const DEFAULT_CLASSROOM_STATUS: ClassroomStatus = {
  occupied: false,
  occupantCount: 0,
  teacherPresent: false,
  activeTeacherId: '',
  activeTeacherName: '',
  currentPeriodNumber: 0,
  classroomId: CLASSROOM_ID,
};

const DEFAULT_AUTOMATION: AutomationSettings = {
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
};

const DEFAULT_DEVICE_STATUS: DeviceStatus = {
  esp32Connected: false,
  lastSeen: '',
  lastError: 'Awaiting initial ESP32 telemetry or heartbeat packet.',
  firmwareVersion: 'Not reported',
  ipAddress: 'Unavailable',
  cameraBridgeConnected: false,
  cameraLastSeen: '',
  classroomId: CLASSROOM_ID,
};

const DEFAULT_BRIDGE_STATUS: LiveHardwareBridgeStatus = {
  esp32Connected: false,
  lastSeen: null,
  lastError: 'Awaiting initial ESP32 telemetry or heartbeat packet.',
  firmwareVersion: 'Not reported',
  ipAddress: 'Unavailable',
  cameraBridgeConnected: false,
  cameraLastSeen: null,
  latestReading: null,
  pendingCommands: {
    automationEnabled: true,
    lightsState: false,
    lightsMode: 'auto',
    fanState: false,
    fanMode: 'auto',
    acState: false,
    acMode: 'auto',
    updatedAt: new Date().toISOString(),
  },
};

const DEFAULT_SETTINGS: RoomSettings = {
  classroomName: 'ROOM 101',
  noiseThreshold: 70,
  noiseDurationSec: 15,
  teacherGracePeriodMin: 5,
  studentLateGraceMin: 10,
  principalAlertsEnabled: true,
  coordinatorAlertsEnabled: true,
  autoResolveTeacherAlerts: true,
  hardwareEndpointUrl: '',
  classroomId: CLASSROOM_ID,
};

const Room101Context = createContext<Room101ContextValue | null>(null);

export function Room101Provider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [previewRole, setPreviewRole] = useState<UserRole | null>(null);
  const [activeSection, setActiveSection] = useState<NavSection>('overview');

  const [now, setNow] = useState<Date>(() => new Date());
  const [students, setStudents] = useState<Student[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [timetable, setTimetable] = useState<TimetablePeriod[]>([]);
  const [attendance, setAttendance] = useState<AttendanceRecord[]>([]);
  const [classroomStatus, setClassroomStatus] = useState<ClassroomStatus>(DEFAULT_CLASSROOM_STATUS);
  const [sensorData, setSensorData] = useState<SensorReading[]>([]);
  const [automation, setAutomation] = useState<AutomationSettings>(DEFAULT_AUTOMATION);
  const [deviceStatus, setDeviceStatus] = useState<DeviceStatus>(DEFAULT_DEVICE_STATUS);
  const [hardwareBridge, setHardwareBridge] = useState<LiveHardwareBridgeStatus>(DEFAULT_BRIDGE_STATUS);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [settings, setSettings] = useState<RoomSettings>(DEFAULT_SETTINGS);
  const [staffRoles, setStaffRoles] = useState<StaffRoleEntry[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [seeding, setSeeding] = useState(false);
  const [pendingScannerStart, setPendingScannerStart] = useState(false);

  const seedAttemptedRef = useRef(false);
  const noiseElevatedSinceRef = useRef<number | null>(null);
  const lastTelemetrySaveMsRef = useRef<number>(0);

  // 1-second live clock
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // Boot Firestore connection check
  useEffect(() => {
    void testConnection();
  }, []);

  // Auth listener & user profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      setAuthError(null);
      if (!firebaseUser) {
        setProfile(null);
        setAuthReady(true);
        setDataLoading(false);
        return;
      }

      try {
        const userRef = doc(db, 'users', firebaseUser.uid);
        const staffRef = doc(db, 'staff_roles', firebaseUser.uid);
        const userSnap = await getDoc(userRef);
        const isOwnerAdmin =
          firebaseUser.email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase() &&
          firebaseUser.emailVerified;

        if (!userSnap.exists()) {
          const initialRole: UserRole = isOwnerAdmin ? 'admin' : 'teacher';
          const displayName = firebaseUser.displayName || firebaseUser.email?.split('@')[0] || 'Room 101 User';
          const newProfile: UserProfile = {
            uid: firebaseUser.uid,
            email: firebaseUser.email || '',
            displayName,
            role: initialRole,
            classroomId: CLASSROOM_ID,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(userRef, newProfile);
          await setDoc(staffRef, {
            uid: firebaseUser.uid,
            displayName,
            role: initialRole,
            classroomId: CLASSROOM_ID,
            updatedAt: serverTimestamp(),
          });
          if (isOwnerAdmin) {
            await setDoc(doc(db, 'admins', firebaseUser.uid), {
              uid: firebaseUser.uid,
              grantedBy: 'system_bootstrap',
              createdAt: serverTimestamp(),
            });
          }
          setProfile({ ...newProfile, role: initialRole });
        } else {
          const existingProfile = userSnap.data() as UserProfile;
          const staffSnap = await getDoc(staffRef);
          const resolvedRole = staffSnap.exists()
            ? ((staffSnap.data() as StaffRoleEntry).role || existingProfile.role)
            : existingProfile.role;
          setProfile({ ...existingProfile, role: resolvedRole });
        }
      } catch (err) {
        console.error('Error initializing user profile:', err);
        setAuthError(err instanceof Error ? err.message : 'Failed to initialize user session.');
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, []);

  const realRole: UserRole = profile?.role || 'teacher';
  const activeRole: UserRole = realRole === 'admin' && previewRole ? previewRole : realRole;

  const signInWithGoogle = useCallback(async () => {
    setAuthError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google Sign-In failed.');
    }
  }, []);

  const logout = useCallback(async () => {
    setPreviewRole(null);
    await signOut(auth);
  }, []);

  // Real-time Firestore subscriptions (only when authenticated)
  useEffect(() => {
    if (!authReady || !user) return;
    setDataLoading(true);

    const q = (colName: string) =>
      query(collection(db, colName), where('classroomId', '==', CLASSROOM_ID));

    let studentsLoaded = false;
    let teachersLoaded = false;
    let timetableLoaded = false;
    let currentCounts = { students: 0, teachers: 0, timetable: 0 };

    const maybeAutoSeed = async () => {
      if (
        !seedAttemptedRef.current &&
        realRole === 'admin' &&
        studentsLoaded &&
        teachersLoaded &&
        timetableLoaded &&
        currentCounts.students === 0 &&
        currentCounts.teachers === 0 &&
        currentCounts.timetable === 0
      ) {
        seedAttemptedRef.current = true;
        setSeeding(true);
        try {
          await seedRoom101Database(db);
        } catch (err) {
          console.error('Auto-seed failed:', err);
        } finally {
          setSeeding(false);
        }
      }
      if (studentsLoaded && teachersLoaded && timetableLoaded) {
        setDataLoading(false);
      }
    };

    const unsubs = [
      onSnapshot(
        q('students'),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Student, 'id'>) }))
            .sort((a, b) => a.studentId.localeCompare(b.studentId));
          setStudents(items);
          studentsLoaded = true;
          currentCounts.students = items.length;
          void maybeAutoSeed();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'students')
      ),
      onSnapshot(
        q('teachers'),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<Teacher, 'id'>) }))
            .sort((a, b) => a.teacherId.localeCompare(b.teacherId));
          setTeachers(items);
          teachersLoaded = true;
          currentCounts.teachers = items.length;
          void maybeAutoSeed();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'teachers')
      ),
      onSnapshot(
        q('timetable'),
        (snap) => {
          const items = snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TimetablePeriod, 'id'>),
          }));
          setTimetable(items);
          timetableLoaded = true;
          currentCounts.timetable = items.length;
          void maybeAutoSeed();
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'timetable')
      ),
      onSnapshot(
        q('attendance'),
        (snap) => {
          const items = snap.docs
            .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceRecord, 'id'>) }))
            .sort((a, b) => `${b.date} ${b.entryTime}`.localeCompare(`${a.date} ${a.entryTime}`));
          setAttendance(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'attendance')
      ),
      onSnapshot(
        doc(db, 'classroom_status', CLASSROOM_ID),
        (snap) => {
          if (snap.exists()) {
            setClassroomStatus(snap.data() as ClassroomStatus);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'classroom_status/room_101')
      ),
      onSnapshot(
        q('sensor_data'),
        (snap) => {
          const items = snap.docs
            .map((d) => {
              const data = d.data() as Omit<SensorReading, 'id'> & {
                recordedAt?: { toMillis?: () => number };
              };
              const ms =
                data.recordedAt && typeof data.recordedAt.toMillis === 'function'
                  ? data.recordedAt.toMillis()
                  : Date.now();
              return { id: d.id, ...data, recordedAtMs: ms };
            })
            .sort((a, b) => (a.recordedAtMs || 0) - (b.recordedAtMs || 0));
          setSensorData(items.slice(-60));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'sensor_data')
      ),
      onSnapshot(
        doc(db, 'automation_settings', CLASSROOM_ID),
        (snap) => {
          if (snap.exists()) {
            setAutomation(snap.data() as AutomationSettings);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'automation_settings/room_101')
      ),
      onSnapshot(
        doc(db, 'device_status', CLASSROOM_ID),
        (snap) => {
          if (snap.exists()) {
            setDeviceStatus(snap.data() as DeviceStatus);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'device_status/room_101')
      ),
      onSnapshot(
        q('notifications'),
        (snap) => {
          const items = snap.docs
            .map((d) => {
              const data = d.data() as Omit<NotificationItem, 'id'> & {
                createdAt?: { toMillis?: () => number };
              };
              return { id: d.id, ...data };
            })
            .sort((a, b) => {
              const ams =
                a.createdAt && typeof (a.createdAt as { toMillis?: () => number }).toMillis === 'function'
                  ? (a.createdAt as { toMillis: () => number }).toMillis()
                  : 0;
              const bms =
                b.createdAt && typeof (b.createdAt as { toMillis?: () => number }).toMillis === 'function'
                  ? (b.createdAt as { toMillis: () => number }).toMillis()
                  : 0;
              return bms - ams;
            });
          setNotifications(items);
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
      ),
      onSnapshot(
        doc(db, 'settings', CLASSROOM_ID),
        (snap) => {
          if (snap.exists()) {
            setSettings(snap.data() as RoomSettings);
          }
        },
        (err) => handleFirestoreError(err, OperationType.GET, 'settings/room_101')
      ),
      onSnapshot(
        q('staff_roles'),
        (snap) => {
          setStaffRoles(snap.docs.map((d) => d.data() as StaffRoleEntry));
        },
        (err) => handleFirestoreError(err, OperationType.LIST, 'staff_roles')
      ),
    ];

    return () => {
      unsubs.forEach((u) => u());
    };
  }, [authReady, user, realRole]);

  // Sync desired relay commands to Express hardware bridge whenever automation settings change
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        if (cancelled) return;
        await fetch('/api/hardware/commands/sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            automationEnabled: automation.automationEnabled,
            lightsState: automation.lightsState,
            lightsMode: automation.lightsMode,
            fanState: automation.fanState,
            fanMode: automation.fanMode,
            acState: automation.acState,
            acMode: automation.acMode,
          }),
        });
      } catch {
        // Bridge sync fails silently if offline
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [
    user,
    automation.automationEnabled,
    automation.lightsState,
    automation.lightsMode,
    automation.fanState,
    automation.fanMode,
    automation.acState,
    automation.acMode,
  ]);

  const todayDate = formatDateISO(now);
  const currentPeriod = useMemo(() => resolveCurrentPeriod(timetable, now), [timetable, now]);

  // Helper: sync automation settings
  const updateAutomation = useCallback(
    async (patch: Partial<AutomationSettings>, isManualToggle = false) => {
      if (!user) return;
      const merged: AutomationSettings = {
        ...automation,
        ...patch,
        classroomId: CLASSROOM_ID,
      };
      if (isManualToggle) {
        const until = new Date(Date.now() + merged.manualOverrideDurationMin * 60_000).toISOString();
        merged.manualOverrideUntil = until;
      }

      const payload: Record<string, unknown> = {
        automationEnabled: merged.automationEnabled,
        lightsState: merged.lightsState,
        lightsMode: merged.lightsMode,
        lightsEntryAuto: merged.lightsEntryAuto,
        fanState: merged.fanState,
        fanMode: merged.fanMode,
        fanEntryAuto: merged.fanEntryAuto,
        fanTempAuto: merged.fanTempAuto,
        fanOnTemp: Number(merged.fanOnTemp),
        acState: merged.acState,
        acMode: merged.acMode,
        acOnTemp: Number(merged.acOnTemp),
        acOffTemp: Number(merged.acOffTemp),
        occupancyShutdownDelaySec: Number(merged.occupancyShutdownDelaySec),
        manualOverrideDurationMin: Number(merged.manualOverrideDurationMin),
        classroomId: CLASSROOM_ID,
        updatedAt: serverTimestamp(),
      };
      if (merged.manualOverrideUntil) {
        payload.manualOverrideUntil = merged.manualOverrideUntil;
      }

      try {
        await setDoc(doc(db, 'automation_settings', CLASSROOM_ID), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'automation_settings/room_101');
      }
    },
    [user, automation]
  );

  // Record QR attendance (both webcam & Python bridge)
  const recordQrAttendance = useCallback(
    async (rawQr: string, source: 'webcam' | 'python_bridge' | 'manual' = 'webcam'): Promise<ScanResult> => {
      if (!user) {
        return { ok: false, message: 'Authentication required to record attendance.' };
      }
      const parsed = parseQrIdentifier(rawQr);
      const idUpper = parsed.personId.toUpperCase();

      const matchedStudent =
        parsed.personType !== 'teacher'
          ? students.find(
              (s) => s.studentId.toUpperCase() === idUpper || s.qrPayload === rawQr.trim()
            )
          : undefined;

      const matchedTeacher =
        !matchedStudent && parsed.personType !== 'student'
          ? teachers.find(
              (t) => t.teacherId.toUpperCase() === idUpper || t.qrPayload === rawQr.trim()
            )
          : undefined;

      if (!matchedStudent && !matchedTeacher) {
        return { ok: false, message: `Unrecognized QR ID: "${rawQr.trim()}"` };
      }

      const personType: 'student' | 'teacher' = matchedStudent ? 'student' : 'teacher';
      const personId = matchedStudent ? matchedStudent.studentId : matchedTeacher!.teacherId;
      const personName = matchedStudent ? matchedStudent.name : matchedTeacher!.name;
      const className = matchedStudent
        ? matchedStudent.className
        : currentPeriod?.className || matchedTeacher!.assignedClasses[0] || '10-A';

      const periodNumber = currentPeriod?.periodNumber ?? 0;
      const docId = sanitizeDocId(`${todayDate}_p${periodNumber}_${personType}_${personId}`);

      const duplicate = attendance.find(
        (a) =>
          a.date === todayDate &&
          a.periodNumber === periodNumber &&
          a.personType === personType &&
          a.personId === personId
      );

      if (duplicate) {
        return {
          ok: false,
          duplicate: true,
          personType,
          personId,
          personName,
          status: duplicate.status,
          entryTime: duplicate.entryTime,
          message: `Duplicate prevented: ${personName} (${personId}) already recorded at ${duplicate.entryTime}.`,
        };
      }

      const scanNow = new Date();
      const entryTime = formatTime24(scanNow);
      let status: 'present' | 'late' = 'present';

      if (currentPeriod && !currentPeriod.isBreak) {
        const startMin = timeToMinutes(currentPeriod.startTime);
        const graceMin =
          personType === 'teacher'
            ? currentPeriod.gracePeriodMinutes ?? settings.teacherGracePeriodMin
            : settings.studentLateGraceMin;
        const nowMin = scanNow.getHours() * 60 + scanNow.getMinutes();
        if (nowMin > startMin + graceMin) {
          status = 'late';
        }
      }

      try {
        await setDoc(doc(db, 'attendance', docId), {
          personType,
          personId,
          personName,
          className,
          date: todayDate,
          periodNumber,
          entryTime,
          status,
          source,
          recordedByUid: user.uid,
          classroomId: CLASSROOM_ID,
          createdAt: serverTimestamp(),
        });

        // Update classroom occupancy & teacher status
        const todayPresentStudents = new Set(
          attendance
            .filter((a) => a.date === todayDate && a.personType === 'student')
            .map((a) => a.personId)
        );
        if (personType === 'student') todayPresentStudents.add(personId);

        const nextOccupantCount = Math.max(
          classroomStatus.occupantCount || 0,
          todayPresentStudents.size + (personType === 'teacher' || classroomStatus.teacherPresent ? 1 : 0)
        );

        const wasOccupied = classroomStatus.occupied;
        await setDoc(doc(db, 'classroom_status', CLASSROOM_ID), {
          occupied: true,
          occupantCount: Math.max(1, nextOccupantCount),
          teacherPresent: personType === 'teacher' ? true : classroomStatus.teacherPresent,
          activeTeacherId: personType === 'teacher' ? personId : classroomStatus.activeTeacherId,
          activeTeacherName: personType === 'teacher' ? personName : classroomStatus.activeTeacherName,
          currentPeriodNumber: periodNumber,
          lastEntryAt: scanNow.toISOString(),
          classroomId: CLASSROOM_ID,
          updatedAt: serverTimestamp(),
        });

        // Entry-based classroom automation when first person enters
        if (!wasOccupied && automation.automationEnabled) {
          const autoPatch: Partial<AutomationSettings> = {};
          if (automation.lightsMode === 'auto' && automation.lightsEntryAuto && !automation.lightsState) {
            autoPatch.lightsState = true;
          }
          if (automation.fanMode === 'auto' && automation.fanEntryAuto && !automation.fanState) {
            autoPatch.fanState = true;
          }
          if (Object.keys(autoPatch).length > 0) {
            await updateAutomation(autoPatch, false);
          }
        }

        // Auto-resolve any open teacher absence alert when the teacher checks in
        if (personType === 'teacher' && settings.autoResolveTeacherAlerts) {
          const openAlerts = notifications.filter(
            (n) =>
              n.type === 'teacher_absence' &&
              n.teacherId === personId &&
              n.status !== 'resolved'
          );
          for (const alert of openAlerts) {
            await updateDoc(doc(db, 'notifications', alert.id), {
              status: 'resolved',
              resolvedAt: scanNow.toISOString(),
            });
          }
        }

        return {
          ok: true,
          personType,
          personId,
          personName,
          status,
          entryTime,
          message: `${personName} (${personId}) marked ${status.toUpperCase()} at ${entryTime}.`,
        };
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `attendance/${docId}`);
      }
    },
    [
      user,
      students,
      teachers,
      currentPeriod,
      todayDate,
      attendance,
      settings,
      classroomStatus,
      automation,
      notifications,
      updateAutomation,
    ]
  );

  // Keep refs for SSE callback access without re-subscribing SSE
  const recordQrRef = useRef(recordQrAttendance);
  recordQrRef.current = recordQrAttendance;
  const settingsRef = useRef(settings);
  settingsRef.current = settings;
  const roleRef = useRef(realRole);
  roleRef.current = realRole;

  // Connect to Express SSE Hardware Stream
  useEffect(() => {
    if (!user) return;
    const es = new EventSource('/api/hardware/stream');

    es.addEventListener('status', (e) => {
      try {
        const status = JSON.parse((e as MessageEvent).data) as LiveHardwareBridgeStatus;
        setHardwareBridge(status);

        if (roleRef.current === 'admin' || roleRef.current === 'coordinator') {
          void setDoc(doc(db, 'device_status', CLASSROOM_ID), {
            esp32Connected: Boolean(status.esp32Connected),
            lastSeen: status.lastSeen || '',
            lastError: status.lastError || '',
            firmwareVersion: status.firmwareVersion || 'Not reported',
            ipAddress: status.ipAddress || 'Unavailable',
            cameraBridgeConnected: Boolean(status.cameraBridgeConnected),
            cameraLastSeen: status.cameraLastSeen || '',
            classroomId: CLASSROOM_ID,
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch {
        // ignore parse errors
      }
    });

    es.addEventListener('telemetry', (e) => {
      try {
        const packet = JSON.parse((e as MessageEvent).data) as {
          temperature: number;
          humidity: number;
          noiseLevel: number;
          deviceId: string;
          recordedAt: string;
        };

        const nowMs = Date.now();
        const threshold = settingsRef.current.noiseThreshold;
        const noiseStatus: 'normal' | 'warning' | 'alert' =
          packet.noiseLevel > threshold + 10
            ? 'alert'
            : packet.noiseLevel > threshold
            ? 'warning'
            : 'normal';

        if (
          (roleRef.current === 'admin' || roleRef.current === 'coordinator') &&
          nowMs - lastTelemetrySaveMsRef.current >= 4000
        ) {
          lastTelemetrySaveMsRef.current = nowMs;
          const readingId = sanitizeDocId(`esp32_${nowMs}`);
          void setDoc(doc(db, 'sensor_data', readingId), {
            temperature: packet.temperature,
            humidity: packet.humidity,
            noiseLevel: packet.noiseLevel,
            noiseStatus,
            deviceId: packet.deviceId || 'esp32-room101',
            classroomId: CLASSROOM_ID,
            recordedAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch {
        // ignore
      }
    });

    es.addEventListener('qr_scan', (e) => {
      try {
        const scan = JSON.parse((e as MessageEvent).data) as {
          qrPayload?: string;
          personId?: string;
        };
        const raw = scan.qrPayload || scan.personId || '';
        if (raw) {
          void recordQrRef.current(raw, 'python_bridge');
        }
      } catch {
        // ignore
      }
    });

    return () => {
      es.close();
    };
  }, [user]);

  // Evaluate Principal teacher absence alerts, Coordinator sustained noise alerts, & automated HVAC/lights
  useEffect(() => {
    if (!user || !authReady) return;
    if (realRole !== 'admin' && realRole !== 'principal' && realRole !== 'coordinator') return;

    // 1. Teacher Absence Alert Check (Principal)
    if (settings.principalAlertsEnabled && currentPeriod && !currentPeriod.isBreak && currentPeriod.teacherId !== 'BREAK') {
      const startMin = timeToMinutes(currentPeriod.startTime);
      const grace = currentPeriod.gracePeriodMinutes ?? settings.teacherGracePeriodMin;
      const nowMin = now.getHours() * 60 + now.getMinutes();

      if (nowMin >= startMin + grace) {
        const checkedIn = attendance.some(
          (a) =>
            a.date === todayDate &&
            a.personType === 'teacher' &&
            a.personId === currentPeriod.teacherId &&
            a.periodNumber === currentPeriod.periodNumber
        );
        const dedupeKey = `teacher_absence_${todayDate}_p${currentPeriod.periodNumber}_${currentPeriod.teacherId}`;
        const existingNotif = notifications.find((n) => n.dedupeKey === dedupeKey);

        if (!checkedIn && !existingNotif) {
          const overdue = Math.max(1, nowMin - (startMin + grace));
          const notifId = sanitizeDocId(dedupeKey);
          void setDoc(doc(db, 'notifications', notifId), {
            type: 'teacher_absence',
            recipientRole: 'principal',
            title: `Teacher Absence: ${currentPeriod.teacherName}`,
            message: `${currentPeriod.teacherName} has not checked in for Period ${currentPeriod.periodNumber} (${currentPeriod.subject}, ${currentPeriod.className}).`,
            dedupeKey,
            teacherId: currentPeriod.teacherId,
            teacherName: currentPeriod.teacherName,
            subject: currentPeriod.subject,
            periodNumber: currentPeriod.periodNumber,
            expectedArrival: currentPeriod.startTime,
            overdueMinutes: overdue,
            status: 'unread',
            classroomId: CLASSROOM_ID,
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      }
    }

    // 2. Sustained Noise Alert Check (Coordinator) - strictly from real connected ESP32 readings
    if (hardwareBridge.esp32Connected && hardwareBridge.latestReading && settings.coordinatorAlertsEnabled) {
      const noise = hardwareBridge.latestReading.noiseLevel;
      if (noise > settings.noiseThreshold) {
        if (!noiseElevatedSinceRef.current) {
          noiseElevatedSinceRef.current = Date.now();
        }
        const elapsedSec = Math.floor((Date.now() - noiseElevatedSinceRef.current) / 1000);
        if (elapsedSec >= settings.noiseDurationSec) {
          const minuteBucket = formatTime24(now).replace(':', '');
          const dedupeKey = `noise_alert_${todayDate}_${minuteBucket.slice(0, 3)}`;
          const existingNoise = notifications.find(
            (n) => n.dedupeKey === dedupeKey && n.status !== 'resolved'
          );
          if (!existingNoise) {
            const notifId = sanitizeDocId(`noise_${Date.now()}`);
            void setDoc(doc(db, 'notifications', notifId), {
              type: 'noise_alert',
              recipientRole: 'coordinator',
              title: `Sustained High Noise in ${settings.classroomName}`,
              message: `Classroom sound level stayed at ${noise} dB (threshold ${settings.noiseThreshold} dB) for ${elapsedSec}s.`,
              dedupeKey,
              noiseLevel: noise,
              noiseStatus: 'alert',
              alertDurationSec: elapsedSec,
              status: 'unread',
              classroomId: CLASSROOM_ID,
              createdAt: serverTimestamp(),
            }).catch(() => {});
          }
        }
      } else {
        noiseElevatedSinceRef.current = null;
      }
    } else {
      noiseElevatedSinceRef.current = null;
    }

    // 3. Automation rules (Thermal AC/Fan & Empty-room Shutdown Delay)
    if (automation.automationEnabled && (realRole === 'admin' || realRole === 'coordinator')) {
      const overrideActive =
        Boolean(automation.manualOverrideUntil) &&
        new Date(automation.manualOverrideUntil!).getTime() > Date.now();

      if (!overrideActive) {
        const patch: Partial<AutomationSettings> = {};

        // Thermal automation only runs when real ESP32 telemetry is connected
        if (hardwareBridge.esp32Connected && hardwareBridge.latestReading) {
          const temp = hardwareBridge.latestReading.temperature;
          if (automation.acMode === 'auto') {
            if (temp > automation.acOnTemp && !automation.acState) {
              patch.acState = true;
            } else if (temp < automation.acOffTemp && automation.acState) {
              patch.acState = false;
            }
          }
          if (automation.fanMode === 'auto' && automation.fanTempAuto && classroomStatus.occupied) {
            if (temp >= automation.fanOnTemp && !automation.fanState) {
              patch.fanState = true;
            }
          }
        }

        // Empty classroom shutdown delay
        if (!classroomStatus.occupied && classroomStatus.emptySince) {
          const emptyElapsedSec = (Date.now() - new Date(classroomStatus.emptySince).getTime()) / 1000;
          if (emptyElapsedSec >= automation.occupancyShutdownDelaySec) {
            if (automation.lightsMode === 'auto' && automation.lightsState) {
              patch.lightsState = false;
            }
            if (automation.fanMode === 'auto' && automation.fanState) {
              patch.fanState = false;
            }
          }
        }

        if (Object.keys(patch).length > 0) {
          void updateAutomation(patch, false);
        }
      }
    }
  }, [
    user,
    authReady,
    realRole,
    now,
    todayDate,
    currentPeriod,
    attendance,
    notifications,
    settings,
    hardwareBridge,
    automation,
    classroomStatus,
    updateAutomation,
  ]);

  const latestSensor: SensorReading | null = useMemo(() => {
    if (!hardwareBridge.esp32Connected) return null;
    if (hardwareBridge.latestReading) {
      const noise = hardwareBridge.latestReading.noiseLevel;
      const noiseStatus: 'normal' | 'warning' | 'alert' =
        noise > settings.noiseThreshold + 10
          ? 'alert'
          : noise > settings.noiseThreshold
          ? 'warning'
          : 'normal';
      return {
        id: 'live',
        temperature: hardwareBridge.latestReading.temperature,
        humidity: hardwareBridge.latestReading.humidity,
        noiseLevel: noise,
        noiseStatus,
        deviceId: hardwareBridge.latestReading.deviceId,
        classroomId: CLASSROOM_ID,
        recordedAtMs: new Date(hardwareBridge.latestReading.recordedAt).getTime(),
      };
    }
    return sensorData.length > 0 ? sensorData[sensorData.length - 1] : null;
  }, [hardwareBridge, sensorData, settings.noiseThreshold]);

  // CRUD Actions
  const addStudent = useCallback(
    async (input: { studentId: string; name: string; className: string; rollNumber: string }) => {
      const id = sanitizeDocId(input.studentId.trim().toUpperCase());
      try {
        await setDoc(doc(db, 'students', id), {
          studentId: id,
          name: input.name.trim(),
          className: input.className.trim(),
          rollNumber: input.rollNumber.trim(),
          qrPayload: `ROOM101:STUDENT:${id}`,
          classroomId: CLASSROOM_ID,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `students/${id}`);
      }
    },
    []
  );

  const updateStudent = useCallback(
    async (studentId: string, input: { name: string; className: string; rollNumber: string }) => {
      try {
        await updateDoc(doc(db, 'students', studentId), {
          name: input.name.trim(),
          className: input.className.trim(),
          rollNumber: input.rollNumber.trim(),
          qrPayload: `ROOM101:STUDENT:${studentId}`,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `students/${studentId}`);
      }
    },
    []
  );

  const deleteStudent = useCallback(async (studentId: string) => {
    try {
      await deleteDoc(doc(db, 'students', studentId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `students/${studentId}`);
    }
  }, []);

  const addTeacher = useCallback(
    async (input: { teacherId: string; name: string; subjects: string[]; assignedClasses: string[] }) => {
      const id = sanitizeDocId(input.teacherId.trim().toUpperCase());
      try {
        await setDoc(doc(db, 'teachers', id), {
          teacherId: id,
          name: input.name.trim(),
          subjects: input.subjects.slice(0, 10),
          assignedClasses: input.assignedClasses.slice(0, 10),
          qrPayload: `ROOM101:TEACHER:${id}`,
          classroomId: CLASSROOM_ID,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `teachers/${id}`);
      }
    },
    []
  );

  const updateTeacher = useCallback(
    async (teacherId: string, input: { name: string; subjects: string[]; assignedClasses: string[] }) => {
      try {
        await updateDoc(doc(db, 'teachers', teacherId), {
          name: input.name.trim(),
          subjects: input.subjects.slice(0, 10),
          assignedClasses: input.assignedClasses.slice(0, 10),
          qrPayload: `ROOM101:TEACHER:${teacherId}`,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `teachers/${teacherId}`);
      }
    },
    []
  );

  const deleteTeacher = useCallback(async (teacherId: string) => {
    try {
      await deleteDoc(doc(db, 'teachers', teacherId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `teachers/${teacherId}`);
    }
  }, []);

  const saveTimetablePeriod = useCallback(
    async (
      input: Omit<TimetablePeriod, 'id' | 'classroomId' | 'createdAt' | 'updatedAt'>,
      existingId?: string
    ) => {
      const id = existingId
        ? sanitizeDocId(existingId)
        : sanitizeDocId(`${input.dayOfWeek.toLowerCase()}_p${input.periodNumber}_${Date.now()}`);
      try {
        if (existingId) {
          await updateDoc(doc(db, 'timetable', id), {
            dayOfWeek: input.dayOfWeek,
            periodNumber: Number(input.periodNumber),
            startTime: input.startTime,
            endTime: input.endTime,
            subject: input.subject.trim(),
            teacherId: input.teacherId,
            teacherName: input.teacherName,
            className: input.className.trim(),
            isBreak: Boolean(input.isBreak),
            gracePeriodMinutes: Number(input.gracePeriodMinutes),
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'timetable', id), {
            dayOfWeek: input.dayOfWeek,
            periodNumber: Number(input.periodNumber),
            startTime: input.startTime,
            endTime: input.endTime,
            subject: input.subject.trim(),
            teacherId: input.teacherId,
            teacherName: input.teacherName,
            className: input.className.trim(),
            isBreak: Boolean(input.isBreak),
            gracePeriodMinutes: Number(input.gracePeriodMinutes),
            classroomId: CLASSROOM_ID,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `timetable/${id}`);
      }
    },
    []
  );

  const deleteTimetablePeriod = useCallback(async (periodId: string) => {
    try {
      await deleteDoc(doc(db, 'timetable', periodId));
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `timetable/${periodId}`);
    }
  }, []);

  const updateSettings = useCallback(
    async (patch: Partial<RoomSettings>) => {
      const merged: RoomSettings = { ...settings, ...patch, classroomId: CLASSROOM_ID };
      try {
        await setDoc(doc(db, 'settings', CLASSROOM_ID), {
          classroomName: merged.classroomName.trim() || 'ROOM 101',
          noiseThreshold: Number(merged.noiseThreshold),
          noiseDurationSec: Number(merged.noiseDurationSec),
          teacherGracePeriodMin: Number(merged.teacherGracePeriodMin),
          studentLateGraceMin: Number(merged.studentLateGraceMin),
          principalAlertsEnabled: Boolean(merged.principalAlertsEnabled),
          coordinatorAlertsEnabled: Boolean(merged.coordinatorAlertsEnabled),
          autoResolveTeacherAlerts: Boolean(merged.autoResolveTeacherAlerts),
          hardwareEndpointUrl: merged.hardwareEndpointUrl || '',
          classroomId: CLASSROOM_ID,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'settings/room_101');
      }
    },
    [settings]
  );

  const updateNotificationStatus = useCallback(async (id: string, status: 'read' | 'resolved') => {
    try {
      const payload: Record<string, unknown> = { status };
      if (status === 'resolved') {
        payload.resolvedAt = new Date().toISOString();
      }
      await updateDoc(doc(db, 'notifications', id), payload);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `notifications/${id}`);
    }
  }, []);

  const updateStaffRole = useCallback(async (targetUid: string, role: UserRole) => {
    try {
      await updateDoc(doc(db, 'staff_roles', targetUid), {
        role,
        updatedAt: serverTimestamp(),
      });
      await updateDoc(doc(db, 'users', targetUid), {
        role,
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `staff_roles/${targetUid}`);
    }
  }, []);

  const reseedAcademicData = useCallback(async () => {
    setSeeding(true);
    try {
      await seedRoom101Database(db);
    } finally {
      setSeeding(false);
    }
  }, []);

  const setClassroomOccupied = useCallback(
    async (occupied: boolean) => {
      try {
        const nowIso = new Date().toISOString();
        const payload: Record<string, unknown> = {
          occupied,
          occupantCount: occupied ? Math.max(1, classroomStatus.occupantCount) : 0,
          teacherPresent: occupied ? classroomStatus.teacherPresent : false,
          activeTeacherId: occupied ? classroomStatus.activeTeacherId : '',
          activeTeacherName: occupied ? classroomStatus.activeTeacherName : '',
          currentPeriodNumber: currentPeriod?.periodNumber || 0,
          classroomId: CLASSROOM_ID,
          updatedAt: serverTimestamp(),
        };
        if (occupied) {
          payload.lastEntryAt = nowIso;
        } else {
          payload.emptySince = nowIso;
        }
        await setDoc(doc(db, 'classroom_status', CLASSROOM_ID), payload);

        if (occupied && automation.automationEnabled) {
          const autoPatch: Partial<AutomationSettings> = {};
          if (automation.lightsMode === 'auto' && automation.lightsEntryAuto) autoPatch.lightsState = true;
          if (automation.fanMode === 'auto' && automation.fanEntryAuto) autoPatch.fanState = true;
          if (Object.keys(autoPatch).length > 0) await updateAutomation(autoPatch, false);
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'classroom_status/room_101');
      }
    },
    [classroomStatus, currentPeriod, automation, updateAutomation]
  );

  const requestStartAttendance = useCallback(() => {
    setPendingScannerStart(true);
    setActiveSection('attendance');
  }, []);

  const clearPendingScannerStart = useCallback(() => {
    setPendingScannerStart(false);
  }, []);

  const refreshEnvironmentData = useCallback(async (): Promise<{
    esp32Connected: boolean;
    message: string;
  }> => {
    if (!user) {
      return { esp32Connected: false, message: 'Authentication required.' };
    }

    let latestStatus: LiveHardwareBridgeStatus = hardwareBridge;
    try {
      const res = await fetch('/api/hardware/status');
      if (res.ok) {
        latestStatus = (await res.json()) as LiveHardwareBridgeStatus;
        setHardwareBridge(latestStatus);
      }
    } catch {
      // Keep existing bridge state if local fetch fails
    }

    try {
      const deviceSnap = await getDocFromServer(doc(db, 'device_status', CLASSROOM_ID));
      if (deviceSnap.exists()) {
        setDeviceStatus(deviceSnap.data() as DeviceStatus);
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, 'device_status/room_101');
    }

    try {
      const sensorSnap = await getDocs(
        query(collection(db, 'sensor_data'), where('classroomId', '==', CLASSROOM_ID))
      );
      const items = sensorSnap.docs
        .map((d) => {
          const data = d.data() as Omit<SensorReading, 'id'> & {
            recordedAt?: { toMillis?: () => number };
          };
          const ms =
            data.recordedAt && typeof data.recordedAt.toMillis === 'function'
              ? data.recordedAt.toMillis()
              : Date.now();
          return { id: d.id, ...data, recordedAtMs: ms };
        })
        .sort((a, b) => (a.recordedAtMs || 0) - (b.recordedAtMs || 0));
      setSensorData(items.slice(-60));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, 'sensor_data');
    }

    return latestStatus.esp32Connected
      ? { esp32Connected: true, message: 'Environment telemetry refreshed.' }
      : { esp32Connected: false, message: 'Refreshed · ESP32 Disconnected.' };
  }, [user, hardwareBridge]);

  const value: Room101ContextValue = {
    user,
    authReady,
    authError,
    profile,
    realRole,
    activeRole,
    setPreviewRole,
    previewRole,
    activeSection,
    setActiveSection,
    signInWithGoogle,
    logout,
    now,
    todayDate,
    currentPeriod,
    students,
    teachers,
    timetable,
    attendance,
    classroomStatus,
    sensorData,
    latestSensor,
    automation,
    deviceStatus,
    hardwareBridge,
    notifications,
    settings,
    staffRoles,
    dataLoading,
    seeding,
    addStudent,
    updateStudent,
    deleteStudent,
    addTeacher,
    updateTeacher,
    deleteTeacher,
    saveTimetablePeriod,
    deleteTimetablePeriod,
    recordQrAttendance,
    updateAutomation,
    updateSettings,
    updateNotificationStatus,
    updateStaffRole,
    reseedAcademicData,
    setClassroomOccupied,
    pendingScannerStart,
    requestStartAttendance,
    clearPendingScannerStart,
    refreshEnvironmentData,
  };

  return <Room101Context.Provider value={value}>{children}</Room101Context.Provider>;
}

export function useRoom101() {
  const ctx = useContext(Room101Context);
  if (!ctx) throw new Error('useRoom101 must be used within Room101Provider');
  return ctx;
}

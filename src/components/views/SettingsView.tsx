import { useEffect, useState } from 'react';
import { Check, Cpu, Database, Save, Shield, Users } from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';
import type { UserRole } from '../../types/room101';

interface IntegrationConfig {
  baseUrl: string;
  endpoints: {
    telemetry: string;
    heartbeat: string;
    commands: string;
    attendance: string;
  };
  headerName: string;
}

export function SettingsView() {
  const {
    user,
    realRole,
    settings,
    automation,
    staffRoles,
    hardwareBridge,
    seeding,
    updateSettings,
    updateAutomation,
    updateStaffRole,
    reseedAcademicData,
  } = useRoom101();

  const isAdmin = realRole === 'admin';

  const [classroomName, setClassroomName] = useState(settings.classroomName);
  const [noiseThreshold, setNoiseThreshold] = useState(settings.noiseThreshold);
  const [noiseDurationSec, setNoiseDurationSec] = useState(settings.noiseDurationSec);
  const [teacherGracePeriodMin, setTeacherGracePeriodMin] = useState(settings.teacherGracePeriodMin);
  const [studentLateGraceMin, setStudentLateGraceMin] = useState(settings.studentLateGraceMin);
  const [principalAlertsEnabled, setPrincipalAlertsEnabled] = useState(settings.principalAlertsEnabled);
  const [coordinatorAlertsEnabled, setCoordinatorAlertsEnabled] = useState(
    settings.coordinatorAlertsEnabled
  );
  const [autoResolveTeacherAlerts, setAutoResolveTeacherAlerts] = useState(
    settings.autoResolveTeacherAlerts
  );

  const [fanOnTemp, setFanOnTemp] = useState(automation.fanOnTemp);
  const [acOnTemp, setAcOnTemp] = useState(automation.acOnTemp);
  const [acOffTemp, setAcOffTemp] = useState(automation.acOffTemp);
  const [occupancyShutdownDelaySec, setOccupancyShutdownDelaySec] = useState(
    automation.occupancyShutdownDelaySec
  );
  const [manualOverrideDurationMin, setManualOverrideDurationMin] = useState(
    automation.manualOverrideDurationMin
  );

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [integrationConfig, setIntegrationConfig] = useState<IntegrationConfig | null>(null);

  useEffect(() => {
    setClassroomName(settings.classroomName);
    setNoiseThreshold(settings.noiseThreshold);
    setNoiseDurationSec(settings.noiseDurationSec);
    setTeacherGracePeriodMin(settings.teacherGracePeriodMin);
    setStudentLateGraceMin(settings.studentLateGraceMin);
    setPrincipalAlertsEnabled(settings.principalAlertsEnabled);
    setCoordinatorAlertsEnabled(settings.coordinatorAlertsEnabled);
    setAutoResolveTeacherAlerts(settings.autoResolveTeacherAlerts);
  }, [settings]);

  useEffect(() => {
    setFanOnTemp(automation.fanOnTemp);
    setAcOnTemp(automation.acOnTemp);
    setAcOffTemp(automation.acOffTemp);
    setOccupancyShutdownDelaySec(automation.occupancyShutdownDelaySec);
    setManualOverrideDurationMin(automation.manualOverrideDurationMin);
  }, [automation]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    (async () => {
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/hardware/integration-config', {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok && !cancelled) {
          setIntegrationConfig((await res.json()) as IntegrationConfig);
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) return;
    setSaving(true);
    setSavedNotice(false);
    try {
      await updateSettings({
        classroomName,
        noiseThreshold: Number(noiseThreshold),
        noiseDurationSec: Number(noiseDurationSec),
        teacherGracePeriodMin: Number(teacherGracePeriodMin),
        studentLateGraceMin: Number(studentLateGraceMin),
        principalAlertsEnabled,
        coordinatorAlertsEnabled,
        autoResolveTeacherAlerts,
      });
      await updateAutomation({
        fanOnTemp: Number(fanOnTemp),
        acOnTemp: Number(acOnTemp),
        acOffTemp: Number(acOffTemp),
        occupancyShutdownDelaySec: Number(occupancyShutdownDelaySec),
        manualOverrideDurationMin: Number(manualOverrideDurationMin),
      });
      setSavedNotice(true);
      setTimeout(() => setSavedNotice(false), 3000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form onSubmit={(e) => void handleSaveAll(e)} className="space-y-6">
        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#24302A] pb-4">
            <div>
              <h2 className="text-sm font-semibold text-[#F1F6F3]">
                Classroom Rules, Thresholds &amp; Notifications
              </h2>
              <p className="text-xs text-[#8A9C91]">
                {isAdmin
                  ? 'Changes synchronize immediately to Firestore and active hardware automation evaluators.'
                  : 'Read-only view. Administrator privileges are required to modify global rules.'}
              </p>
            </div>
            {isAdmin && (
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {savedNotice ? <Check className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{saving ? 'Saving...' : savedNotice ? 'Settings Saved' : 'Save Settings'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">Classroom Name</label>
              <input
                type="text"
                disabled={!isAdmin}
                value={classroomName}
                onChange={(e) => setClassroomName(e.target.value)}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                Teacher Grace Period (min)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                disabled={!isAdmin}
                value={teacherGracePeriodMin}
                onChange={(e) => setTeacherGracePeriodMin(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                Student Late Rule Grace (min)
              </label>
              <input
                type="number"
                min={0}
                max={60}
                disabled={!isAdmin}
                value={studentLateGraceMin}
                onChange={(e) => setStudentLateGraceMin(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                Noise Threshold (dB)
              </label>
              <input
                type="number"
                min={30}
                max={120}
                disabled={!isAdmin}
                value={noiseThreshold}
                onChange={(e) => setNoiseThreshold(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                Sustained Noise Alert Delay (sec)
              </label>
              <input
                type="number"
                min={5}
                max={600}
                disabled={!isAdmin}
                value={noiseDurationSec}
                onChange={(e) => setNoiseDurationSec(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                Fan ON Temperature (°C)
              </label>
              <input
                type="number"
                min={15}
                max={45}
                disabled={!isAdmin}
                value={fanOnTemp}
                onChange={(e) => setFanOnTemp(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                AC ON Temperature (°C)
              </label>
              <input
                type="number"
                min={16}
                max={40}
                disabled={!isAdmin}
                value={acOnTemp}
                onChange={(e) => setAcOnTemp(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                AC OFF Temperature (°C)
              </label>
              <input
                type="number"
                min={14}
                max={38}
                disabled={!isAdmin}
                value={acOffTemp}
                onChange={(e) => setAcOffTemp(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                Empty Room Shutdown Delay (sec)
              </label>
              <input
                type="number"
                min={0}
                max={3600}
                disabled={!isAdmin}
                value={occupancyShutdownDelaySec}
                onChange={(e) => setOccupancyShutdownDelaySec(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[#9FB0A5]">
                Manual Override Duration (min)
              </label>
              <input
                type="number"
                min={1}
                max={480}
                disabled={!isAdmin}
                value={manualOverrideDurationMin}
                onChange={(e) => setManualOverrideDurationMin(Number(e.target.value))}
                className="w-full px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#24302A] grid grid-cols-1 sm:grid-cols-3 gap-4">
            <label className="flex items-center gap-2.5 text-xs text-[#CBD6CF] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={principalAlertsEnabled}
                onChange={(e) => setPrincipalAlertsEnabled(e.target.checked)}
                className="rounded border-[#24302A] bg-[#111614] text-emerald-500"
              />
              <span>Principal teacher absence alerts</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-[#CBD6CF] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={coordinatorAlertsEnabled}
                onChange={(e) => setCoordinatorAlertsEnabled(e.target.checked)}
                className="rounded border-[#24302A] bg-[#111614] text-emerald-500"
              />
              <span>Coordinator sustained noise alerts</span>
            </label>

            <label className="flex items-center gap-2.5 text-xs text-[#CBD6CF] cursor-pointer">
              <input
                type="checkbox"
                disabled={!isAdmin}
                checked={autoResolveTeacherAlerts}
                onChange={(e) => setAutoResolveTeacherAlerts(e.target.checked)}
                className="rounded border-[#24302A] bg-[#111614] text-emerald-500"
              />
              <span>Auto-resolve alert on teacher QR scan</span>
            </label>
          </div>
        </div>
      </form>

      {/* Hardware Connection Settings & API Bridge */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-semibold text-[#F1F6F3]">
              ESP32 &amp; Python Camera Bridge Integration
            </h3>
          </div>
          <span
            className={`text-xs font-mono ${
              hardwareBridge.esp32Connected ? 'text-emerald-400' : 'text-red-400'
            }`}
          >
            {hardwareBridge.esp32Connected ? 'ESP32 Connected' : 'ESP32 Disconnected'}
          </span>
        </div>

        <p className="text-xs text-[#8A9C91]">
          Configure your ESP32 microcontroller (DHT11/22 + sound sensor + relay board) and Python OpenCV QR scanner to communicate with the authenticated Express REST bridge using header{' '}
          <code className="font-mono text-emerald-300">x-hardware-key</code> (configured via{' '}
          <code className="font-mono text-emerald-300">HARDWARE_API_KEY</code>).
        </p>

        {integrationConfig && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs">
            <div className="p-4 rounded-md bg-[#111614] border border-[#24302A] space-y-2 font-mono">
              <div className="text-[#9FB0A5] font-sans font-medium">Bridge REST Endpoints</div>
              <div className="text-[#E8EFEA] break-all">
                POST {integrationConfig.endpoints.telemetry}
              </div>
              <div className="text-[#E8EFEA] break-all">
                GET &nbsp;{integrationConfig.endpoints.commands}
              </div>
              <div className="text-[#E8EFEA] break-all">
                POST {integrationConfig.endpoints.heartbeat}
              </div>
              <div className="text-[#E8EFEA] break-all">
                POST {integrationConfig.endpoints.attendance}
              </div>
            </div>

            <div className="p-4 rounded-md bg-[#111614] border border-[#24302A] space-y-2 font-mono text-[11px] text-[#B8C7BE]">
              <div className="text-[#9FB0A5] font-sans text-xs font-medium">
                Sample JSON Payloads
              </div>
              <div>
                ESP32 Telemetry: {'{ "temperature": 26.4, "humidity": 52.0, "noiseLevel": 48.2, "deviceId": "esp32-room101" }'}
              </div>
              <div>
                Python QR Camera: {'{ "qrPayload": "ROOM101:STUDENT:STU-101" }'}
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Role-Based Access Management (Admin) */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-semibold text-[#F1F6F3]">
                User Role Assignments
              </h3>
              <p className="text-xs text-[#8A9C91]">
                Assign Admin, Principal, Coordinator, or Teacher permissions to signed-in Google accounts.
              </p>
            </div>
          </div>

          {isAdmin && (
            <button
              onClick={() => void reseedAcademicData()}
              disabled={seeding}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border border-[#24302A] bg-[#1A221E] hover:bg-[#222C27] text-xs font-medium text-[#E8EFEA] whitespace-nowrap cursor-pointer disabled:opacity-50"
            >
              <Database className="w-3.5 h-3.5" />
              {seeding ? 'Seeding...' : 'Restore Sample Roster & Timetable'}
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-[#24302A] text-[#7E9085]">
                <th className="py-2.5 pr-4 font-medium">Display Name</th>
                <th className="py-2.5 px-4 font-medium">User UID</th>
                <th className="py-2.5 pl-4 font-medium">Assigned Role</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1D2621]">
              {staffRoles.map((member) => (
                <tr key={member.uid} className="text-[#CBD6CF]">
                  <td className="py-2.5 pr-4 font-medium text-[#F1F6F3] flex items-center gap-2">
                    <Shield className="w-3.5 h-3.5 text-emerald-400" />
                    <span>{member.displayName}</span>
                  </td>
                  <td className="py-2.5 px-4 font-mono text-[#7E9085]">{member.uid}</td>
                  <td className="py-2.5 pl-4">
                    <select
                      disabled={!isAdmin || member.uid === user?.uid}
                      value={member.role}
                      onChange={(e) =>
                        void updateStaffRole(member.uid, e.target.value as UserRole)
                      }
                      className="bg-[#111614] border border-[#24302A] rounded px-2.5 py-1.5 text-xs text-[#E8EFEA] capitalize disabled:opacity-60"
                    >
                      <option value="admin">Admin</option>
                      <option value="principal">Principal</option>
                      <option value="coordinator">Coordinator</option>
                      <option value="teacher">Teacher</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

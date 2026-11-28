import { useState } from 'react';
import { AirVent, Fan, Lightbulb, Power, ShieldAlert, Sliders } from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';

export function AutomationView() {
  const {
    automation,
    classroomStatus,
    latestSensor,
    hardwareBridge,
    activeRole,
    updateAutomation,
  } = useRoom101();

  const canControl = activeRole === 'admin' || activeRole === 'coordinator';
  const [saving, setSaving] = useState(false);

  const overrideRemainingMin = automation.manualOverrideUntil
    ? Math.max(
        0,
        Math.ceil((new Date(automation.manualOverrideUntil).getTime() - Date.now()) / 60_000)
      )
    : 0;

  const handleToggleDevice = async (
    device: 'lights' | 'fan' | 'ac',
    nextState: boolean
  ) => {
    if (!canControl) return;
    setSaving(true);
    try {
      if (device === 'lights') {
        await updateAutomation({ lightsState: nextState, lightsMode: 'manual' }, true);
      } else if (device === 'fan') {
        await updateAutomation({ fanState: nextState, fanMode: 'manual' }, true);
      } else {
        await updateAutomation({ acState: nextState, acMode: 'manual' }, true);
      }
    } finally {
      setSaving(false);
    }
  };

  const handleModeChange = async (
    device: 'lights' | 'fan' | 'ac',
    mode: 'auto' | 'manual'
  ) => {
    if (!canControl) return;
    setSaving(true);
    try {
      if (device === 'lights') {
        await updateAutomation({ lightsMode: mode }, false);
      } else if (device === 'fan') {
        await updateAutomation({ fanMode: mode }, false);
      } else {
        await updateAutomation({ acMode: mode }, false);
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Global Automation Bar */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-emerald-400" />
            <h2 className="text-sm font-semibold text-[#F1F6F3]">
              Classroom Automation Engine
            </h2>
          </div>
          <p className="text-xs text-[#8A9C91]">
            Occupancy: {classroomStatus.occupied ? 'Occupied' : 'Empty'} · ESP32 Link:{' '}
            {hardwareBridge.esp32Connected ? 'Connected' : 'Disconnected'} · Live Temp:{' '}
            {hardwareBridge.esp32Connected && latestSensor
              ? `${latestSensor.temperature}°C`
              : 'Unavailable'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {overrideRemainingMin > 0 && (
            <span className="inline-flex items-center gap-1.5 text-xs text-amber-300 font-mono">
              <ShieldAlert className="w-3.5 h-3.5" />
              Manual Override Active ({overrideRemainingMin}m left)
            </span>
          )}
          <button
            disabled={!canControl || saving}
            onClick={() =>
              void updateAutomation({ automationEnabled: !automation.automationEnabled })
            }
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer disabled:opacity-50 ${
              automation.automationEnabled
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-[#1A221E] border border-[#24302A] text-[#9FB0A5]'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {automation.automationEnabled ? 'Automation Enabled' : 'Automation Disabled'}
          </button>
        </div>
      </section>

      {/* Three Separate Control Panels: Lights, Fan, Air Conditioning */}
      <section className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* LIGHTS */}
        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Lightbulb
                  className={`w-5 h-5 ${
                    automation.lightsState ? 'text-emerald-400' : 'text-[#6E8075]'
                  }`}
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F6F3]">Lights</h3>
                  <div className="text-xs text-[#8A9C91]">
                    Control:{' '}
                    <span className="capitalize text-[#E8EFEA]">{automation.lightsMode}</span>
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-mono font-semibold ${
                  automation.lightsState ? 'text-emerald-400' : 'text-[#7E9085]'
                }`}
              >
                {automation.lightsState ? 'ON' : 'OFF'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={!canControl || saving}
                onClick={() => void handleToggleDevice('lights', !automation.lightsState)}
                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                  automation.lightsState
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-[#1A221E] border border-[#24302A] hover:bg-[#222C27] text-[#E8EFEA]'
                }`}
              >
                {automation.lightsState ? 'Turn OFF' : 'Turn ON'}
              </button>
              <div className="flex rounded-md border border-[#24302A] bg-[#111614] p-0.5">
                {(['auto', 'manual'] as const).map((m) => (
                  <button
                    key={m}
                    disabled={!canControl || saving}
                    onClick={() => void handleModeChange('lights', m)}
                    className={`flex-1 py-1.5 text-[11px] font-medium rounded capitalize cursor-pointer ${
                      automation.lightsMode === m
                        ? 'bg-[#1D2822] text-emerald-300'
                        : 'text-[#8A9C91]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between gap-3 pt-2 border-t border-[#1D2621] text-xs text-[#B8C7BE] cursor-pointer">
              <span>Entry-based automation</span>
              <input
                type="checkbox"
                disabled={!canControl}
                checked={automation.lightsEntryAuto}
                onChange={(e) =>
                  void updateAutomation({ lightsEntryAuto: e.target.checked })
                }
                className="rounded border-[#24302A] bg-[#111614] text-emerald-500"
              />
            </label>
          </div>
          <p className="text-[11px] text-[#7E9085]">
            Turns ON when the first student or teacher enters Room 101 and shuts down after empty delay.
          </p>
        </div>

        {/* FAN */}
        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <Fan
                  className={`w-5 h-5 ${
                    automation.fanState ? 'text-emerald-400' : 'text-[#6E8075]'
                  }`}
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F6F3]">Ceiling Fan</h3>
                  <div className="text-xs text-[#8A9C91]">
                    Control: <span className="capitalize text-[#E8EFEA]">{automation.fanMode}</span>
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-mono font-semibold ${
                  automation.fanState ? 'text-emerald-400' : 'text-[#7E9085]'
                }`}
              >
                {automation.fanState ? 'ON' : 'OFF'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={!canControl || saving}
                onClick={() => void handleToggleDevice('fan', !automation.fanState)}
                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                  automation.fanState
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-[#1A221E] border border-[#24302A] hover:bg-[#222C27] text-[#E8EFEA]'
                }`}
              >
                {automation.fanState ? 'Turn OFF' : 'Turn ON'}
              </button>
              <div className="flex rounded-md border border-[#24302A] bg-[#111614] p-0.5">
                {(['auto', 'manual'] as const).map((m) => (
                  <button
                    key={m}
                    disabled={!canControl || saving}
                    onClick={() => void handleModeChange('fan', m)}
                    className={`flex-1 py-1.5 text-[11px] font-medium rounded capitalize cursor-pointer ${
                      automation.fanMode === m
                        ? 'bg-[#1D2822] text-emerald-300'
                        : 'text-[#8A9C91]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#1D2621]">
              <label className="flex items-center justify-between gap-3 text-xs text-[#B8C7BE] cursor-pointer">
                <span>Entry-based automation</span>
                <input
                  type="checkbox"
                  disabled={!canControl}
                  checked={automation.fanEntryAuto}
                  onChange={(e) =>
                    void updateAutomation({ fanEntryAuto: e.target.checked })
                  }
                  className="rounded border-[#24302A] bg-[#111614] text-emerald-500"
                />
              </label>
              <label className="flex items-center justify-between gap-3 text-xs text-[#B8C7BE] cursor-pointer">
                <span>Temperature-based automation</span>
                <input
                  type="checkbox"
                  disabled={!canControl}
                  checked={automation.fanTempAuto}
                  onChange={(e) =>
                    void updateAutomation({ fanTempAuto: e.target.checked })
                  }
                  className="rounded border-[#24302A] bg-[#111614] text-emerald-500"
                />
              </label>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-[#8A9C91]">Fan ON Temp (°C)</span>
                <input
                  type="number"
                  min={15}
                  max={45}
                  disabled={!canControl}
                  value={automation.fanOnTemp}
                  onChange={(e) =>
                    void updateAutomation({ fanOnTemp: Number(e.target.value) })
                  }
                  className="w-20 px-2.5 py-1 bg-[#111614] border border-[#24302A] rounded text-right font-mono text-[#E8EFEA]"
                />
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#7E9085]">
            Activates on classroom occupancy or when ESP32 temperature reaches threshold.
          </p>
        </div>

        {/* AIR CONDITIONING */}
        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <AirVent
                  className={`w-5 h-5 ${
                    automation.acState ? 'text-emerald-400' : 'text-[#6E8075]'
                  }`}
                />
                <div>
                  <h3 className="text-sm font-semibold text-[#F1F6F3]">Air Conditioning</h3>
                  <div className="text-xs text-[#8A9C91]">
                    Control: <span className="capitalize text-[#E8EFEA]">{automation.acMode}</span>
                  </div>
                </div>
              </div>
              <span
                className={`text-xs font-mono font-semibold ${
                  automation.acState ? 'text-emerald-400' : 'text-[#7E9085]'
                }`}
              >
                {automation.acState ? 'ON' : 'OFF'}
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                disabled={!canControl || saving}
                onClick={() => void handleToggleDevice('ac', !automation.acState)}
                className={`px-3 py-2 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                  automation.acState
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-[#1A221E] border border-[#24302A] hover:bg-[#222C27] text-[#E8EFEA]'
                }`}
              >
                {automation.acState ? 'Turn OFF' : 'Turn ON'}
              </button>
              <div className="flex rounded-md border border-[#24302A] bg-[#111614] p-0.5">
                {(['auto', 'manual'] as const).map((m) => (
                  <button
                    key={m}
                    disabled={!canControl || saving}
                    onClick={() => void handleModeChange('ac', m)}
                    className={`flex-1 py-1.5 text-[11px] font-medium rounded capitalize cursor-pointer ${
                      automation.acMode === m
                        ? 'bg-[#1D2822] text-emerald-300'
                        : 'text-[#8A9C91]'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5 pt-2 border-t border-[#1D2621]">
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-[#8A9C91]">AC ON Threshold (°C)</span>
                <input
                  type="number"
                  min={16}
                  max={40}
                  disabled={!canControl}
                  value={automation.acOnTemp}
                  onChange={(e) =>
                    void updateAutomation({ acOnTemp: Number(e.target.value) })
                  }
                  className="w-20 px-2.5 py-1 bg-[#111614] border border-[#24302A] rounded text-right font-mono text-[#E8EFEA]"
                />
              </div>
              <div className="flex items-center justify-between gap-3 text-xs">
                <span className="text-[#8A9C91]">AC OFF Threshold (°C)</span>
                <input
                  type="number"
                  min={14}
                  max={38}
                  disabled={!canControl}
                  value={automation.acOffTemp}
                  onChange={(e) =>
                    void updateAutomation({ acOffTemp: Number(e.target.value) })
                  }
                  className="w-20 px-2.5 py-1 bg-[#111614] border border-[#24302A] rounded text-right font-mono text-[#E8EFEA]"
                />
              </div>
            </div>
          </div>
          <p className="text-[11px] text-[#7E9085]">
            Hysteresis control prevents compressor short-cycling between ON and OFF thresholds.
          </p>
        </div>
      </section>

      {/* Timing & Override Policy */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#E8EFEA]">
            Occupancy Shutdown Delay (seconds)
          </label>
          <p className="text-xs text-[#8A9C91]">
            Wait duration after classroom becomes empty before auto-turning OFF lights and fan.
          </p>
          <input
            type="number"
            min={0}
            max={3600}
            disabled={!canControl}
            value={automation.occupancyShutdownDelaySec}
            onChange={(e) =>
              void updateAutomation({ occupancyShutdownDelaySec: Number(e.target.value) })
            }
            className="w-36 px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#E8EFEA]">
            Manual Override Duration (minutes)
          </label>
          <p className="text-xs text-[#8A9C91]">
            Duration a manual toggle temporarily overrides automatic rules.
          </p>
          <input
            type="number"
            min={1}
            max={480}
            disabled={!canControl}
            value={automation.manualOverrideDurationMin}
            onChange={(e) =>
              void updateAutomation({ manualOverrideDurationMin: Number(e.target.value) })
            }
            className="w-36 px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
          />
        </div>
      </section>
    </div>
  );
}

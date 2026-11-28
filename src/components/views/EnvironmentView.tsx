import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Droplets, Thermometer, Volume2, Wifi, WifiOff } from 'lucide-react';
import { useRoom101 } from '../../context/Room101Context';

export function EnvironmentView() {
  const {
    hardwareBridge,
    latestSensor,
    sensorData,
    settings,
    activeRole,
    updateSettings,
  } = useRoom101();

  const canEdit = activeRole === 'admin' || activeRole === 'coordinator';

  const chartData = useMemo(() => {
    return sensorData.map((item) => {
      const dateObj = item.recordedAtMs ? new Date(item.recordedAtMs) : new Date();
      const label = dateObj.toTimeString().slice(0, 8);
      return {
        time: label,
        temperature: item.temperature,
        humidity: item.humidity,
        noiseLevel: item.noiseLevel,
      };
    });
  }, [sensorData]);

  return (
    <div className="space-y-6">
      {/* Hardware Connectivity Status Panel (Strict Real Diagnostics) */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {hardwareBridge.esp32Connected ? (
              <Wifi className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5" />
            ) : (
              <WifiOff className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
            )}
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-[#F1F6F3]">
                  ESP32 Sensor Node:{' '}
                  <span
                    className={
                      hardwareBridge.esp32Connected ? 'text-emerald-400' : 'text-red-400'
                    }
                  >
                    {hardwareBridge.esp32Connected ? 'Connected' : 'Disconnected'}
                  </span>
                </h2>
              </div>
              <div className="text-xs text-[#8A9C91] font-mono tabular-nums flex flex-wrap items-center gap-x-4 gap-y-1">
                <span>
                  Last Seen:{' '}
                  {hardwareBridge.lastSeen
                    ? new Date(hardwareBridge.lastSeen).toLocaleString()
                    : 'Never'}
                </span>
                <span>Firmware: {hardwareBridge.firmwareVersion}</span>
                <span>IP: {hardwareBridge.ipAddress}</span>
              </div>
              {hardwareBridge.lastError && (
                <p className="text-xs text-amber-300">{hardwareBridge.lastError}</p>
              )}
            </div>
          </div>

          <div className="text-xs text-[#8A9C91] font-mono">
            Camera Bridge:{' '}
            <span
              className={
                hardwareBridge.cameraBridgeConnected ? 'text-emerald-400' : 'text-[#9FB0A5]'
              }
            >
              {hardwareBridge.cameraBridgeConnected ? 'Connected' : 'Disconnected'}
            </span>
          </div>
        </div>
      </section>

      {/* Live Sensor Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
            <Thermometer className="w-3.5 h-3.5 text-emerald-400" />
            <span>Temperature</span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#F1F6F3]">
            {hardwareBridge.esp32Connected && latestSensor
              ? `${latestSensor.temperature}°C`
              : 'Unavailable'}
          </div>
          <div className="text-xs text-[#7E9085]">DHT11 / DHT22 sensor</div>
        </div>

        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
            <Droplets className="w-3.5 h-3.5 text-emerald-400" />
            <span>Humidity</span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#F1F6F3]">
            {hardwareBridge.esp32Connected && latestSensor
              ? `${latestSensor.humidity}%`
              : 'Unavailable'}
          </div>
          <div className="text-xs text-[#7E9085]">Relative classroom humidity</div>
        </div>

        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="flex items-center gap-1.5 text-xs text-[#8A9C91]">
            <Volume2 className="w-3.5 h-3.5 text-emerald-400" />
            <span>Noise Level</span>
          </div>
          <div className="text-3xl font-bold font-mono tabular-nums text-[#F1F6F3]">
            {hardwareBridge.esp32Connected && latestSensor
              ? `${latestSensor.noiseLevel} dB`
              : 'Unavailable'}
          </div>
          <div className="text-xs text-[#7E9085]">Threshold: {settings.noiseThreshold} dB</div>
        </div>

        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-2">
          <div className="text-xs text-[#8A9C91]">Noise Status</div>
          {hardwareBridge.esp32Connected && latestSensor ? (
            <div
              className={`text-2xl font-bold capitalize ${
                latestSensor.noiseStatus === 'alert'
                  ? 'text-red-400'
                  : latestSensor.noiseStatus === 'warning'
                  ? 'text-amber-400'
                  : 'text-emerald-400'
              }`}
            >
              {latestSensor.noiseStatus}
            </div>
          ) : (
            <div className="text-2xl font-bold text-[#7E9085]">Unavailable</div>
          )}
          <div className="text-xs text-[#7E9085]">
            Coordinator alert after {settings.noiseDurationSec}s
          </div>
        </div>
      </section>

      {/* Graphical History Charts */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#F1F6F3]">
            Temperature (°C) &amp; Humidity (%) History
          </h3>
          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-[#24302A] rounded-md text-xs text-[#7E9085]">
              No ESP32 thermal telemetry recorded yet. Charts populate automatically once hardware connects.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={chartData}>
                  <CartesianGrid stroke="#1F2923" strokeDasharray="3 3" />
                  <XAxis dataKey="time" stroke="#7E9085" fontSize={11} />
                  <YAxis stroke="#7E9085" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111614',
                      borderColor: '#24302A',
                      color: '#E8EFEA',
                      fontSize: '12px',
                    }}
                  />
                  <Line
                    type="monotone"
                    dataKey="temperature"
                    name="Temp (°C)"
                    stroke="#10B981"
                    strokeWidth={2}
                    dot={false}
                  />
                  <Line
                    type="monotone"
                    dataKey="humidity"
                    name="Humidity (%)"
                    stroke="#60A5FA"
                    strokeWidth={2}
                    dot={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-semibold text-[#F1F6F3]">
            Acoustic Noise Level (dB) History
          </h3>
          {chartData.length === 0 ? (
            <div className="h-64 flex items-center justify-center border border-dashed border-[#24302A] rounded-md text-xs text-[#7E9085]">
              No ESP32 acoustic readings recorded yet.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid stroke="#1F2923" strokeDasharray="3 3" />
                  <XAxis dataKey="time" stroke="#7E9085" fontSize={11} />
                  <YAxis stroke="#7E9085" fontSize={11} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#111614',
                      borderColor: '#24302A',
                      color: '#E8EFEA',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine
                    y={settings.noiseThreshold}
                    stroke="#D97706"
                    strokeDasharray="4 4"
                  />
                  <Area
                    type="monotone"
                    dataKey="noiseLevel"
                    name="Noise (dB)"
                    stroke="#10B981"
                    fill="#10B981"
                    fillOpacity={0.18}
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </section>

      {/* Configurable Noise Threshold Rules */}
      <section className="bg-[#141A17] border border-[#24302A] rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#E8EFEA]">
            Noise Warning Threshold (dB)
          </label>
          <p className="text-xs text-[#8A9C91]">
            Readings above this threshold immediately display Warning status.
          </p>
          <input
            type="number"
            min={30}
            max={120}
            disabled={!canEdit}
            value={settings.noiseThreshold}
            onChange={(e) =>
              void updateSettings({ noiseThreshold: Number(e.target.value) })
            }
            className="w-36 px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
          />
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-[#E8EFEA]">
            Sustained Duration Before Coordinator Alert (seconds)
          </label>
          <p className="text-xs text-[#8A9C91]">
            If noise remains above threshold for this duration, a Coordinator notification is created.
          </p>
          <input
            type="number"
            min={5}
            max={600}
            disabled={!canEdit}
            value={settings.noiseDurationSec}
            onChange={(e) =>
              void updateSettings({ noiseDurationSec: Number(e.target.value) })
            }
            className="w-36 px-3 py-2 bg-[#111614] border border-[#24302A] rounded-md text-xs font-mono text-[#E8EFEA]"
          />
        </div>
      </section>
    </div>
  );
}

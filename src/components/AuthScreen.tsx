import { ShieldCheck, LogIn, Cpu, QrCode, CalendarClock } from 'lucide-react';
import { useRoom101 } from '../context/Room101Context';

export function AuthScreen() {
  const { signInWithGoogle, authError } = useRoom101();

  return (
    <div className="min-h-screen bg-[#0D110F] text-[#E8EFEA] flex items-center justify-center p-6">
      <div className="max-w-4xl w-full grid grid-cols-1 lg:grid-cols-12 border border-[#24302A] bg-[#141A17] rounded-lg overflow-hidden">
        <div className="lg:col-span-7 p-8 lg:p-10 border-b lg:border-b-0 lg:border-r border-[#24302A] flex flex-col justify-between gap-8">
          <div className="space-y-4">
            <p className="text-xs font-mono tracking-wider text-emerald-400">
              Smart Classroom Automation & Management System
            </p>
            <h1 className="text-3xl lg:text-4xl font-bold tracking-tight text-[#F1F6F3] [text-wrap:balance]">
              ROOM 101
            </h1>
            <p className="text-sm text-[#9FB0A5] leading-relaxed max-w-md">
              Unified institutional control center for webcam QR attendance, weekly timetable scheduling, ESP32 environmental monitoring, and automated classroom infrastructure.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-4 border-t border-[#24302A]">
            <div className="space-y-1.5">
              <QrCode className="w-4 h-4 text-emerald-400" />
              <div className="text-xs font-medium text-[#E8EFEA]">QR Attendance</div>
              <p className="text-xs text-[#7E9085]">Webcam & Python bridge check-in</p>
            </div>
            <div className="space-y-1.5">
              <Cpu className="w-4 h-4 text-emerald-400" />
              <div className="text-xs font-medium text-[#E8EFEA]">ESP32 Telemetry</div>
              <p className="text-xs text-[#7E9085]">Live DHT sensor & relay control</p>
            </div>
            <div className="space-y-1.5">
              <CalendarClock className="w-4 h-4 text-emerald-400" />
              <div className="text-xs font-medium text-[#E8EFEA]">Role Alerts</div>
              <p className="text-xs text-[#7E9085]">Principal & Coordinator escalations</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 p-8 lg:p-10 bg-[#111614] flex flex-col justify-center space-y-6">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-emerald-400">
              <ShieldCheck className="w-4 h-4" />
              <span className="text-xs font-medium">Role-Based Access</span>
            </div>
            <h2 className="text-xl font-semibold text-[#F1F6F3]">Sign in to Room 101</h2>
            <p className="text-xs text-[#8A9C91] leading-relaxed">
              Authenticate with your school Google account to access Administrator, Principal, Coordinator, or Teacher controls.
            </p>
          </div>

          {authError && (
            <div className="p-3 rounded-md bg-red-950/40 border border-red-800/60 text-xs text-red-300">
              {authError}
            </div>
          )}

          <button
            onClick={() => void signInWithGoogle()}
            className="w-full inline-flex items-center justify-center gap-2.5 px-5 py-3 rounded-md bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-medium transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogIn className="w-4 h-4" />
            Sign in with Google
          </button>

          <p className="text-[11px] text-[#6E8075] leading-relaxed">
            Authorized sessions synchronize in real time with Cloud Firestore and the local hardware REST bridge.
          </p>
        </div>
      </div>
    </div>
  );
}

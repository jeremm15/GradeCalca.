import { useState } from 'react';
import { AuthScreen } from './components/AuthScreen';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { AttendanceView } from './components/views/AttendanceView';
import { AutomationView } from './components/views/AutomationView';
import { EnvironmentView } from './components/views/EnvironmentView';
import { NotificationsView } from './components/views/NotificationsView';
import { OverviewView } from './components/views/OverviewView';
import { SettingsView } from './components/views/SettingsView';
import { StudentsView } from './components/views/StudentsView';
import { TeachersView } from './components/views/TeachersView';
import { TimetableView } from './components/views/TimetableView';
import { Room101Provider, useRoom101 } from './context/Room101Context';

function DashboardShell() {
  const { user, authReady, activeSection, dataLoading } = useRoom101();
  const [mobileOpen, setMobileOpen] = useState(false);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0D110F] flex items-center justify-center text-xs text-[#8A9C91]">
        Initializing ROOM 101...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen bg-[#0D110F] text-[#E8EFEA] flex">
      <Sidebar mobileOpen={mobileOpen} onCloseMobile={() => setMobileOpen(false)} />
      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar onOpenMobileMenu={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 lg:p-8 max-w-[1440px] w-full mx-auto">
          {dataLoading ? (
            <div className="space-y-4">
              <div className="h-28 rounded-lg bg-[#141A17] border border-[#24302A] animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[0, 1, 2, 3].map((i) => (
                  <div
                    key={i}
                    className="h-28 rounded-lg bg-[#141A17] border border-[#24302A] animate-pulse"
                  />
                ))}
              </div>
            </div>
          ) : (
            <>
              {activeSection === 'overview' && <OverviewView />}
              {activeSection === 'attendance' && <AttendanceView />}
              {activeSection === 'students' && <StudentsView />}
              {activeSection === 'teachers' && <TeachersView />}
              {activeSection === 'timetable' && <TimetableView />}
              {activeSection === 'automation' && <AutomationView />}
              {activeSection === 'environment' && <EnvironmentView />}
              {activeSection === 'notifications' && <NotificationsView />}
              {activeSection === 'settings' && <SettingsView />}
            </>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <Room101Provider>
        <DashboardShell />
      </Room101Provider>
    </ErrorBoundary>
  );
}

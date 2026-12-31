import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider, useAuth } from '@/context/AuthContext';
import { NexusProvider } from '@/context/NexusContext';
import { AuthGate } from '@/components/auth/AuthGate';
import { AppShell } from '@/components/layout/AppShell';
import { NexusLogo } from '@/components/ui/NexusLogo';
import { HomePage } from '@/pages/HomePage';
import { GameDossierPage } from '@/pages/GameDossierPage';
import { CalendarPage } from '@/pages/CalendarPage';
import { StatusPage } from '@/pages/StatusPage';
import { SettingsPage } from '@/pages/SettingsPage';

function BootSplash() {
  return (
    <div className="min-h-dvh w-full flex flex-col items-center justify-center gap-4 bg-[var(--bg)]">
      <div className="nexus-animate-pulse-subtle">
        <NexusLogo size={44} />
      </div>
      <p className="text-xs font-medium text-[var(--muted)]">Initializing Aether Nexus...</p>
    </div>
  );
}

function AuthenticatedApp() {
  const { loading, authenticated } = useAuth();

  if (loading) {
    return <BootSplash />;
  }

  if (!authenticated) {
    return <AuthGate />;
  }

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/games" element={<GameDossierPage />} />
        <Route path="/games/:slug" element={<GameDossierPage />} />
        <Route path="/calendar" element={<CalendarPage />} />
        <Route path="/status" element={<StatusPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AppShell>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <NexusProvider>
          <BrowserRouter>
            <AuthenticatedApp />
          </BrowserRouter>
        </NexusProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;

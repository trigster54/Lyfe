import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { SessionProvider, useSession } from './core/session';
import { modules } from './modules';
import { LockScreen } from './ui/LockScreen';
import { More } from './ui/More';
import { Settings } from './ui/Settings';
import { Shell, pathFor } from './ui/Shell';

function Gate() {
  const { status } = useSession();
  if (status === 'loading') return null;
  if (status !== 'unlocked') return <LockScreen />;
  return (
    <Routes>
      <Route element={<Shell />}>
        {modules.map((m) => (
          <Route key={m.id} path={pathFor(m.id)} element={<m.Screen />} />
        ))}
        <Route path="/more" element={<More />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

export function App() {
  return (
    <SessionProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </SessionProvider>
  );
}

import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AuthGate } from './auth/AuthGate.tsx';
import { queryClient } from './auth/queries.ts';
import { AppLayout } from './layout/AppLayout.tsx';
import { CrashPage } from './pages/CrashPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { PlaceholderPage } from './pages/PlaceholderPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

const router = createBrowserRouter([
  {
    element: (
      <AuthGate>
        <AppLayout />
      </AuthGate>
    ),
    errorElement: <CrashPage />,
    children: [
      { index: true, element: <Navigate to="/heute" replace /> },
      { path: 'heute', element: <PlaceholderPage title="Heute" /> },
      { path: 'geplant', element: <PlaceholderPage title="Geplant" /> },
      { path: 'listen', element: <PlaceholderPage title="Listen" /> },
      { path: 'erledigt', element: <PlaceholderPage title="Erledigt" /> },
      { path: 'suche', element: <PlaceholderPage title="Suche" /> },
      { path: 'einstellungen', element: <SettingsPage /> },
      {
        path: 'intern/bausteine',
        lazy: async () => ({
          Component: (await import('./pages/ComponentsPage.tsx')).ComponentsPage,
        }),
        HydrateFallback: () => null,
      },
      {
        path: 'intern/push',
        lazy: async () => ({
          Component: (await import('./pages/PushProbePage.tsx')).PushProbePage,
        }),
        HydrateFallback: () => null,
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);

export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={router} />
    </QueryClientProvider>
  );
}

import { QueryClientProvider } from '@tanstack/react-query';
import { createBrowserRouter, Navigate } from 'react-router';
import { RouterProvider } from 'react-router/dom';
import { AuthGate } from './auth/AuthGate.tsx';
import { queryClient } from './auth/queries.ts';
import { AppLayout } from './layout/AppLayout.tsx';
import { CrashPage } from './pages/CrashPage.tsx';
import { NotFoundPage } from './pages/NotFoundPage.tsx';
import { JoinPage } from './lists/JoinPage.tsx';
import { ListPage } from './lists/ListPage.tsx';
import { ListsPage } from './lists/ListsPage.tsx';
import { ArchivePage } from './tasks/ArchivePage.tsx';
import { AssignedPage } from './tasks/AssignedPage.tsx';
import { FlaggedPage } from './tasks/FlaggedPage.tsx';
import { GoalPage } from './tasks/GoalPage.tsx';
import { PlannedPage } from './tasks/PlannedPage.tsx';
import { SearchPage } from './tasks/SearchPage.tsx';
import { TodayPage } from './tasks/TodayPage.tsx';
import { TrashPage } from './tasks/TrashPage.tsx';
import { LinkPage } from './people/LinkPage.tsx';
import { PeoplePage } from './people/PeoplePage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';

const router = createBrowserRouter([
  { path: '/einladung', element: <LinkPage />, errorElement: <CrashPage /> },
  {
    element: (
      <AuthGate>
        <AppLayout />
      </AuthGate>
    ),
    errorElement: <CrashPage />,
    children: [
      { index: true, element: <Navigate to="/heute" replace /> },
      { path: 'heute', element: <TodayPage /> },
      { path: 'geplant', element: <PlannedPage /> },
      { path: 'zugewiesen', element: <AssignedPage /> },
      { path: 'markiert', element: <FlaggedPage /> },
      { path: 'listen', element: <ListsPage /> },
      { path: 'listen/:id', element: <ListPage /> },
      { path: 'aufgaben/:id', element: <GoalPage /> },
      { path: 'teilen', element: <JoinPage /> },
      { path: 'erledigt', element: <ArchivePage /> },
      { path: 'papierkorb', element: <TrashPage /> },
      { path: 'suche', element: <SearchPage /> },
      { path: 'einstellungen', element: <SettingsPage /> },
      { path: 'personen', element: <PeoplePage /> },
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

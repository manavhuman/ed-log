import { createHashRouter, RouterProvider } from 'react-router';
import { Layout } from './Layout';
import { BoardPage } from '../features/board/BoardPage';
import { NewVisitPage } from '../features/newVisit/NewVisitPage';
import { SettingsPage } from '../features/settings/SettingsPage';

const router = createHashRouter([
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <BoardPage /> },
      { path: 'new', element: <NewVisitPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <BoardPage /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}

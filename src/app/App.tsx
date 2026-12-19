import { useEffect } from 'react';
import { createHashRouter, RouterProvider } from 'react-router';
import { routes } from './routes';
import { SettingsProvider } from './settings';
import { purgeTrash } from '../db/repo';

const router = createHashRouter(routes);

export function App() {
  useEffect(() => {
    // SPEC §9: Trash is emptied of items older than 30 days on app start.
    purgeTrash(Date.now()).catch((e: unknown) => console.error('Trash purge failed', e));
  }, []);

  return (
    <SettingsProvider>
      <RouterProvider router={router} />
    </SettingsProvider>
  );
}

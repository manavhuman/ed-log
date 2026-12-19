import type { RouteObject } from 'react-router';
import { Layout } from './Layout';
import { SelectPatient } from '../features/board/SelectPatient';
import { NewVisitPage } from '../features/newVisit/NewVisitPage';
import { PatientPage } from '../features/patient/PatientPage';
import { EditDetailsPage } from '../features/patient/EditDetailsPage';
import { SettingsPage } from '../features/settings/SettingsPage';

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <SelectPatient /> },
      { path: 'new', element: <NewVisitPage /> },
      { path: 'v/:visitId/edit', element: <EditDetailsPage /> },
      { path: 'v/:visitId/:tab?', element: <PatientPage /> },
      { path: 'settings', element: <SettingsPage /> },
      { path: '*', element: <SelectPatient /> },
    ],
  },
];

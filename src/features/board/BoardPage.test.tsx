import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { BoardPage } from './BoardPage';

describe('BoardPage', () => {
  it('shows the empty state and a New patient button', () => {
    const router = createMemoryRouter([{ path: '/', element: <BoardPage /> }]);
    render(<RouterProvider router={router} />);
    expect(screen.getByText('No patients in ED. Tap + to add one.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'New patient' }).getAttribute('href')).toBe('/new');
  });
});

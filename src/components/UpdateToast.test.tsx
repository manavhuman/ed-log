import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const state = vi.hoisted(() => ({
  needRefresh: false,
  offlineReady: false,
  updateServiceWorker: vi.fn(() => Promise.resolve()),
}));

vi.mock('virtual:pwa-register/react', () => ({
  useRegisterSW: () => ({
    needRefresh: [state.needRefresh, vi.fn()],
    offlineReady: [state.offlineReady, vi.fn()],
    updateServiceWorker: state.updateServiceWorker,
  }),
}));

import { UpdateToast } from './UpdateToast';

describe('UpdateToast', () => {
  beforeEach(() => {
    state.needRefresh = false;
    state.offlineReady = false;
    state.updateServiceWorker.mockClear();
  });

  it('shows nothing when there is no update', () => {
    const { container } = render(<UpdateToast />);
    expect(container.textContent).toBe('');
  });

  it('reloads only when Reload is tapped', async () => {
    state.needRefresh = true;
    render(<UpdateToast />);
    expect(screen.getByText('Update available')).toBeTruthy();
    expect(state.updateServiceWorker).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Reload' }));
    expect(state.updateServiceWorker).toHaveBeenCalledWith(true);
  });

  it('says when the app is ready offline', () => {
    state.offlineReady = true;
    render(<UpdateToast />);
    expect(screen.getByText('Ready to work offline')).toBeTruthy();
  });
});

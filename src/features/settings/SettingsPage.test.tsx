import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DISCLAIMER, SettingsPage } from './SettingsPage';
import pkg from '../../../package.json';

describe('SettingsPage → About', () => {
  it('shows version, build date and the disclaimer', () => {
    render(<SettingsPage />);
    expect(screen.getByText(pkg.version)).toBeTruthy();
    expect(screen.getByText('Built')).toBeTruthy();
    expect(screen.getByText(DISCLAIMER)).toBeTruthy();
    expect(DISCLAIMER).toBe(
      "Personal working log. Not the hospital's official medical record. Follow hospital policy and data-protection law when sharing patient information.",
    );
  });
});

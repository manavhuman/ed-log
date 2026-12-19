import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useSettingRows } from '../db/hooks';
import { DEFAULT_SETTINGS, mergeSettings, type Settings } from '../db/settings';

const SettingsContext = createContext<Settings>(DEFAULT_SETTINGS);

export function SettingsProvider({ children }: { children: ReactNode }) {
  const rows = useSettingRows();
  const value = useMemo(() => mergeSettings(rows ?? []), [rows]);
  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): Settings {
  return useContext(SettingsContext);
}

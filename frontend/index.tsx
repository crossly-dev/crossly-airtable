import type { Table } from '@airtable/blocks/models';
import { initializeBlock, useBase, useGlobalConfig, useSession, useSettingsButton } from '@airtable/blocks/ui';
import React, { useState } from 'react';
import { isReady, readSettings } from './config';
import MainScreen from './MainScreen';
import SettingsScreen from './SettingsScreen';
import { loadToken, saveToken } from './token';

function CrosslyExtension() {
  const base = useBase();
  const config = useGlobalConfig();
  const session = useSession();
  const userId = session.currentUser?.id ?? null;

  const [token, setTokenState] = useState(() => loadToken(userId));
  const setToken = (next: string) => {
    saveToken(userId, next);
    setTokenState(next);
  };

  const settings = readSettings(base, config);
  const ready = Boolean(token) && isReady(settings);
  const [settingsOpen, setSettingsOpen] = useState(!ready);
  useSettingsButton(() => setSettingsOpen((open) => !open));

  if (settingsOpen || !ready) {
    return <SettingsScreen token={token} onToken={setToken} onDone={() => setSettingsOpen(false)} />;
  }
  return <MainScreen token={token} settings={settings as typeof settings & { table: Table }} />;
}

initializeBlock(() => <CrosslyExtension />);

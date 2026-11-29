import { cursor } from '@airtable/blocks';
import type { Table } from '@airtable/blocks/models';
import {
  Box,
  Button,
  Heading,
  Loader,
  ProgressBar,
  SelectButtons,
  Switch,
  Text,
  useBase,
  useGlobalConfig,
  useLoadable,
  useRecords,
  useWatchable,
} from '@airtable/blocks/ui';
import React, { useEffect, useMemo, useState } from 'react';
import { alreadySent, type Mode, type Outcome, type Progress, sendRecords, syncRecords } from './actions';
import { KEYS, type Settings } from './config';
import { createClient, describeError, loadPlatforms, type Platforms } from './crossly';
import { INPUT_FIELDS, OUTPUT_FIELDS } from './mapping';

type Scope = 'selected' | 'all';

export default function MainScreen(props: { token: string; settings: Settings & { table: Table } }) {
  const { settings, token } = props;
  const { table } = settings;
  const base = useBase();
  const config = useGlobalConfig();
  const client = useMemo(() => createClient(token), [token]);

  const fields = [...INPUT_FIELDS.map((f) => settings.input(f.key)), ...OUTPUT_FIELDS.map((f) => settings.output(f.key))];
  const records = useRecords(settings.view ?? table, { fields });
  useLoadable(cursor);
  useWatchable(cursor, ['selectedRecordIds', 'activeTableId']);
  const selectedIds = new Set(cursor.activeTableId === table.id ? cursor.selectedRecordIds : []);
  const selected = records.filter((r) => selectedIds.has(r.id));

  const [platforms, setPlatforms] = useState<Platforms | null>(null);
  const [platformError, setPlatformError] = useState('');
  useEffect(() => {
    let live = true;
    loadPlatforms(client)
      .then((p) => live && setPlatforms(p))
      .catch((e) => live && setPlatformError(describeError(e)));
    return () => {
      live = false;
    };
  }, [client]);

  // The chosen marketplaces are a base setting when this user may change settings, else this session's choice.
  const [localPicks, setLocalPicks] = useState<string[]>(settings.platforms);
  const canSaveConfig = config.hasPermissionToSet(KEYS.platforms);
  const picks = canSaveConfig ? settings.platforms : localPicks;
  const setPicks = (next: string[]) =>
    canSaveConfig ? void config.setAsync(KEYS.platforms, next) : setLocalPicks(next);

  const [mode, setMode] = useState<Mode>('list');
  const [scope, setScope] = useState<Scope>('selected');
  const [progress, setProgress] = useState<Progress | null>(null);
  const [outcome, setOutcome] = useState<(Outcome & { verb: string }) | null>(null);
  const [error, setError] = useState('');
  const busy = progress !== null && progress.done < progress.total;

  const pool = scope === 'selected' ? selected : records;
  const unsent = pool.filter((r) => !alreadySent(r, settings, mode));
  const listingIdField = settings.output('listingId');
  const syncable = listingIdField ? records.filter((r) => r.getCellValueAsString(listingIdField).trim()) : [];
  const connected = (platforms?.connected ?? []).map((p) => p.id);
  const chosen = picks.filter((p) => connected.includes(p));
  const nameOf = platforms?.nameOf ?? ((id: string) => id);

  const go = async (verb: string, job: () => Promise<Outcome>) => {
    setError('');
    setOutcome(null);
    try {
      setOutcome({ ...(await job()), verb });
    } catch (e) {
      setError(describeError(e));
    } finally {
      setProgress(null);
    }
  };

  const send = () =>
    go(mode === 'list' ? 'Listed' : 'Added', () =>
      sendRecords({
        client,
        baseId: base.id,
        table,
        settings,
        records: pool,
        mode,
        platforms: chosen,
        nameOf,
        onProgress: setProgress,
      }),
    );
  const sync = () =>
    go('Synced', () => syncRecords({ client, table, settings, records, nameOf, onProgress: setProgress }));

  return (
    <Box padding={3} maxWidth="640px">
      <Heading size="small">Send to Crossly</Heading>
      <SelectButtons
        value={mode}
        onChange={(v) => setMode(v as Mode)}
        options={[
          { value: 'list', label: 'List on marketplaces' },
          { value: 'inventory', label: 'Add to inventory' },
        ]}
        marginBottom={2}
      />
      <SelectButtons
        value={scope}
        onChange={(v) => setScope(v as Scope)}
        options={[
          { value: 'selected', label: `Selected records (${selected.length})` },
          { value: 'all', label: `${settings.view ? `All in “${settings.view.name}”` : 'All records'} (${records.length})` },
        ]}
        marginBottom={2}
      />
      {scope === 'selected' && selected.length === 0 && (
        <Text textColor="light" marginBottom={2}>
          Select rows (or cells in them) in “{table.name}” to send just those.
        </Text>
      )}

      {mode === 'list' && (
        <Box marginBottom={2}>
          <Text fontWeight="strong" marginBottom={1}>
            Marketplaces
          </Text>
          {!platforms && !platformError && <Loader scale={0.3} />}
          {platformError && <Text textColor="#d54401">{platformError}</Text>}
          {platforms?.connected.map((p) => (
            <Switch
              key={p.id}
              label={p.name}
              value={chosen.includes(p.id)}
              onChange={(on) => setPicks(on ? [...chosen, p.id] : chosen.filter((c) => c !== p.id))}
              backgroundColor="transparent"
              width="auto"
            />
          ))}
          <Text textColor="light" size="small" marginTop={1}>
            Connect more marketplaces at crossly.net → Connections.
          </Text>
        </Box>
      )}

      <Button
        variant="primary"
        icon="share1"
        disabled={busy || unsent.length === 0 || (mode === 'list' && chosen.length === 0)}
        onClick={send}
      >
        {mode === 'list' ? 'List' : 'Add'} {unsent.length} record{unsent.length === 1 ? '' : 's'}
      </Button>
      {pool.length > unsent.length && (
        <Text textColor="light" size="small" marginTop={1}>
          {pool.length - unsent.length} already sent (their Crossly ID is filled in) and will be skipped.
        </Text>
      )}

      <Heading size="small" marginTop={4}>
        Sync from Crossly
      </Heading>
      <Text textColor="light" marginBottom={2}>
        {listingIdField
          ? `Refresh status, live marketplaces and links for the ${syncable.length} listed record${syncable.length === 1 ? '' : 's'}.`
          : 'Map a “Crossly listing ID” field in Settings to sync.'}
      </Text>
      <Button icon="redo" disabled={busy || syncable.length === 0} onClick={sync}>
        Sync {syncable.length}
      </Button>

      {progress && progress.total > 0 && (
        <Box marginTop={3}>
          <ProgressBar progress={progress.done / progress.total} />
          <Text marginTop={1}>
            {progress.done} of {progress.total}
            {progress.failed ? `, ${progress.failed} failed` : ''}
          </Text>
        </Box>
      )}
      {outcome && <OutcomeNote outcome={outcome} />}
      {error && (
        <Text textColor="#d54401" marginTop={3}>
          {error}
        </Text>
      )}
    </Box>
  );
}

function OutcomeNote({ outcome }: { outcome: Outcome & { verb: string } }) {
  const ok = outcome.total - outcome.failed;
  return (
    <Box marginTop={3} padding={2} border="default" borderRadius="large">
      <Text fontWeight="strong">
        {outcome.verb} {ok} of {outcome.total}
        {outcome.skipped ? ` (${outcome.skipped} skipped)` : ''}.
      </Text>
      {outcome.errors.map((e) => (
        <Text key={e} textColor="#d54401" size="small">
          {e}
        </Text>
      ))}
      {outcome.failed > outcome.errors.length && (
        <Text textColor="light" size="small">
          The rest of the errors are in each record’s Last error field.
        </Text>
      )}
    </Box>
  );
}

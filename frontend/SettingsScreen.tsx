import {
  Box,
  Button,
  FieldPickerSynced,
  FormField,
  Heading,
  Input,
  Link,
  TablePickerSynced,
  Text,
  ViewPickerSynced,
  useBase,
  useGlobalConfig,
} from '@airtable/blocks/ui';
import React, { useEffect, useState } from 'react';
import { KEYS, isReady, readSettings } from './config';
import { createClient, describeError, type Me } from './crossly';
import { INPUT_FIELDS, OUTPUT_FIELDS } from './mapping';
import { OUTPUT_FIELD_TYPES } from './records';

export const TOKEN_HELP =
  'In Crossly, open Settings → API & webhooks → Personal access tokens and create a token with the scopes inventory:write, listings:read, listings:write and accounts:read. It starts with crossly_pat_.';

export default function SettingsScreen(props: {
  token: string;
  onToken: (token: string) => void;
  onDone: () => void;
}) {
  const base = useBase();
  const config = useGlobalConfig();
  const settings = readSettings(base, config);
  const canEdit = config.hasPermissionToSet();

  return (
    <Box padding={3} maxWidth="640px">
      <Heading size="large">Crossly</Heading>
      <Text textColor="light" marginBottom={3}>
        List records on every marketplace Crossly supports, or add them to your Crossly inventory, then sync status
        and links back into the base.
      </Text>

      <TokenSection token={props.token} onToken={props.onToken} />

      <Heading size="small" marginTop={4}>
        Table
      </Heading>
      {!canEdit && (
        <Text textColor="light" marginBottom={2}>
          Only collaborators who can edit this base can change these settings.
        </Text>
      )}
      <FormField label="Table with your items">
        <TablePickerSynced globalConfigKey={KEYS.table} />
      </FormField>
      {settings.table && (
        <FormField label="View (optional: send only the records it shows)">
          <ViewPickerSynced table={settings.table} globalConfigKey={KEYS.view} shouldAllowPickingNone />
        </FormField>
      )}

      {settings.table && (
        <>
          <Heading size="small" marginTop={4}>
            Fields Crossly reads
          </Heading>
          <Text textColor="light" marginBottom={2}>
            Title is required. Price is required to list (not to add to inventory). Photos can be an attachment field
            or links. Condition understands words like New, NWT, Like new, Used, Good, Fair.
          </Text>
          {INPUT_FIELDS.map((f) => (
            <FormField key={f.key} label={'required' in f && f.required ? `${f.label} (required)` : f.label}>
              <FieldPickerSynced
                table={settings.table}
                globalConfigKey={KEYS.input(f.key)}
                shouldAllowPickingNone
                placeholder="Not used"
              />
            </FormField>
          ))}

          <Heading size="small" marginTop={4}>
            Fields Crossly writes
          </Heading>
          <Text textColor="light" marginBottom={2}>
            Text or URL fields. Map at least Crossly listing ID: it is what keeps a record from being listed twice and
            what Sync reads. Fields left unmapped are not written.
          </Text>
          {OUTPUT_FIELDS.map((f) => (
            <FormField key={f.key} label={f.label} description={f.hint}>
              <FieldPickerSynced
                table={settings.table}
                globalConfigKey={KEYS.output(f.key)}
                allowedTypes={OUTPUT_FIELD_TYPES}
                shouldAllowPickingNone
                placeholder="Not written"
              />
            </FormField>
          ))}
        </>
      )}

      <Button
        variant="primary"
        marginTop={3}
        disabled={!props.token || !isReady(settings)}
        onClick={props.onDone}
      >
        Done
      </Button>
      {!isReady(settings) && (
        <Text textColor="light" marginTop={2}>
          Pick a table and its title field to continue.
        </Text>
      )}
    </Box>
  );
}

function TokenSection(props: { token: string; onToken: (token: string) => void }) {
  const [draft, setDraft] = useState('');
  const [me, setMe] = useState<Me | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let live = true;
    setMe(null);
    if (props.token) {
      createClient(props.token)<Me>('/v1/me')
        .then((m) => live && setMe(m))
        .catch((e) => live && setError(describeError(e)));
    }
    return () => {
      live = false;
    };
  }, [props.token]);

  const connect = async () => {
    const token = draft.trim();
    if (!token) return;
    setBusy(true);
    setError('');
    try {
      await createClient(token)<Me>('/v1/me');
      props.onToken(token);
      setDraft('');
    } catch (e) {
      setError(describeError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Box border="thick" borderRadius="large" padding={3}>
      <Heading size="small">Your Crossly account</Heading>
      {props.token ? (
        <>
          <Text marginBottom={2}>
            {me ? `Connected as ${me.displayName || me.email || 'your Crossly account'}.` : 'Connected.'} The token is
            kept in this browser only, never in the base.
          </Text>
          <Button onClick={() => props.onToken('')}>Disconnect</Button>
        </>
      ) : (
        <>
          <Text textColor="light" marginBottom={2}>
            {TOKEN_HELP} Each collaborator connects their own account; the token stays in this browser and is never
            saved to the base.{' '}
            <Link href="https://crossly.net/docs" target="_blank">
              API docs
            </Link>
          </Text>
          <FormField label="Personal access token">
            <Input type="password" value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="crossly_pat_…" />
          </FormField>
          <Button variant="primary" onClick={connect} disabled={busy || !draft.trim()}>
            {busy ? 'Checking…' : 'Connect'}
          </Button>
        </>
      )}
      {error && (
        <Text textColor="#d54401" marginTop={2}>
          {error}
        </Text>
      )}
    </Box>
  );
}

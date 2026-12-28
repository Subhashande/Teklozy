import { quoteFilterValue } from './lib/database.js';
import { withDeadline } from './lib/httpClient.js';

/** Google Sheets is a copy. Supabase is the record, so nothing here may fail a saved registration. */

const SYNC_DEADLINE_MS = 10_000;
export const SYNC_BATCH_SIZE = 200;

const messageOf = (error) => (error instanceof Error ? error.message : 'Google Sheets sync failed.');

async function recordSyncState(db, table, ids, state) {
  try {
    await db.update(table, state, { params: { id: `in.(${ids.map(quoteFilterValue).join(',')})` } });
    return true;
  } catch (error) {
    console.error('[Sheets Sync] could not store sync state', table, error);
    return false;
  }
}

/** Copies one just-saved record. If Google is slow or down, the backfill picks it up later. */
export async function syncSavedRecord({ db, table, id, sync, extraState = {}, deadlineMs = SYNC_DEADLINE_MS }) {
  try {
    await withDeadline(sync(), deadlineMs, 'Google Sheets did not answer in time.');
    const syncedAt = new Date().toISOString();
    await recordSyncState(db, table, [id], {
      sheets_synced: true,
      sheets_sync_error: null,
      sheets_synced_at: syncedAt,
      ...extraState,
    });
    return { synced: true, syncedAt, error: null };
  } catch (error) {
    console.error('[Sheets Sync Error]', table, id, error);
    await recordSyncState(db, table, [id], {
      sheets_synced: false,
      sheets_sync_error: messageOf(error),
      ...extraState,
    });
    // The reason is stored for the team. The student only needs to know that it is pending.
    return { synced: false, error: 'Google Sheets sync is pending.' };
  }
}

/**
 * Copies records that are not in the sheet yet, oldest first and in batches, so one run stays
 * inside Google's quota and the function's time limit. `hasMore` says whether to run it again.
 *
 * @param append  writes one group of rows to one worksheet and returns a result for each row
 * @param groupBy decides which rows can be written together
 */
export async function syncPendingRows({ db, table, append, groupBy = () => 'all', stateFor = () => ({}) }) {
  const rows = await db.select(table, {
    select: '*',
    sheets_synced: 'eq.false',
    order: 'created_at.asc',
    limit: String(SYNC_BATCH_SIZE),
  });

  const groups = new Map();
  for (const row of rows) {
    const key = groupBy(row);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }

  const results = [];
  for (const [key, group] of groups) {
    const ids = group.map((row) => row.id);
    try {
      const synced = await append(group, key);
      await recordSyncState(db, table, ids, {
        sheets_synced: true,
        sheets_sync_error: null,
        sheets_synced_at: new Date().toISOString(),
        ...stateFor(key),
      });
      results.push(...synced);
    } catch (error) {
      const message = messageOf(error);
      await recordSyncState(db, table, ids, { sheets_synced: false, sheets_sync_error: message });
      results.push(...ids.map((id) => ({ id, synced: false, error: message })));
    }
  }
  return { count: rows.length, hasMore: rows.length === SYNC_BATCH_SIZE, results };
}

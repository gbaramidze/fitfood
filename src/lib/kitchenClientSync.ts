import { KitchenClient } from '@/types/kitchen';

/** Client changes made on this device that the cloud has not confirmed yet (client ids). */
export interface PendingClients {
  saved: string[];
  deleted: string[];
}

export const NO_PENDING: PendingClients = { saved: [], deleted: [] };

/**
 * Cloud list + this device's copy. The cloud wins, except for changes this device has not managed
 * to send. A client that is only in the device's copy was deleted on another device: it must not be
 * written back, otherwise every open tablet restores what another one has just deleted.
 */
export function mergeClients(remote: KitchenClient[], local: KitchenClient[], pending: PendingClients) {
  const toSave = local.filter(c => pending.saved.includes(c.id));
  // a deletion stays on the list until the cloud no longer returns the client
  const toDelete = pending.deleted.filter(id => remote.some(c => c.id === id));

  const mine = new Map(toSave.map(c => [c.id, c]));
  const remoteIds = new Set(remote.map(c => c.id));
  const clients = [
    ...toSave.filter(c => !remoteIds.has(c.id)),
    ...remote.filter(c => !toDelete.includes(c.id)).map(c => mine.get(c.id) || c),
  ];

  return { clients, toSave, toDelete, pending: { saved: toSave.map(c => c.id), deleted: toDelete } };
}

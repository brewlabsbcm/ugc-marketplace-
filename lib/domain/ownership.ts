/**
 * Campaign ownership, from the prompt ("Campaign ownership"). The person who
 * creates a campaign owns it, automatically; there is no owner dropdown. A
 * transfer is asked by the owner and the other person must accept; until
 * then nothing changes. Pending transfers show in both people's to-do lists.
 * A Super Admin reassigning without acceptance is one of the prompt's "to
 * confirm" items; it is allowed here only for a Super Admin and is recorded.
 * No imports.
 */
import type { StaffRole } from '@/lib/permissions';

export type TransferState = 'pending' | 'accepted' | 'declined' | 'cancelled';

export interface Transfer {
  fromId: string;
  toId: string;
  state: TransferState;
}

export type TransferCheck = { ok: true } | { ok: false; reason: string };

/** Who may ask to give a campaign to someone: its current owner only. */
export function canRequestTransfer(actorId: string, ownerId: string | null, toId: string, hasPending: boolean): TransferCheck {
  if (ownerId === null) return { ok: false, reason: 'This campaign has no owner. A Super Admin assigns one.' };
  if (actorId !== ownerId) return { ok: false, reason: 'Only the owner can hand a campaign over.' };
  if (toId === ownerId) return { ok: false, reason: 'They already own it.' };
  if (hasPending) return { ok: false, reason: 'A hand-over is already waiting for an answer.' };
  return { ok: true };
}

/** Only the person it was offered to can accept or decline; only the sender can cancel. Nothing else moves. */
export function canAnswerTransfer(actorId: string, t: Transfer, answer: 'accept' | 'decline' | 'cancel'): TransferCheck {
  if (t.state !== 'pending') return { ok: false, reason: 'That hand-over was already answered.' };
  if (answer === 'cancel') return actorId === t.fromId ? { ok: true } : { ok: false, reason: 'Only the sender can cancel it.' };
  return actorId === t.toId ? { ok: true } : { ok: false, reason: 'Only the person it was offered to can answer.' };
}

/** The owner after the answer. Declined and cancelled leave the owner exactly as it was. */
export function ownerAfter(currentOwnerId: string | null, t: Transfer, answer: 'accept' | 'decline' | 'cancel'): string | null {
  return answer === 'accept' && t.state === 'pending' ? t.toId : currentOwnerId;
}

/** A Super Admin may reassign without acceptance (to confirm). Anyone else may not. */
export function canForceReassign(role: StaffRole): boolean {
  return role === 'super_admin';
}

/** Both people see a pending transfer in their to-do list. */
export function transferInTodoOf(personId: string, t: Transfer): boolean {
  return t.state === 'pending' && (t.fromId === personId || t.toId === personId);
}

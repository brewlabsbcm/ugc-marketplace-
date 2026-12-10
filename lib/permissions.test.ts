import { describe, expect, it } from 'vitest';
import {
  CAPABILITY_ROLES,
  STAFF_ROLES,
  appearsInTodoOf,
  can,
  canDropOrCancel,
  canRunCampaign,
  canSeeCampaign,
  isStaffRole,
  type Capability,
} from './permissions';

describe('role table (docs/BCN_PROTOTYPE_PROMPT.md, Roles)', () => {
  it('has exactly three roles', () => {
    expect([...STAFF_ROLES]).toEqual(['super_admin', 'finance_hr', 'executor']);
    expect(isStaffRole('owner')).toBe(false);
    expect(isStaffRole('team')).toBe(false);
  });

  it('only Super Admin sees platform health and manages staff', () => {
    for (const c of ['platform.health', 'staff.manage'] as Capability[]) {
      expect(CAPABILITY_ROLES[c]).toEqual(['super_admin']);
    }
  });

  it('bank details, PAN and recording payments: Super Admin and Finance + HR, never Executor', () => {
    expect(can('super_admin', 'payments.bank_and_pan')).toBe(true);
    expect(can('finance_hr', 'payments.bank_and_pan')).toBe(true);
    expect(can('executor', 'payments.bank_and_pan')).toBe(false);
    expect(can('executor', 'payments.record')).toBe(false);
    expect(can('executor', 'payments.view_status')).toBe(true);
  });

  it('Finance + HR can only view campaigns, not create, run, drop or approve', () => {
    expect(can('finance_hr', 'campaigns.view_all')).toBe(true);
    for (const c of ['campaigns.create', 'campaigns.run', 'campaigns.drop_or_cancel', 'creators.approve', 'brands.create'] as Capability[]) {
      expect(can('finance_hr', c)).toBe(false);
    }
  });
});

describe('campaign scope', () => {
  const mine = { ownerId: 'me' };
  const theirs = { ownerId: 'other' };
  const unowned = { ownerId: null };

  it('Executor sees and runs only their own campaigns', () => {
    expect(canSeeCampaign('executor', 'me', mine)).toBe(true);
    expect(canSeeCampaign('executor', 'me', theirs)).toBe(false);
    expect(canRunCampaign('executor', 'me', theirs)).toBe(false);
    expect(canDropOrCancel('executor', 'me', theirs)).toBe(false);
    expect(canDropOrCancel('executor', 'me', mine)).toBe(true);
  });

  it('Super Admin sees and runs all', () => {
    expect(canSeeCampaign('super_admin', 'me', theirs)).toBe(true);
    expect(canRunCampaign('super_admin', 'me', theirs)).toBe(true);
    expect(canDropOrCancel('super_admin', 'me', unowned)).toBe(true);
  });

  it('Finance + HR sees all, runs none', () => {
    expect(canSeeCampaign('finance_hr', 'me', theirs)).toBe(true);
    expect(canRunCampaign('finance_hr', 'me', mine)).toBe(false);
    expect(canDropOrCancel('finance_hr', 'me', mine)).toBe(false);
  });
});

describe('To-do scope', () => {
  it('Executor: own only. Super Admin: own plus unowned. Finance + HR: no campaigns', () => {
    expect(appearsInTodoOf('executor', 'me', { ownerId: 'me' })).toBe(true);
    expect(appearsInTodoOf('executor', 'me', { ownerId: null })).toBe(false);
    expect(appearsInTodoOf('super_admin', 'me', { ownerId: null })).toBe(true);
    expect(appearsInTodoOf('super_admin', 'me', { ownerId: 'other' })).toBe(false);
    expect(appearsInTodoOf('finance_hr', 'me', { ownerId: 'me' })).toBe(false);
  });
});

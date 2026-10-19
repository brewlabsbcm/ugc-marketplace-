/**
 * Every domain type in the app, aliased off the generated schema types in
 * lib/database.types.ts. Nothing here restates a table by hand. Change a
 * column, regenerate, and the app stops compiling at the places that care.
 */

import type { Database } from './database.types';

export type {
  CreatorStatus,
  BrandStatus,
  BriefDecision,
  DeliverableType,
  DeliverableStatus,
  DeliverableRejectedBy,
  ShippingStatus,
  SocialPlatform,
  BriefApplicationStatus,
  BriefOrigin,
  BriefReviewStatus,
  ShootCapacity,
  ContentFormat,
  BriefApprovalStatus,
} from './database.types';

type Tables = Database['public']['Tables'];

export type Creator = Tables['creators']['Row'];
export type CreatorInsert = Tables['creators']['Insert'];
export type CreatorUpdate = Tables['creators']['Update'];

export type Brand = Tables['brands']['Row'];
export type BrandInsert = Tables['brands']['Insert'];
export type Brief = Tables['briefs']['Row'];
export type BriefInsert = Tables['briefs']['Insert'];
export type BriefCreator = Tables['brief_creators']['Row'];
export type Deliverable = Tables['deliverables']['Row'];

export type Category = Tables['categories']['Row'];
export type ContentStyle = Tables['content_styles']['Row'];

export type SocialProfile = Tables['creator_social_profiles']['Row'];
export type SampleLink = Tables['creator_sample_links']['Row'];

export type AdminNote = Tables['admin_notes']['Row'];

export type AgreementAcceptance = Tables['creator_agreement_acceptances']['Row'];

export type PayoutDetails = Tables['creator_payout_details']['Row'];
export type ShippingAddress = Tables['creator_shipping_addresses']['Row'];
export type BriefApproval = Tables['brief_approvals']['Row'];
export type BriefApplication = Tables['brief_applications']['Row'];

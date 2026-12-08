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
  ContentFormat,
  BriefApprovalStatus,
  CampaignStatus,
  OfferState,
  OfferParty,
  OfferOutcome,
  InvoiceStatus,
  PaymentMethod,
  PaymentStatus,
} from './database.types';

type Tables = Database['public']['Tables'];

export type Creator = Tables['creators']['Row'];

export type Brand = Tables['brands']['Row'];
export type Brief = Tables['briefs']['Row'];
export type Deliverable = Tables['deliverables']['Row'];

export type Category = Tables['categories']['Row'];
export type ContentStyle = Tables['content_styles']['Row'];

export type SocialProfile = Tables['creator_social_profiles']['Row'];
export type SampleLink = Tables['creator_sample_links']['Row'];

export type AdminNote = Tables['admin_notes']['Row'];

export type PayoutDetails = Tables['creator_payout_details']['Row'];
export type ShippingAddress = Tables['creator_shipping_addresses']['Row'];
export type BriefApproval = Tables['brief_approvals']['Row'];

/** Migration 0057: campaigns, deals, offers, invoices, payments. */
export type Campaign = Tables['campaigns']['Row'];
export type CampaignCreator = Tables['campaign_creators']['Row'];
export type Deal = Tables['brief_creator_tracking']['Row'];
export type DealOffer = Tables['deal_offers']['Row'];
export type VideoComment = Tables['video_comments']['Row'];
export type Invoice = Tables['invoices']['Row'];
export type Payment = Tables['payments']['Row'];
export type CampaignStats = Database['public']['Views']['campaign_stats']['Row'];

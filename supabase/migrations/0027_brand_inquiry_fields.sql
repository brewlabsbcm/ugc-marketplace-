-- ============================================================================
-- Two new required fields on the brand "Contact us" form (/for-brands):
-- what kind of help they're after, and whether their business is currently
-- active. Existing columns (company_name/contact_name/email/phone/message)
-- are reused as-is — this is purely additive, same "no self-serve, service
-- role only" RLS shape brand_inquiries already has (migration 0022).
-- ============================================================================

-- "Anything you'd like us to know?" is now optional in the form — the
-- original 1-4000 check (migration 0022) required at least one character.
alter table brand_inquiries
  drop constraint brand_inquiries_message_check,
  add constraint brand_inquiries_message_check check (length(trim(message)) <= 4000);

alter table brand_inquiries
  add column help_type text not null default 'Something else'
    check (help_type in (
      'UGC Content Creation',
      'Influencer/Creator Partnerships',
      'Performance Marketing',
      'Paid Social Campaigns',
      'Something else'
    )),
  add column business_status text not null default 'Business is currently active'
    check (business_status in ('Business is currently active', 'Business is not yet active'));

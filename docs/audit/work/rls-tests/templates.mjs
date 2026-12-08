import { id } from './lib.mjs';
const cat2 = `(select id from categories order by slug offset 1 limit 1)`;
const cat1 = `(select id from categories order by slug limit 1)`;
// each: (X) => { pre, sql }   X = family object from F()
export const INSERTS = {
  admin_notes: X => ({ sql: `insert into admin_notes (creator_id, author, note) values ('${X.creator}','${id('D',1)}','n')` }),
  admin_session_cutoffs: X => ({ sql: `insert into admin_session_cutoffs (email) values ('zz-${X.f.toLowerCase()}@x.test')` }),
  admins: X => ({ sql: `insert into admins (user_id, email) values ('${id('S',1)}','stranger@x.test')` }),
  brand_inquiries: X => ({ sql: `insert into brand_inquiries (company_name, contact_name, email, message) values ('Co','P','p@co.test','m')` }),
  brands: X => ({ sql: `insert into brands (name, contact_email, auth_user_id) values ('NewBrand ${X.f}','n@b.test','${id('S',1)}')` }),
  brief_applications: X => ({ sql: `insert into brief_applications (brief_id, creator_id) values ('${X.b4}','${X.creator}')` }),
  brief_approvals: X => ({ sql: `insert into brief_approvals (brief_id, creator_id, stage_label) values ('${X.b1}','${X.creator}','Script2')` }),
  brief_creator_tracking: X => ({ pre: `set local session_replication_role = replica; update invoices set status='void' where campaign_id='${X.camp}'; set local session_replication_role = origin; insert into brief_creators (brief_id, creator_id) values ('${X.b4}','${X.creator}')`, sql: `insert into brief_creator_tracking (brief_id, creator_id, offer_state, videos, rate_per_video) values ('${X.b4}','${X.creator}','offered',1,100)` }),
  brief_creators: X => ({ sql: `insert into brief_creators (brief_id, creator_id) values ('${X.b4}','${X.creator}')` }),
  brief_events: X => ({ sql: `insert into brief_events (brief_id, creator_id, kind, summary) values ('${X.b1}','${X.creator}','note','s')` }),
  brief_messages: X => ({ sql: `insert into brief_messages (brief_id, author, body) values ('${X.b1}','brand','hello')` }),
  brief_pricing: X => ({ sql: `insert into brief_pricing (brief_id, creator_pay) values ('${X.b2}', 1000)` }),
  brief_reference_files: X => ({ sql: `insert into brief_reference_files (brief_id, path, name, size, content_type) values ('${X.b1}','${X.b1}/n.png','n.png',1,'image/png')` }),
  brief_target_categories: X => ({ sql: `insert into brief_target_categories (brief_id, category_id) values ('${X.b3}', ${cat2})` }),
  briefs: X => ({ sql: `insert into briefs (brand_id, title, created_by, campaign_id, origin, review_status, open_for_applications) values ('${X.brand}','New brief','x','${X.camp2}','brand','draft',false)` }),
  campaign_creators: X => ({ sql: `insert into campaign_creators (campaign_id, creator_id) values ('${X.camp2}','${X.creator}')` }),
  campaign_finance: X => ({ pre: `delete from campaign_finance where campaign_id='${X.camp2}'`, sql: `insert into campaign_finance (campaign_id, creator_budget, brand_fee) values ('${X.camp2}', 1, 1)` }),
  campaigns: X => ({ sql: `insert into campaigns (brand_id, name) values ('${X.brand}','New camp')` }),
  categories: X => ({ sql: `insert into categories (slug, label) values ('zz-new','ZZ')` }),
  content_styles: X => ({ sql: `insert into content_styles (slug, label) values ('zz-new','ZZ')` }),
  creator_agreement_acceptances: X => ({ sql: `insert into creator_agreement_acceptances (creator_id, agreement_version) values ('${X.creator}', 99)` }),
  creator_categories: X => ({ sql: `insert into creator_categories (creator_id, category_id) values ('${X.creator}', ${cat2})` }),
  creator_instagram: X => ({ sql: `insert into creator_instagram (creator_id, ig_user_id, username) values (null,'igx','ux')` }),
  creator_messages: X => ({ sql: `insert into creator_messages (brief_id, creator_id, author, body) values ('${X.b1}','${X.creator}','creator','hello')` }),
  creator_payout_details: X => ({ pre: `delete from creator_payout_details where creator_id='${X.creator}'`, sql: `insert into creator_payout_details (creator_id, account_holder_name, bank_name, account_number, ifsc, pan_number) values ('${X.creator}','Acc Holder','Bank','123456789012','HDFC0001234','ABCDE1234F')` }),
  creator_sample_links: X => ({ sql: `insert into creator_sample_links (creator_id, url) values ('${X.creator}','https://n.test/x')` }),
  creator_shipping_addresses: X => ({ pre: `delete from creator_shipping_addresses where creator_id='${X.creator}'`, sql: `insert into creator_shipping_addresses (creator_id, recipient_name, phone, address_line1, city, state, pincode) values ('${X.creator}','Rec Name','+919999999999','Addr 1','City','State','400001')` }),
  creator_social_profiles: X => ({ sql: `insert into creator_social_profiles (creator_id, platform, handle) values ('${X.creator}','website','h')` }),
  creators: X => ({ sql: `insert into creators (full_name, city, phone, email, shoot_setup, turnaround, rate_band, status) values ('Self Made','Pune','+919999999994','s@x.test','phone','48h','under_10k','approved')` }),
  deal_offers: X => ({ pre: `insert into brief_creators (brief_id, creator_id) values ('${X.b4}','${X.creator}')`, sql: `insert into deal_offers (brief_id, creator_id, from_party, videos, fee_per_video, created_by) values ('${X.b4}','${X.creator}','bcn',1,100,'x')` }),
  deliverable_revisions: X => ({ sql: `insert into deliverable_revisions (deliverable_id, revision, content, submitted_at, status) values ('${X.video}', 99, 'x', now(), 'pending_admin')` }),
  deliverables: X => ({ pre: `delete from deliverables where id='${X.video}'`, sql: `insert into deliverables (brief_id, creator_id, type, content, status, revision) values ('${X.b1}','${X.creator}','video','https://v.test/new','pending_admin',1)` }),
  email_log: X => ({ sql: `insert into email_log (to_email, subject, delivered) values ('a@b.test','s',true)` }),
  invoices: X => ({ pre: `set local session_replication_role = replica; update invoices set status='void' where campaign_id='${X.camp}'; set local session_replication_role = origin; update invoices set status='void' where false`, sql: `insert into invoices (campaign_id, creator_id, number, subtotal, total) values ('${X.camp}','${X.creator}','INV-NEW',${X.amount},${X.amount})` }),
  leads: X => ({ sql: `insert into leads (name, brand_name, email) values ('n','b','e@x.test')` }),
  option_items: X => ({ sql: `insert into option_items (list, value, label) values ('language','zz','ZZ')` }),
  payments: X => ({ pre: `delete from payments where invoice_id='${X.inv}'; set local session_replication_role = replica; update invoices set status='sent' where id='${X.inv}'; set local session_replication_role = origin`, sql: `insert into payments (invoice_id, amount, recorded_by) values ('${X.inv}', ${X.amount}, 'x')` }),
  rate_limit_hits: X => ({ sql: `insert into rate_limit_hits (key, window_start, count) values ('zz', now(), 1)` }),
  staff_accounts: X => ({ sql: `insert into staff_accounts (email, name, role) values ('new@bcn.test','New Staff','owner')` }),
  system_events: X => ({ sql: `insert into system_events (level, source, message, fingerprint) values ('error','x','m','fp-new')` }),
  video_comments: X => ({ sql: `insert into video_comments (deliverable_id, brief_id, author, author_name, body) values ('${X.video}','${X.b1}','brand','n','b')` }),
};

// what the PRODUCT RULES allow, per actor kind, own family only. I=insert U=update D=delete
export const ALLOW_WRITE = {
  creator: {
    creators: 'U', creator_sample_links: 'IUD', creator_social_profiles: 'IUD', creator_payout_details: 'IUD',
    creator_shipping_addresses: 'IUD', creator_agreement_acceptances: 'I', brief_applications: 'I', creator_messages: 'I', deliverables: 'IU',
  },
  brand: { briefs: 'IUD', brief_messages: 'I', brief_approvals: 'U' },
  admin: { categories: 'IUD', content_styles: 'IUD', creators: 'U', creator_categories: 'IUD', admin_notes: 'IUD', brands: 'IUD', briefs: 'IUD', brief_creators: 'IUD', brief_target_categories: 'IUD', deliverables: 'IUD' },
  service: 'ALL',
};

// Who may READ the table under product rules (own family rows only unless 'global'/'market')
export const ALLOW_READ = {
  admin_notes: 'admin', admin_session_cutoffs: 'none', admins: 'admin', brand_inquiries: 'none', brands: 'brand',
  brief_applications: 'creator', brief_approvals: 'brand', brief_creator_tracking: 'none', brief_creators: 'creator,brand', brief_events: 'none',
  brief_messages: 'brand', brief_pricing: 'market', brief_reference_files: 'none', brief_target_categories: 'global', briefs: 'creator,brand',
  campaign_creators: 'creator', campaign_finance: 'none', campaign_stats: 'none', campaigns: 'creator,brand',
  categories: 'global', content_styles: 'global', option_items: 'global',
  creator_agreement_acceptances: 'creator', creator_categories: 'creator', creator_instagram: 'none', creator_messages: 'creator',
  creator_payout_details: 'creator', creator_sample_links: 'creator', creator_shipping_addresses: 'creator', creator_social_profiles: 'creator', creators: 'creator',
  deal_offers: 'none', deliverable_revisions: 'creator', deliverables: 'creator,brand', email_log: 'none', invoices: 'creator', leads: 'none', payments: 'creator',
  rate_limit_hits: 'none', staff_accounts: 'none', system_events: 'none', video_comments: 'none',
};

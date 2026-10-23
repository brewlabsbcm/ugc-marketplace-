-- ============================================================================
-- Removes the availability feature entirely — the Available/Not available
-- toggle, shoot-capacity chips, and the older free-text availability note
-- it replaced (migrations 0001, 0028). No longer offered to creators or
-- shown to admin in any form.
-- ============================================================================

alter table creators drop column if exists availability;
alter table creators drop column if exists shoot_capacity;

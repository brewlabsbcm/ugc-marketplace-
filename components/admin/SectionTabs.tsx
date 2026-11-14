import Tabs, { type TabLink } from '@/components/shared/Tabs';

export type SectionTab = TabLink;

/** The views of one admin section, each its own page: Briefs (Requests,
 *  Active), Brands (Active, Leads), Creators. */
export default function SectionTabs({ tabs, label }: { tabs: SectionTab[]; label: string }) {
  return <Tabs tabs={tabs} label={label} />;
}

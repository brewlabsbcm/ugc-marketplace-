import Tabs from '@/components/shared/Tabs';
import { ROUTES } from '@/lib/routes';

/** Settings' sections, each its own page. System health is owners only. */
export default function SettingsTabs({ active, owner }: { active: 'account' | 'lists' | 'health'; owner: boolean }) {
  const tabs = [
    { label: owner ? 'Account and team' : 'Account', href: ROUTES.admin.settings, active: active === 'account' },
    { label: 'Lists', href: ROUTES.admin.lists, active: active === 'lists' },
    ...(owner ? [{ label: 'System health', href: ROUTES.admin.health, active: active === 'health' }] : []),
  ];
  return <Tabs tabs={tabs} label="Settings sections" />;
}

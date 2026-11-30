import Tabs from '@/components/shared/Tabs';
import { ROUTES } from '@/lib/routes';

/** Settings' sections, each its own page. Team and System health are owners only. */
export default function SettingsTabs({ active, owner }: { active: 'account' | 'team' | 'lists' | 'health'; owner: boolean }) {
  const tabs = [
    { label: 'Account', href: ROUTES.admin.settings, active: active === 'account' },
    ...(owner ? [{ label: 'Team and roles', href: ROUTES.admin.team, active: active === 'team' }] : []),
    { label: 'Lists', href: ROUTES.admin.lists, active: active === 'lists' },
    ...(owner ? [{ label: 'System health', href: ROUTES.admin.health, active: active === 'health' }] : []),
  ];
  return <Tabs tabs={tabs} label="Settings sections" />;
}

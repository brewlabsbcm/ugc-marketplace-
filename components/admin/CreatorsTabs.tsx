import Tabs from '@/components/shared/Tabs';
import { ROUTES } from '@/lib/routes';

export type CreatorsTab = 'applications' | 'all';

/** Applications and All creators, each its own address (?tab=all), so
 *  Back, refresh and links land on the right one. */
export default function CreatorsTabs({ active, applications }: { active: CreatorsTab; applications: number }) {
  return (
    <Tabs
      label="Creators"
      tabs={[
        { label: 'Applications', href: ROUTES.admin.creators, active: active === 'applications', count: applications, hot: applications > 0 },
        { label: 'All creators', href: `${ROUTES.admin.creators}?tab=all`, active: active === 'all' },
      ]}
    />
  );
}

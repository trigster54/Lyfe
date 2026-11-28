import type { LucideIcon } from 'lucide-react';
import type { LyfeModule } from '../core/modules';
import { ComingSoon, PageHeader } from '../ui/Card';

/** A module that is planned but not built yet: shows what's coming. */
export function placeholder(opts: {
  id: string;
  name: string;
  shortName: string;
  subtitle: string;
  icon: LucideIcon;
  tint: string;
  phase: number;
  primary?: boolean;
  features: string[];
}): LyfeModule {
  const Screen = () => (
    <>
      <PageHeader title={opts.name} subtitle={opts.subtitle} />
      <ComingSoon phase={opts.phase} features={opts.features} />
    </>
  );
  return { ...opts, Screen };
}

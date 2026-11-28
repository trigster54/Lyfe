import type { ComponentType } from 'react';
import type { LucideIcon } from 'lucide-react';

/**
 * A Lyfe module. Each one owns its screen, its stored collections (prefixed
 * with its id, e.g. "health.checkin") and an optional card for Overview.
 * Add or remove a module by editing the list in modules/index.ts.
 */
export interface LyfeModule {
  id: string;
  name: string;
  shortName: string;
  icon: LucideIcon;
  /** CSS colour token used for this module's accents. */
  tint: string;
  /** Roadmap phase in which the module becomes fully featured. */
  phase: number;
  Screen: ComponentType;
  OverviewCard?: ComponentType;
  /** Shown in the phone's bottom bar (max 4 plus "More"). */
  primary?: boolean;
}

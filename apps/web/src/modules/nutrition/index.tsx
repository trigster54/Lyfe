import { Apple } from 'lucide-react';
import { placeholder } from '../placeholder';

export const nutrition = placeholder({
  id: 'nutrition',
  name: 'Nutrition',
  shortName: 'Food',
  subtitle: 'Fuel that matches your day',
  icon: Apple,
  tint: 'var(--food)',
  phase: 1,
  primary: true,
  features: [
    'Calorie and macro targets that follow your WHOOP strain and recovery',
    'Food log by search or barcode scan',
    'Pantry with best-before dates (Phase 2)',
    'Meal plans that use food expiring soonest first, plus a shopping list (Phase 2)',
  ],
});

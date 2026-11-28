import { Dumbbell } from 'lucide-react';
import { placeholder } from '../placeholder';

export const training = placeholder({
  id: 'training',
  name: 'Training',
  shortName: 'Train',
  subtitle: 'Your plan and your coach',
  icon: Dumbbell,
  tint: 'var(--train)',
  phase: 2,
  primary: true,
  features: [
    'Weekly training plan for gym, runs and sport',
    'Sessions that adapt to your recovery',
    'Progress tracking and personal bests',
    'Coach chat for questions and plan changes',
  ],
});

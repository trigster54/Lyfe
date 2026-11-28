import { Wallet } from 'lucide-react';
import { placeholder } from '../placeholder';

export const finance = placeholder({
  id: 'finance',
  name: 'Finance',
  shortName: 'Money',
  subtitle: 'Assets, budgets and bills',
  icon: Wallet,
  tint: 'var(--money)',
  phase: 4,
  features: [
    'Net worth across accounts, savings, investments and other assets',
    'Budgets by category and a monthly report',
    'Subscriptions and upcoming bills',
    'Bank statement import, then UK Open Banking',
  ],
});

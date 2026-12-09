import type { ReactNode } from 'react';
import { Tag, type Tone } from '../ui';

type Variant =
  | 'active'
  | 'inactive'
  | 'assigned'
  | 'unassigned'
  | 'admin'
  | 'volunteer'
  | 'organisation'
  | 'individual'
  | 'male'
  | 'female'
  | 'other'
  | 'success'
  | 'warning';

const TONE: Record<Variant, Tone> = {
  active: 'green',
  success: 'green',
  assigned: 'green',
  inactive: 'gray',
  unassigned: 'gray',
  other: 'gray',
  warning: 'amber',
  admin: 'purple',
  volunteer: 'blue',
  organisation: 'purple',
  individual: 'blue',
  male: 'blue',
  female: 'pink',
};

export default function Badge({ variant, children }: { variant: Variant; children: ReactNode }) {
  return <Tag tone={TONE[variant] ?? 'gray'}>{children}</Tag>;
}

import type { ReactNode } from 'react';
import { formatBangladeshPhone, isBangladeshDemoPhone } from '@doctor-tracker/shared';

export function PhoneNumber({ value, icon }: { value: string; icon?: ReactNode }) {
  const label = formatBangladeshPhone(value);
  return isBangladeshDemoPhone(value) ? (
    <span>
      {icon}
      {label}
    </span>
  ) : (
    <a href={`tel:${value.replace(/[^\d+]/g, '')}`}>
      {icon}
      {icon ? <span>{label}</span> : label}
    </a>
  );
}

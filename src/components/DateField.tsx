import { useState } from 'react';

import { Button } from '@/components/Button';
import { MonthCalendar } from '@/components/MonthCalendar';
import { PickerField, Popup } from '@/components/PickerField';
import { type DateKey, formatDay } from '@/tasks/schedule';

type Props = {
  label: string;
  value: DateKey;
  today: DateKey;
  onChange: (value: DateKey) => void;
  /** Use 'ground' on top of a card. */
  tone?: 'card' | 'ground';
};

export function DateField({ label, value, today, onChange, tone }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <PickerField label={label} tone={tone} value={formatDay(value)} onPress={() => setOpen(true)} />
      {open ? (
        <Popup title={label} onClose={() => setOpen(false)}>
          <MonthCalendar
            selected={[value]}
            today={today}
            startAt={value}
            onPick={(day) => {
              setOpen(false);
              onChange(day);
            }}
          />
          <Button label="Cancel" kind="plain" tone="ground" onPress={() => setOpen(false)} />
        </Popup>
      ) : null}
    </>
  );
}

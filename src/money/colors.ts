/**
 * Colors for telling accounts apart. Each one is clear on a light and a dark card, and
 * neighbors in this order stay distinct for people with color blindness.
 */
export const accountColors = [
  { value: 'green', label: 'Green', color: '#5E8C1A' },
  { value: 'blue', label: 'Blue', color: '#2F7FD6' },
  { value: 'pink', label: 'Pink', color: '#D6457F' },
  { value: 'orange', label: 'Orange', color: '#D97706' },
  { value: 'purple', label: 'Purple', color: '#A24BCB' },
  { value: 'red', label: 'Red', color: '#C4513A' },
  { value: 'violet', label: 'Violet', color: '#6A55D9' },
  { value: 'teal', label: 'Teal', color: '#0A938C' },
] as const;
export type AccountColor = (typeof accountColors)[number]['value'];

export const colorOf = ({ color }: { color: AccountColor }) =>
  (accountColors.find(({ value }) => value === color) ?? accountColors[0]).color;

/** The first color no other account has, or the next in turn once all are taken. */
export const nextColor = (accounts: readonly { color: AccountColor }[]): AccountColor =>
  (accountColors.find(({ value }) => !accounts.some(({ color }) => color === value)) ??
    accountColors[accounts.length % accountColors.length]).value;

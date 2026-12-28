import Svg, { Path } from 'react-native-svg';

const paths = {
  today: 'M4 11l8-7 8 7v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19zM9.5 20v-5h5v5',
  timetable:
    'M8 5h8a4 4 0 0 1 4 4v7.5a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4zM4 10.5h16M8.5 3v4M15.5 3v4',
  notes: 'M14 4H8a4 4 0 0 0-4 4v8a4 4 0 0 0 4 4h8a4 4 0 0 0 4-4v-6M11 13l1-3 7-7 2 2-7 7z',
  money:
    'M7 6h10a4 4 0 0 1 4 4v5.5a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V10a4 4 0 0 1 4-4zM21 11h-4a2 2 0 0 0 0 4h4M6 6l9-3v3',
  food: 'M4 11h16a8 8 0 0 1-16 0zM8 20h8M9 7c0-2 2-2 2-4M14 7c0-2 2-2 2-4',
  cup: 'M5 9h11v5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16 10.5h1.5a2.5 2.5 0 0 1 0 5H16M8.5 3.5v2.5M12.5 3.5v2.5',
  search: 'M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 1 0 0-13zM15.7 15.7l4.3 4.3',
  heading: 'M6 5v14M18 5v14M6 12h12',
  bullets: 'M9.5 6.5H20M9.5 12H20M9.5 17.5H20M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01',
  numbers: 'M10.5 6.5H20M10.5 12H20M10.5 17.5H20M4 5.5L5.5 4.5v5M4 15.2c.3-1.6 2.8-1.5 2.8.1 0 1.2-2.8 2.4-2.8 4.2h3',
  checklist: 'M12 7H20M12 17H20M3.5 7l1.8 1.8L8.8 5M3.5 17l1.8 1.8L8.8 15',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5',
  restore: 'M4.5 4.5v5h5M5 9.5a7.8 7.8 0 1 1-.6 4.5',
  pin: 'M9 4h6l-1 6 3 3v2H7v-2l3-3zM12 15v5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  close: 'M7 7l10 10M17 7L7 17',
  swap: 'M8 4.5v15M8 4.5L4.5 8M8 4.5L11.5 8M16 19.5v-15M16 19.5L12.5 16M16 19.5l3.5-3.5',
  people:
    'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 1 0 0 7zM3 19.5a6 6 0 0 1 12 0M16 4.8a3.5 3.5 0 0 1 0 6.4M17.8 14.3a6 6 0 0 1 3.2 5.2',
  check: 'M6 12.5l4 4 8-9',
  back: 'M14.5 5.5L8 12l6.5 6.5',
  next: 'M9.5 5.5L16 12l-6.5 6.5',
  settings:
    'M4 7h8.8M17.2 7H20M4 17h2.8M11.2 17H20M15 4.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 1 0 0-4.4zM9 14.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 1 0 0-4.4z',
};

export type IconName = keyof typeof paths;

export function Icon({ name, color, size = 22 }: { name: IconName; color: string; size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

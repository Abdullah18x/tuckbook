/** Colors from the approved design. Pastels stay the same in both modes. */
const pastels = {
  lavender: '#B9ADF7',
  sky: '#B5DDFA',
  butter: '#FADD84',
  mint: '#B4E4C8',
  pink: '#F9BFD1',
  /** Text and icons placed on a pastel. */
  onPastel: '#1B1730',
  navIcon: '#C9C4DF',
};

export const light = {
  ...pastels,
  ground: '#F3F4F9',
  card: '#FFFFFF',
  ink: '#1B1730',
  grey: '#656179',
  night: '#1D1838',
  onNight: '#FFFFFF',
  navCircle: '#322C52',
  accent: '#5B48C2',
  onAccent: '#FFFFFF',
  accentSoft: '#EBE7FE',
  danger: '#A8325A',
  line: '#E0E0EC',
  /** Lifts buttons off whatever is behind them. */
  buttonShadow: '0 1px 2px rgba(27, 23, 48, 0.12), 0 4px 12px rgba(27, 23, 48, 0.18)',
  /** Graph colors, checked against the card for contrast and color blindness. */
  moneyIn: '#5B48C2',
  moneyOut: '#D9608C',
  /** Dots beside ingredients. Words always say the same thing. */
  inStock: '#2E9E6B',
  toCheck: '#E0A100',
  outOfStock: '#D64545',
};

export type Palette = typeof light;

export const dark: Palette = {
  ...pastels,
  ground: '#110F1B',
  card: '#1E1B2D',
  ink: '#F5F3FC',
  grey: '#ABA6C0',
  night: '#2C2744',
  onNight: '#FFFFFF',
  navCircle: '#3D3759',
  accent: '#B9ADF7',
  onAccent: '#1B1730',
  accentSoft: '#352D5C',
  danger: '#F9BFD1',
  line: '#322E45',
  // A shadow hardly shows on a dark screen, so a thin light edge helps.
  buttonShadow: '0 0 0 1px rgba(255, 255, 255, 0.1), 0 4px 12px rgba(0, 0, 0, 0.6)',
  moneyIn: '#8B7AEE',
  inStock: '#6FD3A0',
  toCheck: '#FADD84',
  outOfStock: '#F07C7C',
  moneyOut: '#D9608C',
};

/** The colors a class can have. */
export const classColors = [
  { value: 'sky', label: 'Blue', color: pastels.sky },
  { value: 'lavender', label: 'Lavender', color: pastels.lavender },
  { value: 'butter', label: 'Yellow', color: pastels.butter },
  { value: 'mint', label: 'Green', color: pastels.mint },
  { value: 'pink', label: 'Pink', color: pastels.pink },
] as const;

export type Pastel = 'lavender' | 'sky' | 'butter' | 'mint' | 'pink';

export const fonts = {
  regular: 'HostGrotesk_400Regular',
  medium: 'HostGrotesk_500Medium',
  semibold: 'HostGrotesk_600SemiBold',
};

/**
 * For text fields. Browsers draw a border around the field in use, which phones do not.
 * The style has to change too, because browsers ignore a width of 0 on their own border.
 */
export const noOutline = { outlineStyle: 'solid', outlineWidth: 0 } as const;

/** Space the floating tab bar takes up above the bottom safe area. */
export const TAB_BAR_HEIGHT = 64;
export const TAB_BAR_MARGIN = 20;

/** Room for the icon and the longest name, "Timetable". */
const OPEN = 132;
/** The circle around an icon. Buttons never get narrower than this. */
export const CIRCLE = 42;

/**
 * Exact places for the tab buttons. They are worked out here rather than left to the phone,
 * because sharing out the space again on each tap went wrong on Android, and pushed the last ones off the bar.
 */
export function tabBarLayout(width: number, count: number) {
  const open = Math.max(CIRCLE, Math.min(OPEN, width - (count - 1) * CIRCLE));
  const closed = count > 1 ? (width - open) / (count - 1) : 0;
  return {
    open,
    closed,
    /** The left edge and width of a button while the one at `active` is open. */
    place: (index: number, active: number) => ({
      left: index * closed + (index > active ? open - closed : 0),
      width: index === active ? open : closed,
    }),
  };
}

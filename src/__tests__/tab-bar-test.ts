import { CIRCLE, tabBarLayout } from '@/components/tabBarLayout';

// Phones from 320 to 480 wide, less the margins and padding of the bar.
describe.each([320, 360, 384, 412, 480])('on a phone %i wide', (phone) => {
  const width = phone - 54;
  const layout = tabBarLayout(width, 5);

  it.each([0, 1, 2, 3, 4])('fits every button when number %i is open', (active) => {
    const places = [0, 1, 2, 3, 4].map((index) => layout.place(index, active));
    expect(places[0].left).toBe(0);
    places.forEach(({ left, width: size }, index) => {
      const end = places[index + 1]?.left ?? width;
      expect(left + size).toBeCloseTo(end);
      expect(size).toBeGreaterThanOrEqual(CIRCLE);
    });
    expect(places[active].width).toBe(layout.open);
  });
});

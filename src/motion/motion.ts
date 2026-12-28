import { Easing, FadeIn, FadeInDown, LinearTransition, ReduceMotion } from 'react-native-reanimated';

/**
 * Short enough that nothing ever waits for an animation. Phones set to reduce motion skip them.
 */
const QUICK = 120;
const SWIFT = 200;

/** Starts fast and settles gently. */
export const settle = Easing.bezier(0.2, 0.8, 0.2, 1);
export const swift = { duration: SWIFT, easing: settle, reduceMotion: ReduceMotion.System };
export const quick = { duration: QUICK, easing: settle, reduceMotion: ReduceMotion.System };

/** For something that joins, leaves or moves within a list. */
export const appear = FadeIn.duration(SWIFT).reduceMotion(ReduceMotion.System);
export const move = LinearTransition.duration(SWIFT).easing(settle).reduceMotion(ReduceMotion.System);
/** For the card in a pop-up. The pop-up itself fades in, so this only slides and the card can never be left invisible. */
export const rise = FadeInDown.duration(SWIFT)
  .easing(settle)
  .withInitialValues({ opacity: 1, transform: [{ translateY: 14 }] })
  .reduceMotion(ReduceMotion.System);

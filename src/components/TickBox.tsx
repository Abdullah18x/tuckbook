import { Pressable, StyleSheet } from 'react-native';

import { Tick } from '@/motion/Tick';

type Props = { label: string; done: boolean; onToggle: () => void };

/** A round tick, with a larger area to tap. */
export function TickBox({ label, done, onToggle }: Props) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityLabel={label} aria-checked={done} onPress={onToggle} style={styles.toggle}>
      <Tick done={done} size={26} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  toggle: { width: 48, minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});

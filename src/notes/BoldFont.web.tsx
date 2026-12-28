import { HostGrotesk_700Bold } from '@expo-google-fonts/host-grotesk/700Bold';
import { useFonts } from 'expo-font';

/** Browsers barely thicken a font that has no bold version, so bold text in a note uses a real one. */
export function BoldFont() {
  const [loaded] = useFonts({ HostGrotesk_700Bold });
  if (!loaded) return null;
  return <style>{'.ProseMirror :is(b, strong, h2) { font-family: HostGrotesk_700Bold; font-weight: normal; }'}</style>;
}

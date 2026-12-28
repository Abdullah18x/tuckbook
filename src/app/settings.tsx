import { router } from 'expo-router';
import { useState } from 'react';

import { BackupCard } from '@/backup/BackupCard';
import { AppText } from '@/components/AppText';
import { ChoiceChips } from '@/components/ChoiceChips';
import { RoundButton } from '@/components/RoundButton';
import { Screen } from '@/components/Screen';
import type { ThemePreference } from '@/db/settings';
import { useTheme } from '@/theme/ThemeProvider';

const themeOptions = [
  { value: 'light', label: 'Light' },
  { value: 'dark', label: 'Dark' },
  { value: 'system', label: 'Match phone' },
] as const;

export default function SettingsScreen() {
  const { preference, setPreference } = useTheme();
  const [failed, setFailed] = useState(false);

  const changeTheme = async (next: ThemePreference) => {
    try {
      await setPreference(next);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  };

  const goBack = () => (router.canGoBack() ? router.back() : router.replace('/'));

  return (
    <Screen title="Settings" left={<RoundButton icon="back" label="Back" onPress={goBack} />}>
      <BackupCard />
      <AppText variant="heading" accessibilityRole="header">
        Appearance
      </AppText>
      <ChoiceChips label="Appearance" options={themeOptions} value={preference} onChange={changeTheme} />
      {failed ? <AppText accessibilityRole="alert">That change could not be saved. Please try again.</AppText> : null}
    </Screen>
  );
}

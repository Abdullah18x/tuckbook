import { router } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Rings } from '@/components/HeroCard';
import { groupByCurrency } from '@/money/analytics';
import { colorOf } from '@/money/colors';
import { formatMoney, getCurrency } from '@/money/currencies';
import type { Account } from '@/money/money';
import { PressScale } from '@/motion/PressScale';
import { useTheme } from '@/theme/ThemeProvider';

/** Every account, with a total for each currency that has more than one. */
export function AccountsCard({ accounts }: { accounts: Account[] }) {
  const { colors } = useTheme();
  const groups = groupByCurrency(accounts);
  const shared = groups.filter((group) => group.accounts.length > 1);
  // An account alone in its currency is its own total, so these sit side by side to save room.
  const single = groups.flatMap((group) => (group.accounts.length === 1 ? group.accounts : []));
  return (
    <View style={[styles.card, { backgroundColor: colors.mint }]}>
      <Rings />
      {shared.map((group) => (
        <View key={group.currency} style={styles.group}>
          <View>
            <AppText variant="caption" color={colors.onPastel}>
              {`Total in ${getCurrency(group.currency).name}`}
            </AppText>
            <AppText variant="hero" color={colors.onPastel} numberOfLines={1} adjustsFontSizeToFit>
              {formatMoney(group.total, group.currency)}
            </AppText>
          </View>
          <Tiles accounts={group.accounts} />
        </View>
      ))}
      {single.length > 0 ? (
        <View style={styles.group}>
          {shared.length > 0 ? (
            <AppText variant="caption" color={colors.onPastel}>
              Other currencies
            </AppText>
          ) : null}
          <Tiles accounts={single} />
        </View>
      ) : null}
    </View>
  );
}

function Tiles({ accounts }: { accounts: Account[] }) {
  return (
    <View style={styles.grid}>
      {accounts.map((account) => (
        <AccountTile key={account.id} account={account} />
      ))}
    </View>
  );
}

/** Shrinks a long balance to fit its tile. About 13 characters fit at full size. */
const ROOM = 17 * 13;

function AccountTile({ account }: { account: Account }) {
  const { colors } = useTheme();
  const balance = formatMoney(account.balance, account.currency);
  return (
    <PressScale
      to={0.97}
      accessibilityRole="button"
      accessibilityLabel={`Edit ${account.name}, ${balance}`}
      onPress={() => router.push({ pathname: '/account', params: { id: String(account.id) } })}
      style={styles.tile}>
      <View style={[styles.stripe, { backgroundColor: colorOf(account) }]} />
      <AppText variant="caption" numberOfLines={1} color={colors.onPastel}>
        {account.name}
      </AppText>
      <AppText
        variant="heading"
        numberOfLines={1}
        adjustsFontSizeToFit
        color={colors.onPastel}
        style={{ fontSize: Math.min(17, ROOM / balance.length) }}>
        {balance}
      </AppText>
    </PressScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 26, padding: 16, gap: 18 },
  group: { gap: 8 },
  // Always two columns, so a tile on its own is the same size as the rest.
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  tile: {
    width: '48.5%',
    borderRadius: 18,
    paddingLeft: 20,
    paddingRight: 10,
    paddingVertical: 12,
    backgroundColor: '#FFFFFF',
    boxShadow: '0 4px 12px rgba(27, 23, 48, 0.16)',
  },
  stripe: { position: 'absolute', left: 8, top: 12, bottom: 12, width: 5, borderRadius: 3 },
});

import { router } from 'expo-router';
import { Fragment, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { DateField } from '@/components/DateField';
import { Problem } from '@/components/Form';
import { HeroCard } from '@/components/HeroCard';
import { Icon } from '@/components/Icon';
import { RoundButton } from '@/components/RoundButton';
import { eatenKcal, formatKcal, type Meal, mealLabel, mealsOn, mealTypes, nextMeal } from '@/food/food';
import { RecipeHints } from '@/food/RecipeHints';
import { type Hint, recipeHints } from '@/food/stock';
import { useAttempt } from '@/food/useAttempt';
import { WhatsLeft } from '@/food/WhatsLeft';
import { usePlanner } from '@/planner/PlannerProvider';
import { addDays, type DateKey, formatDay, relativeDay } from '@/tasks/schedule';
import { useTheme } from '@/theme/ThemeProvider';

type Props = { day: DateKey; onDay: (day: DateKey) => void };

/** Everything eaten and planned on one day. */
export function MealDay({ day, onDay }: Props) {
  const { meals, recipes, stock, now, today, setMealEaten } = usePlanner();
  const { run, problem } = useAttempt();
  /** The meal just eaten, to ask what it used up. The question opens where it was tapped. */
  const [justEaten, setJustEaten] = useState<{ meal: Meal; from: 'hero' | 'row' } | null>(null);
  const shown = mealsOn(meals, day);
  const next = day === today ? nextMeal(shown, now) : null;
  const relative = relativeDay(day, today);

  const setEaten = async (meal: Meal, eaten: boolean, from: 'hero' | 'row') => {
    if (await run(() => setMealEaten(meal.id, eaten))) setJustEaten(eaten ? { meal, from } : null);
  };
  const recipeOf = (meal: Meal) => recipes.find(({ id }) => id === meal.recipeId);
  const used = justEaten?.meal.date === day ? recipeOf(justEaten.meal) : undefined;
  const whatsLeft = used ? <WhatsLeft recipe={used} onDone={() => setJustEaten(null)} /> : null;
  const hintsFor = (meal: Meal) => {
    const recipe = meal.eaten ? undefined : recipeOf(meal);
    return recipe ? recipeHints(recipe, stock) : [];
  };

  return (
    <>
      <View style={styles.days}>
        <RoundButton icon="back" label="Previous day" onPress={() => onDay(addDays(day, -1))} />
        <DateField
          label={relative === formatDay(day) ? 'Day' : relative}
          value={day}
          today={today}
          onChange={onDay}
        />
        <RoundButton icon="next" label="Next day" onPress={() => onDay(addDays(day, 1))} />
      </View>
      <Problem text={problem} />
      {next ? (
        <HeroCard
          color="pink"
          tag={`${mealLabel(next.type)}, planned`}
          title={next.title}
          body={next.kcal === null ? 'Tap below once you’ve had it.' : formatKcal(next.kcal)}>
          <View style={styles.eat}>
            <Button label="I ate this" kind="pastelDark" onPress={() => setEaten(next, true, 'hero')} />
          </View>
        </HeroCard>
      ) : (
        <DaySummary meals={shown} />
      )}
      {justEaten?.from === 'hero' ? whatsLeft : null}
      {mealTypes.map(({ value, label }) => {
        const ofType = shown.filter((meal) => meal.type === value);
        return ofType.length > 0 ? (
          ofType.map((meal) => (
            <Fragment key={meal.id}>
              <MealRow
                meal={meal}
                hints={hintsFor(meal)}
                onToggle={day <= today ? () => setEaten(meal, !meal.eaten, 'row') : undefined}
              />
              {justEaten?.from === 'row' && justEaten.meal.id === meal.id ? whatsLeft : null}
            </Fragment>
          ))
        ) : (
          <EmptyRow
            key={value}
            label={label}
            detail={day > today ? 'Not planned' : 'Nothing yet'}
            onAdd={() => router.push({ pathname: '/meal', params: { date: day, type: value } })}
          />
        );
      })}
      {day === today ? <Tomorrow onOpen={() => onDay(addDays(today, 1))} /> : null}
    </>
  );
}

function DaySummary({ meals }: { meals: Meal[] }) {
  const eaten = meals.filter((meal) => meal.eaten).length;
  const planned = meals.length - eaten;
  const kcal = eatenKcal(meals);
  if (meals.length === 0) {
    return <HeroCard color="pink" title="No meals yet" body="Add what you ate, or plan ahead." />;
  }
  const counts = [eaten > 0 ? `${eaten} eaten` : null, planned > 0 ? `${planned} planned` : null].filter(Boolean);
  return (
    <HeroCard
      color="pink"
      title={kcal === null ? `${meals.length} ${meals.length === 1 ? 'meal' : 'meals'}` : formatKcal(kcal)}
      body={counts.join(', ')}
    />
  );
}

function MealRow({ meal, hints, onToggle }: { meal: Meal; hints: Hint[]; onToggle?: () => void }) {
  const { colors } = useTheme();
  const { type, title, kcal, eaten } = meal;
  const detail = [mealLabel(type), eaten ? null : 'planned', kcal === null ? null : formatKcal(kcal)]
    .filter(Boolean)
    .join(', ');
  return (
    <View style={[styles.row, { backgroundColor: colors.card }]}>
      <Badge meal={type} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={[`Edit ${title}`, detail, ...hints.map(({ text }) => text)].join(', ')}
        onPress={() => router.push({ pathname: '/meal', params: { id: String(meal.id) } })}
        style={styles.text}>
        <AppText variant="label" style={styles.name}>
          {title}
        </AppText>
        <AppText variant="caption">{detail}</AppText>
        <RecipeHints hints={hints} />
      </Pressable>
      {onToggle ? (
        <Pressable
          accessibilityRole="checkbox"
          accessibilityLabel={`Ate ${title}`}
          aria-checked={eaten}
          onPress={onToggle}
          style={styles.toggle}>
          <View
            style={[
              styles.box,
              eaten ? { backgroundColor: colors.accent, borderColor: colors.accent } : { borderColor: colors.grey },
            ]}>
            {eaten ? <Icon name="check" color={colors.onAccent} size={16} /> : null}
          </View>
        </Pressable>
      ) : null}
    </View>
  );
}

function EmptyRow({ label, detail, onAdd }: { label: string; detail: string; onAdd: () => void }) {
  const { colors } = useTheme();
  return (
    <View style={[styles.row, { backgroundColor: colors.card }]}>
      <Badge />
      <View style={styles.text}>
        <AppText variant="label" style={styles.name}>
          {label}
        </AppText>
        <AppText variant="caption">{detail}</AppText>
      </View>
      <RoundButton icon="plus" label={`Add ${label.toLowerCase()}`} tone="ground" onPress={onAdd} />
    </View>
  );
}

/** Leave `meal` out when there is nothing there yet. */
function Badge({ meal }: { meal?: Meal['type'] }) {
  const { colors } = useTheme();
  const background = !meal ? colors.ground : meal === 'breakfast' ? colors.butter : colors.pink;
  return (
    <View style={[styles.badge, { backgroundColor: background }]}>
      <Icon name={meal === 'breakfast' ? 'cup' : 'food'} color={meal ? colors.onPastel : colors.grey} />
    </View>
  );
}

function Tomorrow({ onOpen }: { onOpen: () => void }) {
  const { colors } = useTheme();
  const { meals, today } = usePlanner();
  const planned = mealsOn(meals, addDays(today, 1));
  return (
    <View style={[styles.tomorrow, { backgroundColor: colors.card }]}>
      <AppText variant="heading" accessibilityRole="header">
        Tomorrow
      </AppText>
      {mealTypes.map(({ value, label }) => {
        const names = planned.filter((meal) => meal.type === value).map((meal) => meal.title);
        if (value === 'snack' && names.length === 0) return null;
        return (
          <View key={value} style={styles.line}>
            <AppText variant="caption">{label}</AppText>
            <AppText
              variant="label"
              color={names.length > 0 ? colors.ink : colors.grey}
              style={styles.planned}>
              {names.join(', ') || 'Not planned'}
            </AppText>
          </View>
        );
      })}
      <Button label="Plan tomorrow" kind="plain" tone="ground" onPress={onOpen} />
    </View>
  );
}

const styles = StyleSheet.create({
  days: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  eat: { marginTop: 8 },
  row: { minHeight: 72, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  badge: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, minHeight: 48, justifyContent: 'center' },
  name: { fontSize: 16 },
  toggle: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  box: { width: 26, height: 26, borderRadius: 13, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  tomorrow: { borderRadius: 22, padding: 16, gap: 10 },
  line: { flexDirection: 'row', justifyContent: 'space-between', gap: 16 },
  planned: { flexShrink: 1, textAlign: 'right' },
});

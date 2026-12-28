import { router } from 'expo-router';
import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Problem } from '@/components/Form';
import { HeroCard } from '@/components/HeroCard';
import type { GroceryInput } from '@/food/food';
import { AddRow, ItemRow, ItemTable } from '@/food/ItemTable';
import { LevelButton } from '@/food/LevelButton';
import { findByName } from '@/food/stock';
import { useAttempt } from '@/food/useAttempt';
import { Glide } from '@/motion/Glide';
import { usePlanner } from '@/planner/PlannerProvider';

/** Everything at home. It stays in name order, so a row never moves while its level is being changed. */
export function StockList() {
  const { stock, saveStock } = usePlanner();
  const { run, problem } = useAttempt();
  const [already, setAlready] = useState<string | null>(null);

  const add = async (item: GroceryInput) => {
    const same = findByName(stock, item.title);
    setAlready(same?.title ?? null);
    return same ? false : run(() => saveStock({ ...item, level: 'in' }));
  };

  return (
    <>
      <Problem text={already ? `${already} is already in your list below.` : problem} />
      <ItemTable last="Left">
        <AddRow onAdd={add} />
        {stock.map((item) => (
          <Glide key={item.id}>
            <ItemRow
              item={item}
              onOpen={() => router.push({ pathname: '/stock-item', params: { id: String(item.id) } })}>
              <LevelButton
                compact
                title={item.title}
                level={item.level}
                onChange={(level) => run(() => saveStock({ ...item, level }, item.id))}
              />
            </ItemRow>
          </Glide>
        ))}
      </ItemTable>
      {stock.length === 0 ? (
        <HeroCard color="pink" title="Nothing in stock" body="Groceries move here once you tick them off. You can also add what you already have." />
      ) : (
        <AppText variant="caption">Tap In, Low or Out when something runs down.</AppText>
      )}
    </>
  );
}

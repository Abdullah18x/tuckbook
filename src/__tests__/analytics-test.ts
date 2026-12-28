import { type BalanceHistory, balanceHistory, groupByCurrency, splitRange, sumFlow, totalBy, within } from '@/money/analytics';
import type { Account, Transaction } from '@/money/money';
import { formatRange, type RangeChoice, readRange, resolveRange } from '@/money/range';
import { addDays } from '@/tasks/schedule';

const TODAY = '2026-12-28';
const account = (id: number, over: Partial<Account> = {}): Account => ({
  id,
  name: `Account ${id}`,
  currency: 'GBP',
  opening: 10000,
  color: 'green',
  openedOn: '2026-12-10',
  balance: 10000,
  hasEntries: false,
  ...over,
});
let nextId = 1;
const entry = (accountId: number, direction: 'in' | 'out', amount: number, date: string): Transaction => ({
  id: nextId++,
  accountId,
  direction,
  amount,
  date,
  title: '',
  category: direction === 'in' ? 'pay' : 'food',
});

describe('dates', () => {
  it.each<[string, RangeChoice, string, number, string, string]>([
    ['this month', { kind: 'monthly', day: 1 }, TODAY, 0, '2026-12-01', '2026-12-31'],
    ['after the start day', { kind: 'monthly', day: 20 }, TODAY, 0, '2026-12-20', '2027-01-19'],
    ['before the start day', { kind: 'monthly', day: 20 }, '2026-12-19', 0, '2026-11-20', '2026-12-19'],
    ['on the start day', { kind: 'monthly', day: 20 }, '2026-12-20', 0, '2026-12-20', '2027-01-19'],
    ['one month back', { kind: 'monthly', day: 20 }, TODAY, 1, '2026-11-20', '2026-12-19'],
    ['a short month', { kind: 'monthly', day: 31 }, '2027-03-01', 0, '2027-02-28', '2027-03-30'],
    ['three weeks', { kind: 'last', count: 3, unit: 'weeks' }, TODAY, 0, '2026-12-08', '2026-12-28'],
    ['three months', { kind: 'last', count: 3, unit: 'months' }, TODAY, 0, '2026-09-29', '2026-12-28'],
    ['own dates in the wrong order', { kind: 'custom', from: '2026-12-05', to: '2026-12-01' }, TODAY, 0, '2026-12-01', '2026-12-05'],
  ])('covers %s', (_, choice, today, back, from, to) => {
    expect(resolveRange(choice, today, back)).toEqual({ from, to });
  });

  it('never overlaps or skips a day between periods', () => {
    const choices: RangeChoice[] = [
      { kind: 'monthly', day: 1 },
      { kind: 'monthly', day: 30 },
      { kind: 'last', count: 1, unit: 'months' },
      { kind: 'last', count: 5, unit: 'weeks' },
    ];
    for (const today of ['2027-03-31', '2028-02-29', TODAY]) {
      for (const choice of choices) {
        for (let back = 0; back < 14; back++) {
          const earlier = resolveRange(choice, today, back + 1);
          expect(addDays(earlier.to, 1)).toBe(resolveRange(choice, today, back).from);
          expect(earlier.from <= earlier.to).toBe(true);
        }
      }
    }
  });

  it('splits dates into bars that cover each day once', () => {
    const ranges: [string, string, number][] = [
      ['2026-12-01', '2026-12-01', 1],
      ['2026-12-01', '2026-12-14', 14],
      ['2026-12-01', '2026-12-31', 5],
      ['2026-01-31', '2026-12-28', 11],
      ['2020-01-01', '2026-12-28', 7],
    ];
    for (const [from, to, count] of ranges) {
      const parts = splitRange({ from, to });
      expect(parts).toHaveLength(count);
      expect([parts[0].from, parts[count - 1].to]).toEqual([from, to]);
      parts.slice(1).forEach((part, index) => expect(part.from).toBe(addDays(parts[index].to, 1)));
    }
  });

  it('falls back to this month when the saved choice is unusable', () => {
    const good: RangeChoice = { kind: 'last', count: 3, unit: 'weeks' };
    expect(readRange(JSON.stringify(good))).toEqual(good);
    const bad = [null, 'oops', '{}', '{"kind":"monthly","day":32}', '{"kind":"last","count":0,"unit":"weeks"}',
      '{"kind":"last","count":2,"unit":"years"}', '{"kind":"custom","from":"2026-99-99","to":5}'];
    for (const text of bad) expect(readRange(text)).toEqual({ kind: 'monthly', day: 1 });
  });

  it('adds years only when they are needed', () => {
    expect(formatRange({ from: '2026-12-20', to: '2027-01-19' }, TODAY)).not.toMatch(/20\d\d/);
    expect(formatRange({ from: '2025-12-20', to: '2026-01-19' }, TODAY)).toMatch(/2025.*2026/);
  });
});

describe('totals', () => {
  it('never adds two currencies together', () => {
    const groups = groupByCurrency([account(1), account(2, { currency: 'EUR', balance: 700 }), account(3, { balance: 50 })]);
    expect(groups.map(({ currency, total }) => [currency, total])).toEqual([['GBP', 10050], ['EUR', 700]]);
  });

  it('adds up money in and out, including both end days', () => {
    const items = [
      entry(1, 'in', 500, '2026-12-01'),
      entry(1, 'out', 200, '2026-12-31'),
      entry(1, 'out', 999, '2027-01-01'),
    ];
    const inside = within(items, { from: '2026-12-01', to: '2026-12-31' });
    expect(sumFlow(inside)).toEqual({ in: 500, out: 200 });
    expect(totalBy(items, ({ category }) => category)).toEqual([{ key: 'food', total: 1199 }, { key: 'pay', total: 500 }]);
  });
});

describe('money over time', () => {
  const december = { from: '2026-12-01', to: '2026-12-31' };
  const at = (history: BalanceHistory | null, day: string) => history?.days.find((point) => point.day === day)?.balance;

  it('starts with the account and stops today', () => {
    const items = [entry(1, 'out', 1000, '2026-12-15'), entry(1, 'in', 3000, '2026-12-20'), entry(9, 'in', 1, '2026-12-20')];
    const history = balanceHistory([account(1)], items, december, TODAY);
    expect(history).toMatchObject({ from: '2026-12-10', start: 10000 });
    expect(history?.days.at(-1)).toEqual({ day: TODAY, balance: 12000, change: 2000 });
    expect([at(history, '2026-12-14'), at(history, '2026-12-15')]).toEqual([10000, 9000]);
  });

  it('agrees with money in and out, even with an entry on the first day', () => {
    const items = [
      entry(1, 'out', 1000, '2026-12-15'),
      entry(1, 'in', 5000, '2026-12-18'),
      entry(1, 'out', 700, '2026-12-19'),
      entry(1, 'out', 1, '2026-12-20'),
    ];
    const range = { from: '2026-12-18', to: '2026-12-19' };
    const history = balanceHistory([account(1)], items, range, TODAY);
    const flow = sumFlow(within(items, range));
    expect(history?.start).toBe(9000);
    expect(history?.days).toEqual([
      { day: '2026-12-18', balance: 14000, change: 5000 },
      { day: '2026-12-19', balance: 13300, change: flow.in - flow.out },
    ]);
  });

  it('starts earlier for an entry from before the account was added', () => {
    const history = balanceHistory([account(1)], [entry(1, 'out', 1000, '2026-12-05')], december, TODAY);
    expect(history).toMatchObject({ from: '2026-12-05', start: 10000 });
    expect(at(history, '2026-12-05')).toBe(9000);
  });

  it('adds a second account on its own first day, without counting it as money in', () => {
    const history = balanceHistory([account(1), account(2, { openedOn: '2026-12-20' })], [], december, TODAY);
    expect([at(history, '2026-12-19'), at(history, '2026-12-20')]).toEqual([10000, 20000]);
    expect(history?.days.at(-1)?.change).toBe(0);
  });

  it('is empty for dates still to come', () => {
    expect(balanceHistory([account(1)], [], { from: '2027-01-05', to: '2027-01-09' }, TODAY)).toBeNull();
  });

  it('is empty before there was an account', () => {
    expect(balanceHistory([account(1)], [], { from: '2026-11-01', to: '2026-11-30' }, TODAY)).toBeNull();
  });
});

/** Amounts are whole numbers of the smallest unit, such as pence, so sums stay exact. */
type Currency = { code: string; name: string; digits: number };

const list: [code: string, name: string, digits?: number][] = [
  ['AED', 'UAE dirhams'],
  ['AUD', 'Australian dollars'],
  ['BDT', 'Bangladeshi taka'],
  ['BHD', 'Bahraini dinars', 3],
  ['BRL', 'Brazilian reais'],
  ['CAD', 'Canadian dollars'],
  ['CHF', 'Swiss francs'],
  ['CNY', 'Chinese yuan'],
  ['CZK', 'Czech koruna'],
  ['DKK', 'Danish kroner'],
  ['EGP', 'Egyptian pounds'],
  ['EUR', 'Euros'],
  ['GBP', 'British pounds'],
  ['HKD', 'Hong Kong dollars'],
  ['HUF', 'Hungarian forints'],
  ['IDR', 'Indonesian rupiah'],
  ['ILS', 'Israeli shekels'],
  ['INR', 'Indian rupees'],
  ['JPY', 'Japanese yen', 0],
  ['KES', 'Kenyan shillings'],
  ['KRW', 'South Korean won', 0],
  ['KWD', 'Kuwaiti dinars', 3],
  ['LKR', 'Sri Lankan rupees'],
  ['MAD', 'Moroccan dirhams'],
  ['MXN', 'Mexican pesos'],
  ['MYR', 'Malaysian ringgit'],
  ['NGN', 'Nigerian naira'],
  ['NOK', 'Norwegian kroner'],
  ['NPR', 'Nepalese rupees'],
  ['NZD', 'New Zealand dollars'],
  ['OMR', 'Omani rials', 3],
  ['PHP', 'Philippine pesos'],
  ['PKR', 'Pakistani rupees'],
  ['PLN', 'Polish zloty'],
  ['QAR', 'Qatari riyals'],
  ['RON', 'Romanian lei'],
  ['SAR', 'Saudi riyals'],
  ['SEK', 'Swedish kronor'],
  ['SGD', 'Singapore dollars'],
  ['THB', 'Thai baht'],
  ['TRY', 'Turkish lira'],
  ['UAH', 'Ukrainian hryvnias'],
  ['USD', 'US dollars'],
  ['VND', 'Vietnamese dong', 0],
  ['ZAR', 'South African rand'],
];

export const currencies: readonly Currency[] = list.map(([code, name, digits = 2]) => ({ code, name, digits }));

const byCode = new Map(currencies.map((currency) => [currency.code, currency]));

/** Falls back to two decimals, so data with an unknown code still opens. */
export const getCurrency = (code: string): Currency =>
  byCode.get(code) ?? { code, name: code, digits: 2 };

const formatters = new Map<string, (value: number) => string>();

function getFormatter(code: string) {
  const known = formatters.get(code);
  if (known) return known;
  const { digits } = getCurrency(code);
  let format: (value: number) => string;
  try {
    const intl = new Intl.NumberFormat(undefined, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    format = (value) => intl.format(value);
  } catch {
    format = (value) => `${code} ${value.toFixed(digits)}`;
  }
  formatters.set(code, format);
  return format;
}

export const formatMoney = (amount: number, code: string) =>
  getFormatter(code)(amount / 10 ** getCurrency(code).digits);

/** The sign alone, such as '£' or 'PKR'. */
export const currencySign = (code: string) => getFormatter(code)(0).replace(/[\d\s.,٠-٩٫٬\u200e\u200f]/g, '') || code;

/** An amount as someone would type it, such as '12.50'. */
export function toMoneyInput(amount: number, code: string): string {
  const { digits } = getCurrency(code);
  return (amount / 10 ** digits).toFixed(digits);
}

const LARGEST = 1e13;

/** Reads '12', '12.50', '12,50' or '1,234.50'. Undefined if it is not an amount in this currency. */
export function parseMoney(text: string, code: string): number | undefined {
  const { digits } = getCurrency(code);
  const typed = text.replace(/\s/g, '');
  const negative = typed.startsWith('-');
  const body = negative ? typed.slice(1) : typed;
  const amount = readPlain(body, digits) ?? readPlain(ungroup(body), digits);
  if (amount === undefined || amount > LARGEST) return undefined;
  return negative && amount > 0 ? -amount : amount;
}

function readPlain(text: string, digits: number): number | undefined {
  const match = /^(\d*)(?:[.,](\d*))?$/.exec(text);
  if (!match || !/\d/.test(text)) return undefined;
  const [, whole, part = ''] = match;
  if (part.length > digits) return undefined;
  return Number(whole) * 10 ** digits + Number(part.padEnd(digits, '0'));
}

/** Takes out thousands separators, including Indian-style '1,00,000'. */
function ungroup(text: string): string {
  if (/^\d{1,3}(,\d{2,3})*,\d{3}(\.\d*)?$/.test(text)) return text.replace(/,/g, '');
  if (/^\d{1,3}(\.\d{3})+(,\d*)?$/.test(text)) return text.replace(/\./g, '');
  return '';
}

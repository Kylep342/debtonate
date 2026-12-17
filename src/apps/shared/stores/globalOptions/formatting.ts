import { CurrencyCode, LanguageCode } from '@/apps/shared/stores/globalOptions/types';

export const getTodayStartMs = (): number => {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
};

export const formatLocalIsoDate = (timestamp: number): string => {
  const d = new Date(timestamp);
  const year = String(d.getFullYear()).padStart(4, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const parseBaseDateInput = (input: number | string | Date): number | null => {
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return null;
    return new Date(input.getFullYear(), input.getMonth(), input.getDate()).getTime();
  }
  if (typeof input === 'string') {
    const trimmed = input.trim();
    const isoMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]);
      const day = Number(isoMatch[3]);
      const candidate = new Date(year, month - 1, day);
      if (
        candidate.getFullYear() === year
        && candidate.getMonth() === month - 1
        && candidate.getDate() === day
      ) {
        return candidate.getTime();
      }
      return null;
    }
    const parsedMs = Date.parse(trimmed);
    if (Number.isNaN(parsedMs)) return null;
    const d = new Date(parsedMs);
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  if (typeof input === 'number' && Number.isFinite(input)) {
    const d = new Date(input);
    if (Number.isNaN(d.getTime())) return null;
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  return null;
};

export const formatMoney = (
  amount: number | bigint,
  language: LanguageCode,
  currency: CurrencyCode,
): string => (
  Intl.NumberFormat(language, {
    style: 'currency',
    currency,
  }).format(amount)
);

export const formatMoneyWithParenthetical = (
  primary: number | bigint,
  secondary: number | bigint | undefined,
  moneyFormatter: (amount: number | bigint) => string,
): string => {
  const primaryStr = moneyFormatter(primary);
  if (secondary === undefined) return primaryStr;
  return `${primaryStr} (${moneyFormatter(secondary)})`;
};

export const formatPercent = (
  amount: number | bigint,
  language: LanguageCode,
): string => (
  Intl.NumberFormat(language, {
    style: 'unit',
    unit: 'percent',
    maximumFractionDigits: 2,
  }).format(amount)
);

export const formatPeriod = (
  period: number | Date,
  asStr: boolean,
  periodsAsDates: boolean,
  baseDate: number,
  language: LanguageCode,
): string | number | Date => {
  if (period instanceof Date) {
    return asStr ? period.toLocaleDateString(language) : period;
  }

  if (periodsAsDates) {
    const anchorDate = new Date(baseDate);
    const relativeDate = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth() + period,
      anchorDate.getDate(),
    );
    return asStr ? relativeDate.toLocaleDateString(language) : relativeDate;
  }
  return period;
};

export const getCurrencySymbol = (
  currency: CurrencyCode,
  localeCode: LanguageCode,
): string => {
  const formatted = new Intl.NumberFormat(localeCode, {
    style: 'currency',
    currency,
  }).format(1);

  const match = formatted.match(/[\p{Sc}]+/u);
  return match ? match[0] : '$';
};

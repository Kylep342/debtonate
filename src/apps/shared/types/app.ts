export type Button = {
  text: string
  onClick: Function
  classes?: any
  section?: string
};

export type Menu = {
  text: string
  buttons: Array<Button>
  classes?: any
};

export type Clickable = Button | Menu;

export type Locale = {
  code: string,
  currency: string,
  flag: string,
}

export type TableHeader = {
  key: string;
  label: string;
  class?: string;
}

export type FormField = {
  key: string;
  label: string;
  type: 'number' | 'text' | 'string';
  step?: string;
  required?: boolean;
  placeholder?: string;
  hint?: string;
};

export type CardBadge = {
  text: string;
  badgeClass?: string;
};

export type CardMetricRow = {
  label: string;
  value: string | number | Date;
  tooltip?: string;
  rowClass?: string;
  labelClass?: string;
  valueClass?: string;
  badge?: CardBadge | null;
};

import { useEffect, useId, useState, type ReactNode } from 'react';
import { useI18n } from '../i18n/I18nProvider';

/* ─────────────────────────  Числовое поле  ───────────────────────── */
interface NumberFieldProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
  unit?: string;
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
  error?: string;
  disabled?: boolean;
  detail?: ReactNode;
  /** Показывать 0 как пустое поле, если 0 не является допустимым вводом. */
  showZeroAsEmpty?: boolean;
}

export function NumberField({
  label,
  value,
  onChange,
  unit,
  min,
  max,
  step = 0.01,
  hint,
  error,
  disabled,
  detail,
  showZeroAsEmpty = false,
}: NumberFieldProps) {
  const id = useId();
  const [text, setText] = useState(() => (showZeroAsEmpty && value === 0 ? '' : formatForInput(value)));

  useEffect(() => {
    setText(showZeroAsEmpty && value === 0 ? '' : formatForInput(value));
  }, [value, showZeroAsEmpty]);

  const handleChange = (next: string) => {
    setText(next);
    const parsed = Number(next.replace(',', '.').trim());
    if (next.trim() !== '' && Number.isFinite(parsed)) onChange(parsed);
  };

  return (
    <div className="field">
      <label htmlFor={id} className="field-label">
        {label}
        {unit ? <span className="unit">, {unit}</span> : null}
      </label>
      <div className="input-affix">
        <input
          id={id}
          className={`input${error ? ' invalid' : ''}`}
          type="text"
          inputMode="decimal"
          value={text}
          min={min}
          max={max}
          step={step}
          disabled={disabled}
          onChange={(e) => handleChange(e.target.value)}
          onBlur={() => {
            const parsed = Number(text.replace(',', '.').trim());
            if (!text.trim() && showZeroAsEmpty) {
              onChange(0);
            } else if (!text.trim() || !Number.isFinite(parsed)) {
              setText(showZeroAsEmpty && value === 0 ? '' : formatForInput(value));
            }
          }}
        />
        {unit ? <span className="affix">{unit}</span> : null}
      </div>
      {error ? <span className="hint error">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
      {detail}
    </div>
  );
}

/* ─────────────────────────  Текстовое поле  ───────────────────────── */
interface TextFieldProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  hint?: string;
  error?: string;
  maxLength?: number;
  type?: 'text' | 'password';
  autoComplete?: string;
}

export function TextField({
  label,
  value,
  onChange,
  placeholder,
  hint,
  error,
  maxLength = 120,
  type = 'text',
  autoComplete,
}: TextFieldProps) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input
        id={id}
        className={`input${error ? ' invalid' : ''}`}
        type={type}
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
      />
      {error ? <span className="hint error">{error}</span> : hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/* ─────────────────────────  Сегментированный переключатель  ───────────────────────── */
interface SegmentedProps<T extends string> {
  options: Array<{ value: T; label: string }>;
  value: T;
  onChange: (value: T) => void;
  label?: string;
  hint?: string;
  compact?: boolean;
}

export function Segmented<T extends string>({ options, value, onChange, label, hint, compact }: SegmentedProps<T>) {
  return (
    <div className="field">
      {label ? <span className="field-label">{label}</span> : null}
      <div className={`segmented${compact ? ' compact' : ''}`} role="group" aria-label={label}>
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            className={option.value === value ? 'active' : ''}
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
          >
            {option.label}
          </button>
        ))}
      </div>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/* ─────────────────────────  Чекбокс  ───────────────────────── */
export function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className={`toggle${checked ? ' on' : ''}`}>
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/* ─────────────────────────  Выпадающий список  ───────────────────────── */
export function SelectField<T extends string>({
  label,
  value,
  options,
  onChange,
  hint,
  disabled,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (value: T) => void;
  hint?: string;
  disabled?: boolean;
}) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select
        id={id}
        className="select"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value as T)}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/* ─────────────────────────  Бейдж источника данных  ───────────────────────── */
export function SourceBadge({ source }: { source: 'manufacturer' | 'estimate' | 'manual' }) {
  const { t } = useI18n();
  const map = {
    manufacturer: { cls: 'badge-pass', text: t('source.passport') },
    estimate: { cls: 'badge-est', text: t('source.estimate') },
    manual: { cls: 'badge-manual', text: t('source.manual') },
  } as const;
  const { cls, text } = map[source];
  return <span className={`badge ${cls}`}>{text}</span>;
}

export function formatForInput(value: number): string {
  if (!Number.isFinite(value)) return '';
  return String(Number(value.toFixed(4)));
}

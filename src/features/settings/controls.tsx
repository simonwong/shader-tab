import type { KeyboardEvent, ReactNode } from 'react';
import { SelectionMark } from '../../components/SelectionMark';

const RADIO_STEPS: Record<string, number | undefined> = {
  ArrowRight: 1,
  ArrowDown: 1,
  ArrowLeft: -1,
  ArrowUp: -1,
};

/**
 * Key handler of a radio group made of buttons in the order of `values`: arrow
 * keys move the choice and the focus. The buttons take part by giving only the
 * chosen one a `tabIndex` of 0.
 */
export const radioKeys =
  <Value,>(values: readonly Value[], value: Value, onChange: (value: Value) => void) =>
  (event: KeyboardEvent<HTMLElement>) => {
    const step = RADIO_STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = (values.indexOf(value) + step + values.length) % values.length;
    onChange(values[next]!);
    event.currentTarget.querySelectorAll<HTMLElement>('[role=radio]')[next]?.focus();
  };

/** One setting: its name and an optional line under it on the left, its control on the right. */
export function Row({
  label,
  hint,
  htmlFor,
  off,
  children,
}: {
  label: string;
  hint?: ReactNode;
  /** The control's id, when the control is a form field the label should focus. */
  htmlFor?: string;
  /** Another setting makes this one moot; its control should be disabled too. */
  off?: boolean;
  children: ReactNode;
}) {
  const Label = htmlFor ? 'label' : 'span';
  return (
    <div className="setting-row" data-off={off || undefined}>
      <Label className="setting-label" htmlFor={htmlFor}>
        <span>{label}</span>
        {hint && <small>{hint}</small>}
      </Label>
      {children}
    </div>
  );
}

export function Switch({
  label,
  checked,
  disabled,
  onChange,
}: {
  label: string;
  checked: boolean;
  disabled: boolean;
  onChange: () => void;
}) {
  return (
    <button
      className="switch"
      role="switch"
      aria-label={label}
      aria-checked={checked}
      disabled={disabled}
      onClick={onChange}
    >
      <span />
    </button>
  );
}

export function Segmented<Value extends string | number>({
  label,
  value,
  options,
  disabled,
  onChange,
}: {
  label: string;
  value: Value;
  options: readonly (readonly [Value, string])[];
  disabled: boolean;
  onChange: (value: Value) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      <SelectionMark className="segmented-mark" selector="[aria-pressed=true]" />
      {options.map(([option, text]) => (
        <button
          key={option}
          disabled={disabled}
          aria-pressed={value === option}
          onClick={() => onChange(option)}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

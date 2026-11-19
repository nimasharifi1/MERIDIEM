import { Minus, Plus } from 'lucide-react';

const stepButton = [
  'flex size-12 items-center justify-center',
  'transition-[background-color] duration-(--duration-hover) ease-meridiem',
  'hover:bg-bone disabled:pointer-events-none disabled:opacity-40',
].join(' ');

/**
 * Minus / number / plus. The number is an <output> that announces changes
 * politely to screen readers. Parent decides `max` (for example, available stock).
 */
export default function QuantityStepper({
  value,
  onChange,
  min = 1,
  max = 10,
  label = 'Quantity',
}) {
  return (
    <div
      role="group"
      aria-label={label}
      className="inline-flex h-12 items-center border border-stone"
    >
      <button
        type="button"
        aria-label="Decrease quantity"
        disabled={value <= min}
        onClick={() => onChange(value - 1)}
        className={stepButton}
      >
        <Minus size={16} strokeWidth={1.5} />
      </button>

      <output aria-live="polite" className="type-price w-10 text-center">
        {value}
      </output>

      <button
        type="button"
        aria-label="Increase quantity"
        disabled={value >= max}
        onClick={() => onChange(value + 1)}
        className={stepButton}
      >
        <Plus size={16} strokeWidth={1.5} />
      </button>
    </div>
  );
}

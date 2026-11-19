import { forwardRef, useId } from 'react';

/**
 * Text input with a bottom border only.
 *  - label: always visible above the field (never a placeholder-only label)
 *  - hint:  helper text below
 *  - error: message below; also sets aria-invalid so screen readers announce it.
 *           Color is not the only signal: the message text is always shown.
 */
const Input = forwardRef(function Input(
  { label, hint, error, id, className = '', ...props },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  const describedBy =
    [error ? errorId : null, hint ? hintId : null].filter(Boolean).join(' ') ||
    undefined;

  return (
    <div className={className}>
      <label htmlFor={inputId} className="type-label block text-umber">
        {label}
      </label>

      <input
        ref={ref}
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={describedBy}
        {...props}
        className={[
          'mt-2 block h-12 w-full rounded-none border-0 border-b bg-transparent text-body text-ink',
          'placeholder:text-umber/60 outline-none',
          'transition-[border-color] duration-(--duration-hover) ease-meridiem',
          'focus:border-b-2 focus:border-ink',
          error ? 'border-error' : 'border-stone hover:border-umber',
        ].join(' ')}
      />

      {error && (
        <p id={errorId} className="mt-2 text-small text-error">
          {error}
        </p>
      )}
      {hint && !error && (
        <p id={hintId} className="mt-2 text-small text-umber">
          {hint}
        </p>
      )}
    </div>
  );
});

export default Input;

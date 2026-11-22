import { useId } from 'react';

// Form pieces for the admin, styled like the storefront's Input (bottom border only).

const FIELD =
  'mt-2 block w-full rounded-none border-0 border-b bg-transparent text-body text-ink outline-none focus:border-b-2 focus:border-ink';

function Message({ id, error }) {
  return (
    error && (
      <p id={id} className="mt-2 text-small text-error">
        {error}
      </p>
    )
  );
}

export function Select({
  label,
  error,
  id,
  className = '',
  children,
  ...props
}) {
  const auto = useId();
  const selectId = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={selectId} className="type-label block text-umber">
        {label}
      </label>
      <select
        id={selectId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${selectId}-error` : undefined}
        {...props}
        className={`${FIELD} h-12 ${error ? 'border-error' : 'border-stone'}`}
      >
        {children}
      </select>
      <Message id={`${selectId}-error`} error={error} />
    </div>
  );
}

export function TextArea({
  label,
  error,
  id,
  rows = 4,
  className = '',
  ...props
}) {
  const auto = useId();
  const areaId = id ?? auto;
  return (
    <div className={className}>
      <label htmlFor={areaId} className="type-label block text-umber">
        {label}
      </label>
      <textarea
        id={areaId}
        rows={rows}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${areaId}-error` : undefined}
        {...props}
        className={`${FIELD} py-3 ${error ? 'border-error' : 'border-stone'}`}
      />
      <Message id={`${areaId}-error`} error={error} />
    </div>
  );
}

export function Checkbox({ label, ...props }) {
  return (
    <label className="flex cursor-pointer items-center gap-3 text-body">
      <input type="checkbox" className="size-4 accent-ink" {...props} />
      {label}
    </label>
  );
}

export function Section({ title, hint, children }) {
  return (
    <section
      aria-label={title}
      className="mt-10 border border-stone p-5 md:p-6"
    >
      <h2 className="font-display text-h3">{title}</h2>
      {hint && (
        <p className="mt-1 max-w-[62ch] text-small text-umber">{hint}</p>
      )}
      <div className="mt-6">{children}</div>
    </section>
  );
}

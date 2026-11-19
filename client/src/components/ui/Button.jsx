import { forwardRef } from 'react';

/*
  Variants:
   - primary:   clay, turns ink on hover (main call to action)
   - secondary: outlined ink, fills ink on hover
   - light:     solid ivory, for use on top of photography
*/
const variants = {
  primary:
    'border border-clay bg-clay text-ivory hover:border-ink hover:bg-ink',
  secondary:
    'border border-ink bg-transparent text-ink hover:bg-ink hover:text-ivory',
  light:
    'border border-ivory bg-ivory text-ink hover:border-bone hover:bg-bone',
};

/**
 * Button
 *  - variant:   'primary' | 'secondary' | 'light'
 *  - loading:   shows a thin progress line and blocks clicks (no double submits)
 *  - as:        render a different element, e.g. <Button as={Link} to="/shop">
 *  - fullWidth: stretch to the container
 */
const Button = forwardRef(function Button(
  {
    as: Component = 'button',
    variant = 'primary',
    loading = false,
    fullWidth = false,
    className = '',
    children,
    onClick,
    ...props
  },
  ref,
) {
  const isNativeButton = Component === 'button';

  // While loading we keep the button focusable (so focus is not lost), but
  // we cancel any click, which also stops a form from submitting twice.
  function handleClick(event) {
    if (loading) {
      event.preventDefault();
      return;
    }
    onClick?.(event);
  }

  const classes = [
    'type-label relative inline-flex h-12 select-none items-center justify-center gap-2 overflow-hidden rounded-control px-8',
    'transition-[background-color,color,border-color,scale] duration-(--duration-hover) ease-meridiem',
    'active:scale-[0.98] active:duration-(--duration-press)',
    'disabled:pointer-events-none disabled:opacity-50',
    variants[variant],
    fullWidth ? 'w-full' : '',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Component
      ref={ref}
      {...props}
      {...(isNativeButton ? { type: props.type ?? 'button' } : {})}
      onClick={handleClick}
      aria-busy={loading || undefined}
      aria-disabled={loading || undefined}
      className={classes}
    >
      {children}
      {loading && (
        <span
          aria-hidden="true"
          className="absolute inset-x-0 bottom-0 h-px animate-progress bg-current"
        />
      )}
    </Component>
  );
});

export default Button;

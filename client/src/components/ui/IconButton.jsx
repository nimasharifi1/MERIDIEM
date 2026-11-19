import { forwardRef } from 'react';

/**
 * Square 44px icon button (the minimum comfortable touch target).
 * `label` is required: icon-only buttons need an accessible name.
 *
 *   <IconButton label="Open bag"><ShoppingBag size={20} strokeWidth={1.5} /></IconButton>
 */
const IconButton = forwardRef(function IconButton(
  { label, as: Component = 'button', className = '', children, ...props },
  ref,
) {
  return (
    <Component
      ref={ref}
      {...props}
      {...(Component === 'button' ? { type: props.type ?? 'button' } : {})}
      aria-label={label}
      className={[
        'relative inline-flex size-11 items-center justify-center rounded-control text-ink',
        'transition-[background-color,scale] duration-(--duration-hover) ease-meridiem',
        'hover:bg-bone active:scale-95 active:duration-(--duration-press)',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </Component>
  );
});

export default IconButton;

import { forwardRef } from 'react';

/**
 * Uppercase label link with an underline that draws in on hover.
 * Works with react-router:  <TextLink as={Link} to="/shop">View all</TextLink>
 */
const TextLink = forwardRef(function TextLink(
  { as: Component = 'a', className = '', children, ...props },
  ref,
) {
  return (
    <Component
      ref={ref}
      {...props}
      className={['type-label link-draw inline-block', className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </Component>
  );
});

export default TextLink;

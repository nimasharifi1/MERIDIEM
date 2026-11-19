import { useId } from 'react';

/**
 * Size picker built on native radio inputs, so keyboard behavior
 * (arrow keys, Tab, screen-reader announcements) is correct for free.
 *
 *   <SizeSelector
 *     sizes={[{ value: 'S', available: true }, { value: 'M', available: false }]}
 *     value={size}
 *     onChange={setSize}
 *   />
 *
 * Out-of-stock sizes are disabled and struck through.
 */
export default function SizeSelector({
  label = 'Size',
  sizes,
  value,
  onChange,
  name,
}) {
  const autoName = useId();
  const groupName = name ?? autoName;

  return (
    <fieldset className="min-w-0">
      <legend className="type-label text-umber">
        {label}
        {value && <span className="ml-2 text-ink">{value}</span>}
      </legend>

      <div className="mt-3 flex flex-wrap gap-2">
        {sizes.map(({ value: sizeValue, available = true }) => (
          <label
            key={sizeValue}
            className="relative cursor-pointer has-disabled:cursor-not-allowed"
          >
            <input
              type="radio"
              name={groupName}
              value={sizeValue}
              checked={value === sizeValue}
              disabled={!available}
              onChange={() => onChange(sizeValue)}
              className="peer sr-only"
            />
            <span
              className={[
                'flex h-12 min-w-12 items-center justify-center border border-stone px-3 text-small',
                'transition-[background-color,color,border-color] duration-(--duration-hover) ease-meridiem',
                'hover:border-ink',
                'peer-checked:border-ink peer-checked:bg-ink peer-checked:text-ivory',
                'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
                'peer-disabled:text-umber/60 peer-disabled:line-through',
                'peer-disabled:hover:border-stone',
              ].join(' ')}
            >
              {sizeValue}
              {!available && <span className="sr-only"> (out of stock)</span>}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

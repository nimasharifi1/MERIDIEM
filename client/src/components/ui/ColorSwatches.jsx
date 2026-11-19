import { useId } from 'react';

/**
 * Color picker: 24px circles with a 1px border, plus a ring on the selected one.
 * Each swatch has a 48px touch area. Native radios again, for free keyboard support.
 *
 *   <ColorSwatches
 *     colors={[{ value: 'stone', name: 'Stone', hex: '#B8AFA0', available: true }]}
 *     value={color}
 *     onChange={setColor}
 *   />
 */
export default function ColorSwatches({
  label = 'Color',
  colors,
  value,
  onChange,
  name,
}) {
  const autoName = useId();
  const groupName = name ?? autoName;
  const selected = colors.find((c) => c.value === value);

  return (
    <fieldset className="min-w-0">
      <legend className="type-label text-umber">
        {label}
        {selected && <span className="ml-2 text-ink">{selected.name}</span>}
      </legend>

      <div className="mt-1 flex flex-wrap">
        {colors.map(
          ({ value: colorValue, name: colorName, hex, available = true }) => (
            <label
              key={colorValue}
              className="relative flex size-12 cursor-pointer items-center justify-center has-disabled:cursor-not-allowed"
            >
              <input
                type="radio"
                name={groupName}
                value={colorValue}
                checked={value === colorValue}
                disabled={!available}
                onChange={() => onChange(colorValue)}
                className="peer sr-only"
              />

              {/* Selection ring (32px) around the dot (24px) */}
              <span
                className={[
                  'flex size-8 items-center justify-center rounded-full border border-transparent',
                  'transition-[border-color] duration-(--duration-hover) ease-meridiem',
                  'peer-checked:border-ink',
                  'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
                ].join(' ')}
              >
                <span
                  className={[
                    'relative block size-6 overflow-hidden rounded-full border border-stone',
                    available ? '' : 'opacity-50',
                  ].join(' ')}
                  style={{ backgroundColor: hex }}
                >
                  {!available && (
                    <span className="absolute left-0 top-1/2 h-px w-full -rotate-45 bg-ink" />
                  )}
                </span>
              </span>

              <span className="sr-only">
                {colorName}
                {!available && ' (out of stock)'}
              </span>
            </label>
          ),
        )}
      </div>
    </fieldset>
  );
}

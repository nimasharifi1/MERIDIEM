import { useId } from 'react';
import { PRICE_RANGES } from '@/lib/filters';

function Group({ title, children }) {
  return (
    <div className="border-t border-stone py-6 first:border-t-0 first:pt-0">
      <fieldset className="min-w-0">
        <legend className="type-label mb-3 text-umber">{title}</legend>
        {children}
      </fieldset>
    </div>
  );
}

// Square checkbox/radio: native input hidden, a flat square shows the state.
function CheckRow({ type = 'checkbox', name, label, checked, onChange }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-3 text-small lg:min-h-9">
      <input
        type={type}
        name={name}
        checked={checked}
        onChange={onChange}
        className="peer sr-only"
      />
      <span
        aria-hidden="true"
        className={[
          'size-4 shrink-0 border border-stone',
          'transition-[background-color,border-color] duration-(--duration-hover) ease-meridiem',
          'peer-checked:border-ink peer-checked:bg-ink',
          'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
        ].join(' ')}
      />
      {label}
    </label>
  );
}

/**
 * The filter controls. Rendered in the desktop sidebar AND the mobile sheet
 * (only one is visible at a time), so radio names get a unique prefix.
 */
export default function FilterPanel({ filters, facets, onToggle, onPrice }) {
  const uid = useId();
  const selectedPrice = PRICE_RANGES.findIndex(
    (range) => range.min === filters.min && range.max === filters.max,
  );

  return (
    <div>
      {facets.categories.length > 0 && (
        <Group title="Category">
          {facets.categories.map((category) => (
            <CheckRow
              key={category}
              label={category}
              checked={filters.category.includes(category)}
              onChange={() => onToggle('category', category)}
            />
          ))}
        </Group>
      )}

      {facets.sizes.length > 0 && (
        <Group title="Size">
          <div className="flex flex-wrap gap-2">
            {facets.sizes.map((size) => (
              <label key={size} className="cursor-pointer">
                <input
                  type="checkbox"
                  checked={filters.size.includes(size)}
                  onChange={() => onToggle('size', size)}
                  className="peer sr-only"
                />
                <span
                  className={[
                    'flex h-11 min-w-11 items-center justify-center border border-stone px-3 text-small',
                    'transition-[background-color,color,border-color] duration-(--duration-hover) ease-meridiem',
                    'hover:border-ink',
                    'peer-checked:border-ink peer-checked:bg-ink peer-checked:text-ivory',
                    'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
                  ].join(' ')}
                >
                  {size}
                </span>
              </label>
            ))}
          </div>
        </Group>
      )}

      {facets.colors.length > 0 && (
        <Group title="Color">
          <div className="-ml-1 flex flex-wrap">
            {facets.colors.map((color) => (
              <label
                key={color.name}
                title={color.name}
                className="relative flex size-11 cursor-pointer items-center justify-center"
              >
                <input
                  type="checkbox"
                  checked={filters.color.includes(color.name)}
                  onChange={() => onToggle('color', color.name)}
                  className="peer sr-only"
                />
                <span
                  className={[
                    'flex size-8 items-center justify-center rounded-full border border-transparent',
                    'transition-[border-color] duration-(--duration-hover) ease-meridiem',
                    'peer-checked:border-ink',
                    'peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink',
                  ].join(' ')}
                >
                  <span
                    className="block size-6 rounded-full border border-stone"
                    style={{ backgroundColor: color.hex }}
                  />
                </span>
                <span className="sr-only">{color.name}</span>
              </label>
            ))}
          </div>
        </Group>
      )}

      <Group title="Price">
        {PRICE_RANGES.map((range, index) => (
          <CheckRow
            key={range.label}
            type="radio"
            name={`${uid}-price`}
            label={range.label}
            checked={selectedPrice === index}
            onChange={() => onPrice(range)}
          />
        ))}
      </Group>
    </div>
  );
}

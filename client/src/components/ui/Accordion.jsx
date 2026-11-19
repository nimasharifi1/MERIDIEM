import { ChevronDown } from 'lucide-react';

/*
  Built on native <details>/<summary>: keyboard, screen-reader and
  open/close behavior come from the browser. `group-open:` styles the
  chevron when a section is open.

  items: [{ title: 'Materials', content: 'Text or JSX' }]
*/
export default function Accordion({ items }) {
  return (
    <div className="border-t border-stone">
      {items.map(({ title, content }) => (
        <details key={title} className="group border-b border-stone">
          <summary className="type-label flex min-h-14 cursor-pointer list-none items-center justify-between py-4 [&::-webkit-details-marker]:hidden">
            {title}
            <ChevronDown
              size={18}
              strokeWidth={1.5}
              aria-hidden="true"
              className="transition-transform duration-(--duration-hover) ease-meridiem group-open:rotate-180"
            />
          </summary>
          <div className="pb-6 text-small text-umber">{content}</div>
        </details>
      ))}
    </div>
  );
}

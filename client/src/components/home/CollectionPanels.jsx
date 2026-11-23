import { Link } from 'react-router-dom';
import ImageFrame from '@/components/ui/ImageFrame';

/*
  The collections. Shared by the homepage and /collections;
  the page that uses it fetches `collections` from the API.
  Phones: a stacked list of compact rows (photo left, text right). It has no
  sideways scrolling, so nothing can overflow the screen.
  Tablet and up: three tall columns.
*/
export default function CollectionPanels({ collections }) {
  return (
    <ul className="grid gap-6 md:grid-cols-3">
      {collections.map((collection) => (
        <li key={collection.slug}>
          <Link
            to={`/collections/${collection.slug}`}
            className="group flex items-center gap-5 md:block"
          >
            <ImageFrame
              src={collection.imageUrl}
              alt=""
              label={collection.name}
              ratio="aspect-[3/4] md:aspect-[2/3]"
              className="w-[38%] shrink-0 md:w-full"
              imgClassName="transition-transform duration-(--duration-panel) ease-meridiem group-hover:scale-[1.03]"
            />
            <div className="min-w-0 md:mt-6">
              <h3 className="font-display text-h3">{collection.name}</h3>
              <p className="mt-1 text-small text-umber">{collection.tagline}</p>
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

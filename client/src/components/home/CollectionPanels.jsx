import { Link } from 'react-router-dom';
import ImageFrame from '@/components/ui/ImageFrame';

/*
  The collections as tall panels. Shared by the homepage and /collections;
  the page that uses it fetches `collections` from the API.
  Phones: a swipeable snapping row (three 2:3 panels stacked would be 1700px of scrolling).
  Tablet and up: three columns.
*/
export default function CollectionPanels({ collections }) {
  return (
    <ul className="-mx-5 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 scrollbar-none md:mx-0 md:grid md:grid-cols-3 md:gap-6 md:overflow-visible md:px-0 [&::-webkit-scrollbar]:hidden">
      {collections.map((collection) => (
        <li
          key={collection.slug}
          className="w-[72%] shrink-0 snap-start md:w-auto"
        >
          <Link to={`/collections/${collection.slug}`} className="group block">
            <ImageFrame
              src={collection.imageUrl}
              alt=""
              label={collection.name}
              ratio="aspect-[2/3]"
              imgClassName="transition-transform duration-(--duration-panel) ease-meridiem group-hover:scale-[1.03]"
            />
            <h3 className="mt-6 font-display text-h3">{collection.name}</h3>
            <p className="mt-1 text-small text-umber">{collection.tagline}</p>
          </Link>
        </li>
      ))}
    </ul>
  );
}

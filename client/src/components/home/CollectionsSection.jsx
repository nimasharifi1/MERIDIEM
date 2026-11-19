import { Link } from 'react-router-dom';
import TextLink from '@/components/ui/TextLink';
import CollectionPanels from '@/components/home/CollectionPanels';

export default function CollectionsSection({ collections }) {
  return (
    <section
      aria-labelledby="collections-heading"
      className="container-page py-16 md:py-24 lg:py-32"
    >
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="type-label text-umber">Collections</p>
          <h2 id="collections-heading" className="mt-4 font-display text-h2">
            Named for the hours of the day.
          </h2>
          <p className="mt-4 max-w-[52ch] text-body text-umber">
            We design around light instead of seasons. Dawn is soft and pale,
            Meridiem is precise, and Dusk is deep and heavy.
          </p>
        </div>
        <TextLink as={Link} to="/collections">
          All collections
        </TextLink>
      </div>

      <div className="mt-12">
        <CollectionPanels collections={collections} />
      </div>
    </section>
  );
}

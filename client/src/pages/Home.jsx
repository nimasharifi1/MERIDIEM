import Hero from '@/components/home/Hero';
import CategoryShowcase from '@/components/home/CategoryShowcase';
import GenderSplit from '@/components/home/GenderSplit';
import CollectionsSection from '@/components/home/CollectionsSection';
import EditorialBand from '@/components/home/EditorialBand';
import ProductRow from '@/components/home/ProductRow';
import BrandIntro from '@/components/home/BrandIntro';
import ServiceStrip from '@/components/home/ServiceStrip';
import Newsletter from '@/components/home/Newsletter';
import { SectionStatus } from '@/components/ui/Status';
import useApi from '@/lib/useApi';

export default function Home() {
  // One request feeds both the collections row and the best sellers.
  const home = useApi('/api/home');

  return (
    <main>
      <Hero />
      <CategoryShowcase />
      <GenderSplit />
      {home.data ? (
        <CollectionsSection collections={home.data.collections} />
      ) : (
        <SectionStatus error={home.error} retry={home.retry} />
      )}
      <EditorialBand />
      {home.data ? (
        <ProductRow
          id="bestsellers-heading"
          eyebrow="Most loved"
          title="Best sellers"
          to="/shop"
          linkLabel="Shop all"
          products={home.data.bestSellers}
        />
      ) : (
        <SectionStatus error={home.error} retry={home.retry} />
      )}
      <BrandIntro />
      <ServiceStrip />
      <Newsletter />
    </main>
  );
}

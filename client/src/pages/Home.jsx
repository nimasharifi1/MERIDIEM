import Hero from '@/components/home/Hero';
import CategoryShowcase from '@/components/home/CategoryShowcase';
import GenderSplit from '@/components/home/GenderSplit';
import CollectionsSection from '@/components/home/CollectionsSection';
import EditorialBand from '@/components/home/EditorialBand';
import ProductRow from '@/components/home/ProductRow';
import BrandIntro from '@/components/home/BrandIntro';
import ServiceStrip from '@/components/home/ServiceStrip';
import Newsletter from '@/components/home/Newsletter';
import { getBestSellers } from '@/lib/collections';

export default function Home() {
  return (
    <main>
      <Hero />
      <CategoryShowcase />
      <GenderSplit />
      <CollectionsSection />
      <EditorialBand />
      <ProductRow
        id="bestsellers-heading"
        eyebrow="Most loved"
        title="Best sellers"
        to="/shop"
        linkLabel="Shop all"
        products={getBestSellers(4)}
      />
      <BrandIntro />
      <ServiceStrip />
      <Newsletter />
    </main>
  );
}

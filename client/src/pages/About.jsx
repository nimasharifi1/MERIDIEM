import { Link } from 'react-router-dom';

import ContentPage, { Block } from '@/components/layout/ContentPage';
import ImageFrame from '@/components/ui/ImageFrame';
import TextLink from '@/components/ui/TextLink';

export default function About() {
  return (
    <ContentPage
      eyebrow="The label"
      title="About Meridiem"
      intro="Meridiem makes a small range of clothing for women and men: considered pieces in natural fabrics, cut quietly and made to be worn for years."
    >
      <ImageFrame
        src="/images/brand.jpg"
        alt=""
        label="Atelier"
        ratio="aspect-[4/3]"
        className="mb-12"
      />

      <Block title="Why Meridiem">
        <p>
          Meridiem means midday: the moment the sun is highest and shadows are
          shortest. It is when cloth is seen most clearly, with nothing to hide
          behind. We design for that light. A good coat, a clean trouser, a
          shirt that sits properly on the shoulder.
        </p>
      </Block>

      <Block title="How we choose">
        <p>
          We work with wool, linen, silk and cotton, and we keep the range small
          so each piece gets proper attention. Cuts are simple and proportions
          are calm. The colors come from stone, clay and shadow, so everything
          works with everything else.
        </p>
      </Block>

      <Block title="Made to last">
        <p>
          We would rather you bought one thing and wore it for a decade than
          five things for a season. Every product page lists its material and
          how to care for it, and you can write to us any time for advice on fit
          or care.
        </p>
      </Block>

      <div className="mt-12 flex flex-wrap gap-8">
        <TextLink as={Link} to="/shop">
          Shop the collection
        </TextLink>
        <TextLink as={Link} to="/contact">
          Write to us
        </TextLink>
      </div>
    </ContentPage>
  );
}

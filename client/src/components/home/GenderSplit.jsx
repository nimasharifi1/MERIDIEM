import { Link } from 'react-router-dom';
import ImageFrame from '@/components/ui/ImageFrame';

// Photographs: client/public/images/women.jpg and men.jpg (portrait, 4:5).
const panels = [
  {
    to: '/shop/women',
    title: 'Women',
    text: 'Soft tailoring, fine knitwear and fluid shirts.',
    image: '/images/women.jpg',
  },
  {
    to: '/shop/men',
    title: 'Men',
    text: 'Structured outerwear, quiet knits and well-cut trousers.',
    image: '/images/men.jpg',
  },
];

/*
  Two panels side by side (stacked on phones). The caption sits BELOW the
  photo rather than on it, so its contrast never depends on the photograph.
*/
export default function GenderSplit() {
  return (
    <section
      aria-label="Shop by department"
      className="container-page py-16 md:py-24 lg:py-32"
    >
      <div className="grid grid-cols-1 gap-12 md:grid-cols-2 md:gap-6">
        {panels.map((panel) => (
          <Link key={panel.to} to={panel.to} className="group block">
            <ImageFrame
              src={panel.image}
              alt=""
              label={panel.title}
              ratio="aspect-[4/5]"
              imgClassName="transition-transform duration-(--duration-panel) ease-meridiem group-hover:scale-[1.03]"
            />
            <div className="mt-6 flex items-end justify-between gap-6">
              <div>
                <h2 className="font-display text-h2">{panel.title}</h2>
                <p className="mt-2 max-w-[40ch] text-small text-umber">
                  {panel.text}
                </p>
              </div>
              <span className="type-label link-draw shrink-0 group-hover:bg-size-[100%_1px] group-focus-visible:bg-size-[100%_1px]">
                Shop {panel.title.toLowerCase()}
              </span>
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}

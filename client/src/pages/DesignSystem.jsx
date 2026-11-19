import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, Heart, ShoppingBag } from 'lucide-react';

import Button from '@/components/ui/Button';
import IconButton from '@/components/ui/IconButton';
import TextLink from '@/components/ui/TextLink';
import Input from '@/components/ui/Input';
import SizeSelector from '@/components/ui/SizeSelector';
import ColorSwatches from '@/components/ui/ColorSwatches';

// Class names are written out in full so Tailwind can find them.
const palette = [
  {
    name: 'ivory',
    hex: '#F5F1EA',
    classes: 'bg-ivory text-ink border border-stone',
  },
  { name: 'bone', hex: '#E8E1D5', classes: 'bg-bone text-ink' },
  { name: 'stone', hex: '#B8AFA0', classes: 'bg-stone text-ink' },
  { name: 'clay', hex: '#8C6F5A', classes: 'bg-clay text-ivory' },
  { name: 'umber', hex: '#6F675D', classes: 'bg-umber text-ivory' },
  { name: 'ink', hex: '#1A1816', classes: 'bg-ink text-ivory' },
  { name: 'error', hex: '#A3392B', classes: 'bg-error text-ivory' },
  { name: 'success', hex: '#4F6B4A', classes: 'bg-success text-ivory' },
];

const sizes = [
  { value: 'XS', available: true },
  { value: 'S', available: true },
  { value: 'M', available: true },
  { value: 'L', available: false },
  { value: 'XL', available: true },
];

const colors = [
  { value: 'stone', name: 'Stone', hex: '#B8AFA0', available: true },
  { value: 'ink', name: 'Ink', hex: '#1A1816', available: true },
  { value: 'clay', name: 'Clay', hex: '#8C6F5A', available: true },
  { value: 'sage', name: 'Sage', hex: '#8B9A83', available: false },
];

function Section({ title, children }) {
  return (
    <section className="mt-24 border-t border-stone pt-8">
      <h2 className="font-display text-h2">{title}</h2>
      <div className="mt-8">{children}</div>
    </section>
  );
}

export default function DesignSystem() {
  const [size, setSize] = useState('M');
  const [color, setColor] = useState('stone');
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);

  const emailError =
    email.length > 0 && !/^\S+@\S+\.\S+$/.test(email)
      ? 'Enter a valid email address.'
      : undefined;

  function simulateLoading() {
    setLoading(true);
    setTimeout(() => setLoading(false), 2000);
  }

  return (
    <main className="container-page section-y">
      <p className="type-label text-umber">Design system · Phase 1</p>
      <h1 className="mt-6 font-display text-h1 font-light">Components</h1>
      <div className="mt-6">
        <TextLink as={Link} to="/">
          Back to home
        </TextLink>
      </div>

      <Section title="Palette">
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {palette.map((s) => (
            <div
              key={s.name}
              className={`${s.classes} flex h-32 flex-col justify-end p-4`}
            >
              <span className="type-label">{s.name}</span>
              <span className="text-small">{s.hex}</span>
            </div>
          ))}
        </div>
      </Section>

      <Section title="Type scale">
        <div className="flex flex-col gap-6">
          <p className="font-display text-h1 font-light">
            H1 · Newsreader Light
          </p>
          <p className="font-display text-h2">H2 · Newsreader Regular</p>
          <p className="font-display text-h3">H3 · Heavyweight linen shirt</p>
          <p className="text-body">
            Body · Hanken Grotesk 16px, line height 1.6.
          </p>
          <p className="text-small text-umber">
            Small · Captions and helper text.
          </p>
          <p className="type-label">Label · Add to bag</p>
          <p className="type-price">$1,248.00 · tabular numerals</p>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="flex flex-wrap items-center gap-4">
          <Button>Add to bag</Button>
          <Button variant="secondary">View details</Button>
          <Button disabled>Disabled</Button>
          <Button loading={loading} onClick={simulateLoading}>
            {loading ? 'Placing order' : 'Click for loading'}
          </Button>
        </div>
        <div className="mt-8 max-w-105">
          <Button fullWidth>Full width</Button>
        </div>
        <div className="mt-8 flex items-center gap-2">
          <IconButton label="Search">
            <Search size={20} strokeWidth={1.5} />
          </IconButton>
          <IconButton label="Wishlist">
            <Heart size={20} strokeWidth={1.5} />
          </IconButton>
          <IconButton label="Bag">
            <ShoppingBag size={20} strokeWidth={1.5} />
          </IconButton>
        </div>
        <div className="mt-8 flex gap-6">
          <TextLink href="#">Shop women</TextLink>
          <TextLink href="#">Shop men</TextLink>
        </div>
      </Section>

      <Section title="Inputs">
        <div className="grid max-w-180 gap-8 md:grid-cols-2">
          <Input
            label="Email"
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            error={emailError}
            hint="We only use it for your order."
          />
          <Input
            label="Full name"
            placeholder="Amelie Laurent"
            autoComplete="name"
          />
        </div>
      </Section>

      <Section title="Product selectors">
        <div className="flex max-w-120 flex-col gap-8">
          <SizeSelector sizes={sizes} value={size} onChange={setSize} />
          <ColorSwatches colors={colors} value={color} onChange={setColor} />
        </div>
      </Section>
    </main>
  );
}

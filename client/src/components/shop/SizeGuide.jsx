import Modal from '@/components/ui/Modal';

// Body measurements in inches: [size, bust or chest, waist, hip].
const TABLES = {
  women: {
    top: 'Bust',
    rows: [
      ['XS', '31–32', '24–25', '34–35'],
      ['S', '33–34', '26–27', '36–37'],
      ['M', '35–36', '28–29', '38–39'],
      ['L', '37–39', '30–32', '40–42'],
      ['XL', '40–42', '33–35', '43–45'],
    ],
  },
  men: {
    top: 'Chest',
    rows: [
      ['XS', '34–36', '28–29', '35–37'],
      ['S', '36–38', '30–31', '37–39'],
      ['M', '38–40', '32–33', '39–41'],
      ['L', '41–43', '34–36', '42–44'],
      ['XL', '44–46', '37–39', '45–47'],
    ],
  },
};

export default function SizeGuide({
  open,
  onClose,
  department,
  returnFocusRef,
}) {
  const table = TABLES[department] ?? TABLES.women;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Size guide"
      returnFocusRef={returnFocusRef}
    >
      <p className="text-small text-umber">
        Body measurements in inches, for{' '}
        {department === 'men' ? "men's" : "women's"} sizing. Measure over light
        clothing, keep the tape level and snug but not tight.
      </p>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[360px] border-collapse text-left text-small">
          <caption className="sr-only">Size chart in inches</caption>
          <thead>
            <tr className="border-b border-stone">
              <th scope="col" className="type-label py-3 pr-4 text-umber">
                Size
              </th>
              <th scope="col" className="type-label py-3 pr-4 text-umber">
                {table.top}
              </th>
              <th scope="col" className="type-label py-3 pr-4 text-umber">
                Waist
              </th>
              <th scope="col" className="type-label py-3 text-umber">
                Hip
              </th>
            </tr>
          </thead>
          <tbody>
            {table.rows.map(([size, top, waist, hip]) => (
              <tr key={size} className="border-b border-stone">
                <th scope="row" className="py-3 pr-4 font-medium">
                  {size}
                </th>
                <td className="py-3 pr-4 tabular-nums">{top}</td>
                <td className="py-3 pr-4 tabular-nums">{waist}</td>
                <td className="py-3 tabular-nums">{hip}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <p className="mt-6 text-small text-umber">
        Between two sizes? Choose the larger for a relaxed fit, or the smaller
        for a closer one.
      </p>
    </Modal>
  );
}

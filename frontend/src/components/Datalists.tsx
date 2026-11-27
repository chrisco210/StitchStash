export const BRAND_LIST_ID = 'brL';
export const DESIGNER_LIST_ID = 'desL';

const BRANDS = [
  'DMC Pearl Cotton #3', 'DMC Pearl Cotton #5', 'DMC Floss', 'Silk & Ivory', 'Splendor', 'Vineyard Silk',
  'Planet Earth Fiber', 'Rainbow Gallery Neon Rays', 'Rainbow Gallery Fyre Werks', 'Kreinik #12 Braid',
  'Pepper Pot Silk', 'Appleton Wool', 'Paternayan', 'Watercolours', 'Silk Lamé Braid', 'Entice', 'Bravo!',
];

/** Autocomplete lists for thread brands and the designers already in the library. */
export function Datalists({ designers }: { designers: string[] }) {
  return (
    <>
      <datalist id={BRAND_LIST_ID}>
        {BRANDS.map((b) => (
          <option key={b}>{b}</option>
        ))}
      </datalist>
      <datalist id={DESIGNER_LIST_ID}>
        {designers.map((d) => (
          <option key={d} value={d} />
        ))}
      </datalist>
    </>
  );
}

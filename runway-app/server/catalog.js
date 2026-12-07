// The runway lookbook: six looks and eight products, exactly as exported from the Shopify section.
const A = 'https://reel-ref-try-the-look.vercel.app/assets/';
const SHOP = 'https://nike-makknzjs.myshopify.com/products/';
const SHOE = ['40', '41', '42', '43', '44', '45', '46'];
const APP = ['S', 'L', 'M', 'XL']; // the store's own order

const item = (id, name, vendor, price, legend, sizes, img, imgH, ids) => ({
  id, name, vendor, type: 'From the original lookbook', price, legend, sizes,
  image: A + img, imgH,
  variants: ids.map((vid, i) => ({ id: vid, a: true, o: [sizes[i]] })),
  url: SHOP + id,
});

export const items = [
  item('tatum-5-orbit-copy', 'Air Jordan 12 Retro', 'Nikey | Password: 1', 149, 'Shoe size', SHOE, 'source-tatum-5-orbit-copy.webp', 400,
    [57015167025457, 57015167058225, 57015167090993, 57015167123761, 57015167156529, 57015167189297, 57015167222065]),
  item('tshirt', 'Tshirt', 'Nike', 199, 'Size', APP, 'source-tshirt.webp', 563, [56835911582001, 56835911614769, 56835911647537, 56835911680305]),
  item('sweatshirt', 'Sweatshirt', 'Nike', 199, 'Size', APP, 'source-sweatshirt.webp', 581, [56835806396721, 56835806429489, 56835806462257, 56835806495025]),
  item('tatum-5-orbit', 'Tatum 5 Orbit', 'Nikey | Password: 1', 149, 'Shoe size', SHOE, 'source-tatum-5-orbit.webp', 400,
    [57015166730545, 57015166763313, 57015166796081, 57015166828849, 57015166861617, 57015166894385, 57015166927153]),
  item('hoodie-black', 'Hoodie Black', 'Nike', 199, 'Size', APP, 'source-hoodie-black.webp', 536, [56836251681073, 56836251713841, 56836251746609, 56836251779377]),
  item('sweatshirt-plus', 'Sweatshirt Plus', 'Nike', 199, 'Size', APP, 'source-sweatshirt-plus.webp', 610, [56836143743281, 56836143776049, 56836143808817, 56836143841585]),
  item('hoodie', 'Hoodie', 'Nike', 199, 'Size', APP, 'source-hoodie.webp', 555, [56836002185521, 56836002218289, 56836002251057, 56836002283825]),
  item('air-jordan-12-retro-copy', 'Luka 5', 'Nikey | Password: 1', 149, 'Shoe size', SHOE, 'source-air-jordan-12-retro-copy.webp', 400,
    [57015176364337, 57015176397105, 57015176429873, 57015176462641, 57015176495409, 57015176528177, 57015176560945]),
];

const P2 = [[50, 28], [48, 58], [45, 88]];
const look = (key, name, model, original, description, pieces, pins = P2) => ({
  key, name, description,
  image: `${A}${model}-640.webp`, image1080: `${A}${original}.webp`,
  pieces: pieces.map(([product, tag], i) => ({ product, tag: tag || null, pin: pins[i] })),
});

export const looks = [
  look('bndthK', 'The City Edit', 'model-1', 'original-look-1', 'A charcoal knit and easy denim.',
    [['tatum-5-orbit-copy'], ['tshirt'], ['sweatshirt']], [[47, 27], [48, 58], [45, 96]]),
  look('XckgG6', 'Gallery Opening', 'model-5', 'original-look-5', 'A clean white tee and relaxed denim.', [['tatum-5-orbit'], ['hoodie-black', 'New'], ['tshirt']]),
  look('rLfAhC', 'Gallery Opening', 'model-4', 'original-look-4', 'Olive knitwear. A grounded palette.', [['sweatshirt-plus'], ['tatum-5-orbit', 'New'], ['tshirt']]),
  look('FKg67q', 'Studio Day', 'model-6', 'original-look-6', 'Black, white and laid-back denim.', [['hoodie-black'], ['tatum-5-orbit-copy'], ['tshirt']]),
  look('8KREEE', 'Studio Day', 'model-3', 'original-look-3', 'Burgundy layers. A tailored perspective.', [['sweatshirt'], ['tatum-5-orbit'], ['tshirt']]),
  look('N3bfm9', 'Studio Day', 'model-2', 'original-look-2', 'A grey crew and your favourite denim.', [['hoodie'], ['air-jordan-12-retro-copy'], ['tshirt']]),
];

export const catalog = { source: 'https://nike-makknzjs.myshopify.com/pages/runway', looks, items };

export function findVariant(id) {
  for (const it of items) {
    const v = it.variants.find(v => v.id === id);
    if (v) return { it, v };
  }
  return null;
}

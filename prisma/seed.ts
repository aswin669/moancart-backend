import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

/** Demo catalogue. Images are served by the website from its `public` folder. */
const CATEGORIES = [
  { slug: 'electronics', name: 'Electronics', description: 'Audio, laptops, tablets and wearables' },
  { slug: 'home', name: 'Home', description: 'Furniture, plants, lighting and kitchen' },
  { slug: 'fashion', name: 'Fashion', description: 'Clothing, shoes, bags and accessories' },
  { slug: 'beauty', name: 'Beauty', description: 'Make-up for every day' },
];

interface SeedProduct {
  slug: string;
  name: string;
  category: string;
  /** Rupees. */
  price: number;
  oldPrice?: number;
  stock: number;
  isDeal?: boolean;
  isFeatured?: boolean;
  /** The stock is divided among them. */
  sizes?: string[];
  description: string;
  specs?: Record<string, string>;
}

const SHOES = ['6', '7', '8', '9', '10', '11'];
const CLOTHES = ['S', 'M', 'L', 'XL'];

/** Newest first. */
const PRODUCTS: SeedProduct[] = [
  { slug: 'laptop-slim', name: 'UltraSlim 13 Laptop', category: 'electronics', price: 75999, stock: 8, description: 'A thin and light 13-inch laptop with a bright edge-to-edge display.', specs: { Screen: '13 inch', Memory: '16 GB', Storage: '512 GB SSD' } },
  { slug: 'leaf-maxi-dress', name: 'Leaf Print Maxi Dress', category: 'fashion', price: 3799, stock: 25, sizes: CLOTHES, description: 'Off-shoulder maxi dress in a black and white leaf print.', specs: { Fit: 'Regular', Length: 'Maxi' } },
  { slug: 'hanging-chair', name: 'Cocoon Hanging Chair', category: 'home', price: 20999, stock: 6, description: 'A woven hanging chair on its own stand, with a deep, soft cushion.', specs: { Frame: 'Steel', Use: 'Indoor and covered outdoor' } },
  { slug: 'eyeshadow-palette', name: 'Eyeshadow Palette with Mirror', category: 'beauty', price: 1699, stock: 40, description: 'Warm matte and shimmer shades in a slim case with a full mirror.' },
  { slug: 'court-sneakers', name: 'Court Low Sneakers', category: 'fashion', price: 5499, stock: 30, sizes: SHOES, description: 'Clean low-top sneakers with red accents and a cushioned sole.', specs: { Sole: 'Rubber' } },
  { slug: 'tablet-12', name: 'Canvas 12 Tablet with Pen', category: 'electronics', price: 35999, stock: 12, description: 'A large tablet for drawing, notes and films. The pen is included.', specs: { Screen: '12 inch', Storage: '128 GB', Pen: 'Included' } },
  { slug: 'blue-handbag', name: 'Midnight Blue Handbag', category: 'fashion', price: 4699, stock: 14, description: 'A structured handbag in deep blue with two top handles.' },
  { slug: 'swivel-chair', name: 'Scarlet Swivel Chair', category: 'home', price: 11999, stock: 9, description: 'An upholstered desk chair on wheels, in a shade that lifts the room.', specs: { Base: 'Steel, five wheels' } },
  { slug: 'silver-headphones', name: 'Studio Over-Ear Headphones', category: 'electronics', price: 10999, stock: 15, description: 'Over-ear headphones with soft cushions and a metal frame.', specs: { Type: 'Over-ear', Connection: 'Bluetooth' } },
  { slug: 'potted-plant', name: 'Leafy Potted Plant', category: 'home', price: 1899, stock: 35, description: 'A full green plant in a matte charcoal pot.' },
  { slug: 'wireless-headphones', name: 'Wireless Headphones', category: 'electronics', price: 5099, oldPrice: 7599, stock: 40, isDeal: true, description: 'Comfortable over-ear wireless headphones in matte black.', specs: { Type: 'Over-ear', Connection: 'Bluetooth', Colour: 'Black' } },
  { slug: 'aero-watch', name: 'Aero AMOLED Watch', category: 'electronics', price: 7599, oldPrice: 10999, stock: 25, isDeal: true, description: 'A smartwatch with a bright AMOLED screen and a woven navy strap.', specs: { Display: 'AMOLED', Strap: 'Woven, navy' } },
  { slug: 'stride-run-shoes', name: 'Stride Run Shoes', category: 'fashion', price: 4199, oldPrice: 6499, stock: 32, isDeal: true, sizes: SHOES, description: 'Everyday trainers in black with a light, cushioned sole.', specs: { Sole: 'Cushioned rubber' } },
  { slug: 'wireless-earbuds', name: 'True Wireless Earbuds', category: 'electronics', price: 3399, oldPrice: 5099, stock: 60, isDeal: true, description: 'Small earbuds with a pocket-size charging case.', specs: { Connection: 'Bluetooth', Case: 'Charging case included' } },
  { slug: 'table-lamp', name: 'Amber Table Lamp', category: 'home', price: 2999, oldPrice: 4199, stock: 18, isDeal: true, description: 'A sculpted base with an amber shade for warm evening light.' },
  { slug: 'red-lipstick', name: 'Classic Red Lipstick', category: 'beauty', price: 849, oldPrice: 1299, stock: 80, isDeal: true, description: 'A true red in a smooth, creamy finish.' },
  { slug: 'laptop-14', name: 'ProBook 14 Laptop', category: 'electronics', price: 109999, oldPrice: 122999, stock: 7, isFeatured: true, description: 'A powerful 14-inch laptop for work and editing.', specs: { Screen: '14 inch', Memory: '16 GB', Storage: '1 TB SSD' } },
  { slug: 'smart-speaker', name: 'Room Smart Speaker', category: 'electronics', price: 6799, stock: 20, isFeatured: true, description: 'Room-filling sound in a soft grey fabric finish.' },
  { slug: 'mini-speaker', name: 'Mini Orb Speaker', category: 'electronics', price: 4199, stock: 28, description: 'A small round speaker that fits on any shelf.' },
  { slug: 'neckband-earphones', name: 'Neckband Earphones', category: 'electronics', price: 2499, stock: 45, description: 'Light wireless earphones that rest around the neck.' },
  { slug: 'wireless-charger', name: 'Slim Wireless Charger', category: 'electronics', price: 2099, stock: 50, description: 'A flat charging pad for your bedside or desk.' },
  { slug: 'lounge-sofa', name: 'Oak Frame Lounge Sofa', category: 'home', price: 75999, oldPrice: 92999, stock: 4, isFeatured: true, description: 'A three-seat sofa with deep cushions in a solid wood frame.', specs: { Seats: '3', Frame: 'Wood' } },
  { slug: 'side-table', name: 'Dark Wood Side Table', category: 'home', price: 9999, stock: 10, description: 'A curved bedside table with a drawer and two shelves.' },
  { slug: 'tall-planter', name: 'Tall Planter on Stand', category: 'home', price: 3399, stock: 16, description: 'A green plant raised on a slim black metal stand.' },
  { slug: 'blender', name: 'Glass Jug Blender', category: 'home', price: 3799, stock: 22, isFeatured: true, description: 'A kitchen blender with a glass jug and a simple dial.' },
  { slug: 'microwave', name: 'Compact Microwave', category: 'home', price: 7599, stock: 11, description: 'A compact white microwave with two easy dials.' },
  { slug: 'matte-mug', name: 'Matte Black Mug', category: 'home', price: 1099, stock: 70, description: 'A sturdy mug in matte black.' },
  { slug: 'check-shirt', name: 'Blue Check Shirt', category: 'fashion', price: 2499, stock: 40, sizes: CLOTHES, description: 'A long-sleeve cotton shirt in blue check.' },
  { slug: 'plaid-shirt', name: 'Red Plaid Shirt', category: 'fashion', price: 2999, stock: 38, sizes: CLOTHES, description: 'A long-sleeve shirt in bold red and black plaid.' },
  { slug: 'floral-shirt', name: 'Blue Floral Shirt', category: 'fashion', price: 2399, oldPrice: 3399, stock: 26, isFeatured: true, sizes: CLOTHES, description: 'A relaxed short-sleeve shirt with a tropical print.' },
  { slug: 'polka-dress', name: 'Polka Dot Dress', category: 'fashion', price: 4199, stock: 18, isFeatured: true, sizes: CLOTHES, description: 'A strapless dress with a full skirt and a bow at the waist.' },
  { slug: 'tartan-dress', name: 'Tartan Bow Dress', category: 'fashion', price: 3599, stock: 20, sizes: CLOTHES, description: 'A sleeveless tartan dress tied with a wide black bow.' },
  { slug: 'leather-bag', name: 'Tan Shoulder Bag', category: 'fashion', price: 5899, oldPrice: 8499, stock: 12, isFeatured: true, description: 'A roomy tan shoulder bag with a front zip pocket.' },
  { slug: 'backpack', name: 'White City Backpack', category: 'fashion', price: 4899, stock: 17, isFeatured: true, description: 'A neat white backpack with a flap front.' },
  { slug: 'aviator-sunglasses', name: 'Aviator Sunglasses', category: 'fashion', price: 2099, stock: 48, description: 'Classic aviator shape with graduated blue lenses.' },
  { slug: 'classic-sunglasses', name: 'Browline Sunglasses', category: 'fashion', price: 1999, stock: 44, description: 'Browline frames with dark green lenses.' },
  { slug: 'black-pumps', name: 'Pointed Black Pumps', category: 'fashion', price: 3999, stock: 24, sizes: ['4', '5', '6', '7', '8'], description: 'Pointed heels in polished black.' },
  { slug: 'steel-watch', name: 'Steel Dress Watch', category: 'fashion', price: 8099, stock: 13, isFeatured: true, description: 'A slim steel watch with a black dial.' },
  { slug: 'mascara', name: 'Volume Mascara', category: 'beauty', price: 849, stock: 75, description: 'Builds volume without clumping.' },
  { slug: 'compact-powder', name: 'Compact Face Powder', category: 'beauty', price: 1299, stock: 55, isFeatured: true, description: 'A fine setting powder in a mirrored compact.' },
  { slug: 'nail-polish', name: 'Cherry Nail Polish', category: 'beauty', price: 699, stock: 90, description: 'A glossy cherry red polish.' },
];

const BANNERS = [
  { eyebrow: 'Summer Sale', title: '30% OFF', subtitle: 'On selected items', ctaLabel: 'Shop Now', ctaLink: '/shop?onSale=true', image: '/banners/headphones.webp' },
  { eyebrow: 'Fashion', title: 'NEW IN', subtitle: 'Dresses, bags and shoes', ctaLabel: 'Shop Now', ctaLink: '/shop?category=fashion', image: '/banners/fashion.webp' },
  { eyebrow: 'Home', title: 'FRESH START', subtitle: 'Plants, chairs and lighting', ctaLabel: 'Shop Now', ctaLink: '/shop?category=home', image: '/banners/home.webp' },
];

async function main() {
  const categoryIds = new Map<string, string>();
  for (const [index, category] of CATEGORIES.entries()) {
    const data = {
      ...category,
      icon: `/categories/${category.slug}.webp`,
      sortOrder: index + 1,
    };
    const row = await prisma.category.upsert({
      where: { slug: category.slug },
      update: data,
      create: data,
    });
    categoryIds.set(category.slug, row.id);
  }

  const now = Date.now();
  for (const [index, { category, sizes = [], ...product }] of PRODUCTS.entries()) {
    const data = {
      ...product,
      oldPrice: product.oldPrice ?? null,
      categoryId: categoryIds.get(category) as string,
      sku: `MC-${String(index + 1).padStart(4, '0')}`,
      image: `/products/${product.slug}.webp`,
      createdAt: new Date(now - index * 60 * 60 * 1000),
    };
    const sizeRows = sizes.map((size, position) => ({
      size,
      position,
      stock: Math.floor(product.stock / sizes.length) + (position < product.stock % sizes.length ? 1 : 0),
    }));
    await prisma.product.upsert({
      where: { slug: product.slug },
      update: { ...data, sizes: { deleteMany: {}, create: sizeRows } },
      create: { ...data, sizes: { create: sizeRows } },
    });
  }

  if ((await prisma.banner.count()) === 0) {
    await prisma.banner.createMany({
      data: BANNERS.map((banner, index) => ({ ...banner, sortOrder: index + 1 })),
    });
  }
  if ((await prisma.notification.count({ where: { userId: null } })) === 0) {
    await prisma.notification.create({
      data: {
        title: 'Summer Sale is on',
        body: 'Save on selected items across the store.',
        link: '/shop?onSale=true',
      },
    });
  }

  console.log(`Seeded ${CATEGORIES.length} categories and ${PRODUCTS.length} products`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());

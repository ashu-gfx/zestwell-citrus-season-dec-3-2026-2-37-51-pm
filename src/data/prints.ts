export const SHEET_URL =
  'https://images.higgs.ai/?default=1&output=webp&url=https%3A%2F%2Fd8j0ntlcm91z4.cloudfront.net%2Fuser_38xzZboKViGWJOttwIXH07lWA1P%2Fhf_20261120_071134_02d2d6ba-ed91-4c3f-87c4-1354b61b5882.png&w=1744&q=85';

export const SHEET_WIDTH = 1744;
export const SHEET_HEIGHT = 2336;

const COLS: readonly [number, number][] = [
  [0, 575],
  [585, 1158],
  [1168, 1743],
];

const ROWS: readonly [number, number][] = [
  [0, 769],
  [779, 1545],
  [1555, 2335],
];

const INSET = 6;

export interface SheetCell {
  x: number;
  y: number;
  w: number;
  h: number;
}

export function getSheetCell(index: number): SheetCell {
  const col = index % 3;
  const row = Math.floor(index / 3);
  const [colStart, colEnd] = COLS[col];
  const [rowStart, rowEnd] = ROWS[row];
  return {
    x: colStart + INSET,
    y: rowStart + INSET,
    w: colEnd - colStart - INSET * 2,
    h: rowEnd - rowStart - INSET * 2,
  };
}

export interface PrintItem {
  index: number;
  title: string;
  artist: string;
  year: number;
  price: number;
  description: string;
  cell: SheetCell;
}

const DESC_SUFFIX =
  ', painted in flat gouache tones. Printed on archival paper with a soft matte finish.';

const RAW_PRINTS: Array<{
  title: string;
  artist: string;
  year: number;
  price: number;
  start: string;
}> = [
  {
    title: 'Lemons on Gingham',
    artist: 'Tova Lindqvist',
    year: 2024,
    price: 60,
    start: 'A sunny tabletop of lemons, a striped jug and blue gingham',
  },
  {
    title: 'Oranges & Stripe',
    artist: 'Elise Marten',
    year: 2024,
    price: 60,
    start: 'A striped bowl heaped with oranges on a candy-stripe cloth',
  },
  {
    title: 'Pink Blooms',
    artist: 'Soren Vale',
    year: 2023,
    price: 55,
    start: 'Pink garden flowers in a cobalt striped jug against warm yellow',
  },
  {
    title: 'Citrus Jug',
    artist: 'Nora Feldt',
    year: 2024,
    price: 60,
    start: 'Leafy lemon branches in a striped jug on a sunlit table',
  },
  {
    title: 'Teacup & Lemon',
    artist: 'Ada Kerrow',
    year: 2023,
    price: 50,
    start: 'A blue-patterned teacup with a slice of lemon, all morning light',
  },
  {
    title: 'Blood Orange Bowl',
    artist: 'Pim Halden',
    year: 2024,
    price: 60,
    start: 'Halved blood oranges glowing in a white bowl on deep blue',
  },
  {
    title: 'Lemon Tree, Window',
    artist: 'Ines Morrow',
    year: 2022,
    price: 65,
    start: 'A potted lemon tree by an open window on a gingham table',
  },
  {
    title: 'Grapefruit Halves',
    artist: 'Juno Basset',
    year: 2024,
    price: 55,
    start: 'Pink grapefruit halves on a hand-painted checked plate',
  },
  {
    title: 'Daisies in Stripes',
    artist: 'Wren Calloway',
    year: 2023,
    price: 55,
    start: 'White daisies in a tall striped pitcher against blush pink',
  },
];

export const PRINTS: PrintItem[] = RAW_PRINTS.map((p, index) => ({
  index,
  title: p.title,
  artist: p.artist,
  year: p.year,
  price: p.price,
  description: `${p.start}${DESC_SUFFIX}`,
  cell: getSheetCell(index),
}));

export const PAPER_OPTIONS = ['Art Paper', 'Fine Art Paper', 'Recycled Paper'] as const;
export const SIZE_OPTIONS = [
  '11.7 × 16.5" (A3)',
  '16.5 × 23.4" (A2)',
  '23.4 × 33.1" (A1)',
  '33.1 × 46.8" (A0)',
] as const;
export const SIGNATURE_OPTIONS = ['Unsigned', 'Signed and Numbered'] as const;
export const FRAME_OPTIONS = ['Unframed', 'Classic Frame', 'Framed Canvas'] as const;

export const ACCORDIONS = [
  {
    id: 'paper-sizes',
    title: 'Paper & Sizes',
    body: 'Art Paper is a smooth 200 gsm matte stock. Fine Art Paper is a 310 gsm cotton rag with a soft texture. Recycled Paper is 100% post-consumer fibre.',
  },
  {
    id: 'delivery',
    title: 'Delivery Info',
    body: 'Prints are made to order and ship rolled in a tube within 3–5 working days. Framed pieces ship flat within 7–10 working days.',
  },
  {
    id: 'returns',
    title: 'Returns Policy',
    body: 'Unframed prints can be returned within 30 days in their original tube. Signed editions are final sale.',
  },
] as const;

export const SMALL_SCREEN_QUERY =
  '(max-width: 819px), (orientation: portrait) and (max-width: 1100px), (orientation: landscape) and (max-height: 500px)';

export function isSmallScreen(): boolean {
  return typeof window !== 'undefined' && window.matchMedia(SMALL_SCREEN_QUERY).matches;
}

export function isPortraitSmallScreen(): boolean {
  return (
    typeof window !== 'undefined' &&
    isSmallScreen() &&
    window.innerHeight > window.innerWidth
  );
}

export function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

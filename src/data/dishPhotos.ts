/**
 * Real photos of the ration dishes, cut out of the studio shoots (top view, transparent background).
 * Key: the dish id in the database without the "dish-xl-" prefix. Value: the photo's height at a width of 720 px.
 * File: /public/images/dishes/<key>.webp
 */
const HEIGHTS: Record<string, number> = {
  'omelet-tomato': 616,
  'chicken-cutlets-puree': 619,
  'chicken-sandwich': 460,
  'chicken-zharkoe': 468,
  'baked-chicken-tomato-cream': 455,
  'lazy-tolma-turkey': 460,
  'braised-cabbage-turkey': 453,
  'fish-veg-crust-buckwheat': 623,
  'beef-mushroom-stroganoff': 441,
  'dushbara-potato-chicken': 450,
  'bowl-bbq-chicken': 608,
  'bowl-trout': 613,
  'bowl-shrimp': 614,
  'bowl-chicken-thigh': 612,
  'poke-chicken-teriyaki': 450,
  'turkey-hedgehogs': 619,
  'meatballs-puree': 457,
  'chicken-meatballs-spaghetti': 609,
  'stuffed-pepper-julienne': 455,
  'mushroom-cream-soup': 619,
  'chicken-broccoli-buckwheat': 616,
  'chicken-burger': 456,
  'chicken-quesadilla': 458,
  'tuna-sandwich': 457,
  'crab-roll': 456,
  'chicken-salad': 462,
  'crepes-banana': 610,
  'crepe-chicken-mushroom': 455,
  'salad-olivier': 448,
  'salad-crab': 445,
  'salad-stolichny': 451,
  cheesecake: 457,
  'cottage-pancakes': 609,
  syrniki: 456,
  'protein-waffles': 456,
  'chocolate-protein-waffles': 450,
  'rice-porridge': 698,
  'protein-oatmeal': 690,
  'fruit-salad-yogurt': 695,
  'salad-shrimp': 609,
  'salmon-sandwich': 614,
  'potato-souffle-chicken-cheese': 702,
};

export interface DishPhoto { src: string; width: number; height: number }

export function dishPhoto(id: string): DishPhoto | null {
  const key = id.replace(/^dish-xl-/, '');
  const height = HEIGHTS[key];
  return height ? { src: `/images/dishes/${key}.webp`, width: 720, height } : null;
}

/** True for a cut-out tray (shown whole on a coloured background, never cropped). */
export const isCutout = (src?: string) => Boolean(src?.startsWith('/images/dishes/'));

/**
 * The picture of a dish: an uploaded one, else the studio photo.
 * Paths under /images/meals/ are old stand-ins showing other dishes, so they count as "no photo".
 */
export const dishImage = (id: string, image?: string | null): string =>
  image && !image.startsWith('/images/meals/') ? image : dishPhoto(id)?.src ?? '';

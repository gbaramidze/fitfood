/** Fields of the dish form, as text, so an empty field stays empty. */
export interface DishDraft {
  nameKa: string; nameRu: string; nameEn: string;
  descKa: string; descRu: string; descEn: string;
  ingKa: string; ingRu: string; ingEn: string;
  category: string; mealType: string; day: string; cookingMethod: string;
  calories: string; protein: string; fat: string; carbs: string; weight: string;
  cost: string; price: string;
  image: string;
  allergens: string[];
  channels: ('site' | 'pos')[];
}

/** "* Рис — 60 г" -> "Рис — 60 г", one ingredient per line. */
export const ingredientLines = (text: string): string[] => text.split('\n').map(l => l.replace(/^\s*[*•-]\s*/, '').trim()).filter(Boolean);

/* eslint-disable @typescript-eslint/no-explicit-any */
/** Reads one dish from JSON written by hand or by an assistant; field names may differ. Only what is present is returned. Throws on bad JSON. */
export function dishFromJson(text: string): Partial<DishDraft> {
  const clean = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  const parsed = JSON.parse(clean);
  const x: any = Array.isArray(parsed) ? parsed[0] : parsed;
  if (!x || typeof x !== 'object') throw new Error('not an object');

  const out: Partial<DishDraft> = {};
  const put = (key: keyof DishDraft, ...values: unknown[]) => {
    const v = values.find(a => a !== undefined && a !== null && a !== '');
    if (v !== undefined) (out as any)[key] = String(v);
  };
  /** { ka, ru, en } or one text for Georgian and Russian */
  const lang = (v: any, l: 'ka' | 'ru' | 'en') => (v && typeof v === 'object' && !Array.isArray(v) ? v[l] : l === 'en' ? undefined : v);
  const lines = (v: any) => (Array.isArray(v) ? v.join('\n') : v);
  const m = x.macros && typeof x.macros === 'object' ? x.macros : {};

  (['ka', 'ru', 'en'] as const).forEach(l => {
    const L = (l[0].toUpperCase() + l[1]) as 'Ka' | 'Ru' | 'En';
    put(`name${L}`, x[`name_${l}`], x[`name${L}`], lang(x.name, l), lang(x.title, l));
    put(`desc${L}`, x[`desc_${l}`], x[`desc${L}`], lang(x.description, l));
    put(`ing${L}`, lines(lang(x.ingredients, l)));
  });
  put('category', x.category);
  put('mealType', x.mealType, x.meal_type);
  put('day', x.day);
  put('cookingMethod', x.cookingMethod, x.cooking_method);
  put('calories', x.calories, x.kcal, m.calories);
  put('protein', x.protein, m.protein);
  put('fat', x.fat, m.fat);
  put('carbs', x.carbs, m.carbs);
  put('weight', x.weightGrams, x.weight, m.weightGrams, m.weight);
  put('cost', x.costPrice, x.cost, x.foodCost);
  put('price', x.retailPrice, x.price);
  put('image', x.image);
  if (Array.isArray(x.allergens)) out.allergens = x.allergens.map(String);
  const channels = Array.isArray(x.targetChannels) ? x.targetChannels.filter((c: unknown) => c === 'site' || c === 'pos') : [];
  if (channels.length) out.channels = channels;
  return out;
}

/** Two-language names used across the admin panel: [Russian, Georgian]. */
export type Lang = 'ru' | 'ka';
export type Pair = readonly [ru: string, ka: string];

export const CATEGORIES: Record<string, Pair> = {
  poultry: ['Птица', 'ქათამი და ფრინველი'],
  meat: ['Мясо', 'ხორცი'],
  fish: ['Рыба', 'თევზი'],
  seafood: ['Морепродукты', 'ზღვის პროდუქტები'],
  breakfast: ['Завтраки', 'საუზმე'],
  salad: ['Салаты', 'სალათები'],
  soup: ['Супы', 'წვნიანი'],
  snack: ['Перекусы', 'სამხარი'],
  dessert: ['Десерты', 'დესერტი'],
  drinks: ['Напитки', 'სასმელები'],
  other: ['Другое', 'სხვა'],
};
/** What the hall till shows as the category of a dish. */
export const CATEGORY_EN: Record<string, string> = {
  poultry: 'Poultry', meat: 'Meat', fish: 'Fish', seafood: 'Seafood', breakfast: 'Breakfast', salad: 'Salads', soup: 'Soups', snack: 'Snacks', dessert: 'Desserts', drinks: 'Drinks',
};

export const MEAL_TYPES: Record<string, Pair> = {
  breakfast: ['Завтрак', 'საუზმე'],
  lunch: ['Обед', 'სადილი'],
  snack: ['Перекус', 'სამხარი'],
  dinner: ['Ужин', 'ვახშამი'],
  dessert: ['Десерт', 'დესერტი'],
};

export const COOKING: Record<string, Pair> = {
  sous_vide: ['Су-вид', 'სუ-ვიდი'],
  classic: ['Обычное', 'ჩვეულებრივი'],
  baked: ['Запечённое', 'გამომცხვარი'],
  bake: ['Запечённое', 'გამომცხვარი'], // older dishes
  steamed: ['На пару', 'ორთქლზე'],
  grilled: ['Гриль', 'გრილი'],
  raw: ['Без обработки', 'ნატურალური'],
};

export const PAYMENTS: Record<string, Pair> = {
  card: ['Карта', 'ბარათი'],
  cash: ['Наличные', 'ნაღდი'],
  split: ['Карта и наличные', 'ბარათი და ნაღდი'],
  free: ['Бесплатно', 'უფასო'],
};

export const DISCOUNTS: Record<string, Pair> = {
  none: ['Без скидки', 'ფასდაკლების გარეშე'],
  percent50: ['Скидка 50%', 'ფასდაკლება 50%'],
  partner: ['Партнёрская, 50% на напитки', 'პარტნიორის, 50% სასმელებზე'],
  free: ['Бесплатно', 'უფასო'],
  staff: ['Персонал', 'პერსონალი'],
  fixed4: ['Минус 4 ₾ с блюда', 'მინუს 4 ₾ კერძზე'],
  preorder: ['Предзаказ', 'წინასწარი შეკვეთა'],
};

export const WRITE_OFF_REASONS: Record<string, Pair> = {
  expired: ['Вышел срок, испортилось', 'ვადაგასული, გაფუჭებული'],
  damaged: ['Брак или повреждённая упаковка', 'დაზიანებული ან ბრაკი'],
  sample: ['Дегустация', 'დეგუსტაცია'],
  kitchen_waste: ['Потери на кухне', 'სამზარეულოს დანაკარგი'],
  other: ['Другая причина', 'სხვა მიზეზი'],
};

export const EXPENSES: Record<string, Pair> = {
  rent: ['Аренда', 'იჯარა'],
  utilities: ['Коммунальные', 'კომუნალური'],
  packaging: ['Упаковка', 'შეფუთვა'],
  marketing: ['Реклама', 'რეკლამა'],
  logistics: ['Доставка и топливо', 'ტრანსპორტი და საწვავი'],
  ingredients: ['Закупка продуктов', 'პროდუქტების შესყიდვა'],
  equipment: ['Оборудование', 'აღჭურვილობა'],
  taxes: ['Налоги', 'გადასახადები'],
  other: ['Другое', 'სხვა'],
};

export const EXPENSE_PAYMENTS: Record<string, Pair> = {
  bank: ['Перевод со счёта', 'საბანკო გადარიცხვა'],
  card: ['Карта компании', 'კორპორატიული ბარათი'],
  cash: ['Наличные', 'ნაღდი ფული'],
};

export const ROLES: Record<string, Pair> = {
  chef: ['Шеф-повар', 'მთავარი შეფი'],
  sous_chef: ['Су-шеф', 'სუ-შეფი'],
  cook: ['Повар', 'მზარეული'],
  packer: ['Упаковщик', 'დამფასოებელი'],
  courier: ['Курьер', 'კურიერი'],
  manager: ['Менеджер', 'მენეჯერი'],
  nutritionist: ['Диетолог', 'დიეტოლოგი'],
  executive: ['Руководитель', 'ხელმძღვანელი'],
};

export const ORDER_STATUS: Record<string, Pair> = {
  new: ['Новый', 'ახალი'],
  confirmed: ['Подтверждён', 'დადასტურებული'],
  active: ['Доставляется', 'მიწოდება მიმდინარეობს'],
  completed: ['Завершён', 'დასრულებული'],
  cancelled: ['Отменён', 'გაუქმებული'],
};
export const ORDER_PAY_METHOD: Record<string, Pair> = {
  online: ['Картой на сайте', 'ბარათით საიტზე'],
  transfer: ['Переводом', 'გადარიცხვით'],
  gym: ['В зале', 'დარბაზში'],
};
export const ORDER_PAY_STATUS: Record<string, Pair> = {
  unpaid: ['Не оплачен', 'გადაუხდელი'],
  pending: ['Ждём оплату', 'გადახდის მოლოდინში'],
  paid: ['Оплачен', 'გადახდილი'],
  failed: ['Оплата не прошла', 'გადახდა ვერ შესრულდა'],
};

export const CLIENT_STATUS: Record<string, Pair> = {
  active: ['Активный', 'აქტიური'],
  paused: ['Пауза', 'პაუზა'],
  completed: ['Завершён', 'დასრულებული'],
  unpaid: ['Ждёт оплаты', 'გადახდის მოლოდინში'],
};
export const CLIENT_SLOTS: Record<string, Pair> = {
  morning: ['Утро 06:30–08:30', 'დილა 06:30–08:30'],
  comfort: ['Утро 08:30–10:30', 'დილა 08:30–10:30'],
  evening: ['Вечер', 'საღამო'],
};

export const WEEKDAYS: Pair[] = [
  ['воскресенье', 'კვირა'], ['понедельник', 'ორშაბათი'], ['вторник', 'სამშაბათი'], ['среда', 'ოთხშაბათი'], ['четверг', 'ხუთშაბათი'], ['пятница', 'პარასკევი'], ['суббота', 'შაბათი'],
];
export const WEEKDAYS_SHORT: Pair[] = [
  ['вс', 'კვ'], ['пн', 'ორ'], ['вт', 'სმ'], ['ср', 'ოთ'], ['чт', 'ხთ'], ['пт', 'პრ'], ['сб', 'შბ'],
];
/** Menu day keys, Monday first. */
export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
const MONTHS: Pair[] = [
  ['января', 'იანვარი'], ['февраля', 'თებერვალი'], ['марта', 'მარტი'], ['апреля', 'აპრილი'], ['мая', 'მაისი'], ['июня', 'ივნისი'],
  ['июля', 'ივლისი'], ['августа', 'აგვისტო'], ['сентября', 'სექტემბერი'], ['октября', 'ოქტომბერი'], ['ноября', 'ნოემბერი'], ['декабря', 'დეკემბერი'],
];
const MONTHS_SHORT: Pair[] = [
  ['янв', 'იან'], ['фев', 'თებ'], ['мар', 'მარ'], ['апр', 'აპრ'], ['мая', 'მაი'], ['июн', 'ივნ'], ['июл', 'ივლ'], ['авг', 'აგვ'], ['сен', 'სექ'], ['окт', 'ოქტ'], ['ноя', 'ნოე'], ['дек', 'დეკ'],
];

const at = (lang: Lang) => (lang === 'ka' ? 1 : 0);
export const pick = (map: Record<string, Pair>, id: string | undefined, lang: Lang) => map[id || '']?.[at(lang)] || id || '';
export const weekdayName = (weekday: number, lang: Lang, short = false) => (short ? WEEKDAYS_SHORT : WEEKDAYS)[weekday][at(lang)];

const nbsp = '\u00a0';
const group = (s: string) => s.replace(/\B(?=(\d{3})+(?!\d))/g, nbsp);

/** 14166.5 -> "14 166,5"; decimals only when asked. */
export function num(v: number, digits = 0): string {
  const n = Number.isFinite(v) ? v : 0;
  const [int, frac] = Math.abs(n).toFixed(digits).split('.');
  const zero = Number(int) === 0 && !Number(frac || 0);
  return `${n < 0 && !zero ? '−' : ''}${group(int)}${frac ? `,${frac}` : ''}`;
}
/** Whole GEL from 100 up, tetri below. */
export const money = (v: number, digits?: number) => `${num(v, digits ?? (Math.abs(v) >= 100 || Number.isInteger(v) ? 0 : 2))}${nbsp}₾`;
export const exact = (v: number) => `${num(v, 2)}${nbsp}₾`;

/** "2026-12-23" -> "23 дек" / "23 декабря" / with the weekday. */
export function dayName(day: string, lang: Lang, form: 'short' | 'long' | 'weekday' = 'short'): string {
  const [y, m, d] = day.split('-').map(Number);
  if (!y || !m || !d) return day;
  const month = (form === 'short' ? MONTHS_SHORT : MONTHS)[m - 1][at(lang)];
  const base = `${d}${nbsp}${month}`;
  if (form !== 'weekday') return base;
  return `${base}, ${weekdayName(new Date(Date.UTC(y, m - 1, d)).getUTCDay(), lang)}`;
}

/** ISO time -> Batumi "23 дек, 14:05". */
export function timeName(iso: string | undefined, lang: Lang, withDay = true): string {
  const t = Date.parse(iso || '');
  if (Number.isNaN(t)) return '';
  const d = new Date(t + 4 * 3_600_000).toISOString();
  return withDay ? `${dayName(d.slice(0, 10), lang)}, ${d.slice(11, 16)}` : d.slice(11, 16);
}

/** Russian plural: 1 блюдо, 2 блюда, 5 блюд. */
export function plural(n: number, one: string, few: string, many: string): string {
  const a = Math.abs(Math.round(n)) % 100;
  const b = a % 10;
  return a > 10 && a < 20 ? many : b === 1 ? one : b >= 2 && b <= 4 ? few : many;
}

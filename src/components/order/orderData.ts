import { Locale, Program } from '@/types';
import { mealsFor } from '@/lib/rationOptions';

export { CALORIE_LEVELS, enabledOptions } from '@/lib/rationOptions';

/** Ration lengths offered on the site. */
export const DURATIONS: { days: number }[] = [{ days: 2 }, { days: 7 }, { days: 14 }, { days: 30 }];

/**
 * PRICING — a fixed price per dish, a little under what the same dish costs in the hall (about 20 GEL a container).
 *
 *   PRICE_MAIN      one main dish (breakfast, lunch, dinner) in a 2-day ration, GEL
 *   PRICE_SNACK     one snack / salad / dessert in a 2-day ration, GEL
 *   DISCOUNT        discount for longer rations
 *
 * The cost side, for the "never at a loss" check (GEL):
 *   COST_MAIN_LOADED    food + container + kitchen salaries ≈ 13  (food and container alone ≈ 6)
 *   COST_SNACK_LOADED   an average snack, salaries included
 * Even the 30-day price stays above the loaded cost; see `marginAt` below.
 */
export const PRICE_MAIN = 16;
export const PRICE_SNACK = 8;
export const DISCOUNT: Record<number, number> = { 2: 0, 7: 0.05, 14: 0.08, 30: 0.12 };
export const COST_MAIN_LOADED = 13;
export const COST_SNACK_LOADED = 5.5;
const COST_MAIN_FOOD = 6;

/** Mains are always breakfast + lunch + dinner; every meal above 3 is a snack, salad or dessert. */
const split = (meals: number) => {
  if (meals >= 7) return { mains: 3 + (meals - 6), snacks: 3 }; // 7 meals = a second main dish, still 3 snacks
  return { mains: 3, snacks: Math.max(0, meals - 3) };
};

/**
 * More calories = bigger, pricier dishes, so the price follows the calories a little within the same number of meals.
 * REF_KCAL is the level where the base price above applies; ELASTICITY says how much of the calorie difference is
 * charged (0.35: 10% more calories -> 3.5% higher price).
 */
const REF_KCAL: Record<number, number> = { 3: 1000, 4: 1250, 5: 1800, 6: 2500, 7: 3000 };
const ELASTICITY = 0.35;
/** A ration is never sold below its loaded cost + this margin, whatever the discount. */
const MIN_MARGIN = 0.05;

/** What a day of this ration costs us, salaries included. */
export function dayCost(meals: number) {
  const { mains, snacks } = split(meals);
  return mains * COST_MAIN_LOADED + snacks * COST_SNACK_LOADED;
}

/** The salaries part of a day's cost: it is counted on the main dishes only. */
export const kitchenWork = (meals: number) => split(meals).mains * (COST_MAIN_LOADED - COST_MAIN_FOOD);

/** Price per day in GEL for a ration of `days` days (discount included). */
const perDay = (meals: number, kcal: number, days: number) => {
  const { mains, snacks } = split(meals);
  const disc = DISCOUNT[days] ?? 0;
  const ref = REF_KCAL[Math.min(7, Math.max(3, meals))];
  const factor = kcal > 0 ? 1 + ELASTICITY * (kcal / ref - 1) : 1;
  const floor = (dayCost(meals) * (1 + MIN_MARGIN)) / (1 - disc);
  return Math.max((mains * PRICE_MAIN + snacks * PRICE_SNACK) * factor, floor) * (1 - disc);
};

/** Price in GEL of `days` days of a ration with `meals` meals and `kcal` calories a day. */
export const rationPrice = (meals: number, kcal: number, days: number) => Math.round(perDay(meals, kcal, days) * days);

/** Full price of one day, no long-order discount: what a received day costs when the ration is cancelled. */
export const fullDayPrice = (calories: number) => rationPrice(mealsFor(undefined, calories), calories, 2) / 2;

/** Profit over the loaded cost for a ration of `days` days, as a share of the cost (0.1 = +10%). */
export const marginAt = (meals: number, kcal: number, days: number) => perDay(meals, kcal, days) / dayCost(meals) - 1;

// For now we deliver only in the evening, 20:00–23:00, in one-hour windows.
export type SlotId = 'e20' | 'e21' | 'e22';

export const SLOTS: { id: SlotId; time: string }[] = [
  { id: 'e20', time: '20:00 – 21:00' },
  { id: 'e21', time: '21:00 – 22:00' },
  { id: 'e22', time: '22:00 – 23:00' },
];

export const CONTACT = {
  phone: '+995 596 56 99 99',
  phoneHref: 'tel:+995596569999',
  instagram: 'https://www.instagram.com/fitnessfood.ge',
  instagramHandle: '@fitnessfood.ge',
  address: { ka: 'ლეხ და მარია კაჩინსკების ქ. 5ბ', ru: 'ул. Леха и Марии Качинских, 5Б', en: '5B Lech and Maria Kaczynski St' } as Record<Locale, string>,
  mapHref: 'https://www.google.com/maps/search/?api=1&query=5b+Lech+and+Maria+Kaczynski+St+Batumi',
};

/** The company behind the site: shown in the footer and in the documents (/terms, /refund, /privacy). */
export const COMPANY = {
  name: { ka: 'შპს „თეატრო“', ru: 'ООО «Teatro»', en: 'LTD Teatro' } as Record<Locale, string>,
  id: '445788416',
  address: { ka: `ბათუმი, ${CONTACT.address.ka}`, ru: `Батуми, ${CONTACT.address.ru}`, en: `${CONTACT.address.en}, Batumi, Georgia` } as Record<Locale, string>,
  email: 'contact@teatro.ge',
  emails: ['contact@teatro.ge', 'manager@teatro.ge'],
  phone: '+995 598 25 44 44',
  phoneHref: 'tel:+995598254444',
  site: 'https://teatro.ge',
};

// Payment methods (first stage): online card, bank transfer, cash at a partner fitness gym. Nothing else.
export type PayId = 'online' | 'transfer' | 'gym';

/** Gyms where a customer can pay cash. `id` is the partner point id in the database (partner_points). */
export const GYMS: { id: string; name: string; address: Record<Locale, string> }[] = [
  { id: 'point-mega-gym', name: 'Mega Gym', address: { ka: 'კაჩინსკების 5ბ', ru: 'ул. Качинских 5Б', en: '5B Kachinski St' } },
  { id: 'point-fitness-academy', name: 'Fitness Academy', address: { ka: 'ფიროსმანის 18', ru: 'ул. Пиросмани 18', en: '18 Pirosmani St' } },
  { id: 'point-bba', name: 'BBA', address: { ka: 'კაჩინსკების 1', ru: 'ул. Качинских 1', en: '1 Kachinski St' } },
];

/** Bank details for "bank transfer". Fill these in and they are shown to the customer right after the order. */
export const TRANSFER = { bank: '', iban: '', recipient: '' };

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Delivery is planned two days ahead: an order made today (even at 23:00) starts the day after tomorrow. */
export const LEAD_DAYS = 2;

/** Today's calendar date in Batumi (Georgia, UTC+4), as a local Date at midnight — the same on the phone and on the server. */
export const batumiToday = (now: Date = new Date()): Date => {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Tbilisi', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  const [y, m, d] = p.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};

// Own date names, so Georgian / Russian / English always read correctly (no dependence on the browser's Intl data).
// Weekday arrays start on Sunday (Date#getDay); month arrays on January.
export const MONTH_NOM: Record<Locale, string[]> = {
  ka: ['იანვარი', 'თებერვალი', 'მარტი', 'აპრილი', 'მაისი', 'ივნისი', 'ივლისი', 'აგვისტო', 'სექტემბერი', 'ოქტომბერი', 'ნოემბერი', 'დეკემბერი'],
  ru: ['Январь', 'Февраль', 'Март', 'Апрель', 'Май', 'Июнь', 'Июль', 'Август', 'Сентябрь', 'Октябрь', 'Ноябрь', 'Декабрь'],
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
};
const MONTH_GEN: Record<Locale, string[]> = {
  ka: MONTH_NOM.ka,
  ru: ['января', 'февраля', 'марта', 'апреля', 'мая', 'июня', 'июля', 'августа', 'сентября', 'октября', 'ноября', 'декабря'],
  en: MONTH_NOM.en,
};
const MONTH_SHORT: Record<Locale, string[]> = {
  ka: ['იან', 'თებ', 'მარ', 'აპრ', 'მაი', 'ივნ', 'ივლ', 'აგვ', 'სექ', 'ოქტ', 'ნოე', 'დეკ'],
  ru: ['янв', 'фев', 'мар', 'апр', 'мая', 'июн', 'июл', 'авг', 'сен', 'окт', 'ноя', 'дек'],
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
};
export const WEEKDAY_LONG: Record<Locale, string[]> = {
  ka: ['კვირა', 'ორშაბათი', 'სამშაბათი', 'ოთხშაბათი', 'ხუთშაბათი', 'პარასკევი', 'შაბათი'],
  ru: ['воскресенье', 'понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота'],
  en: ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
};
export const WEEKDAY_SHORT: Record<Locale, string[]> = {
  ka: ['კვი', 'ორშ', 'სამ', 'ოთხ', 'ხუთ', 'პარ', 'შაბ'],
  ru: ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'],
  en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
};

/** "Fri, 13 Nov" — pass any of weekday / day / month; 'long' spells names out. */
export function fmtDate(
  d: Date,
  l: Locale,
  o: { weekday?: 'short' | 'long'; day?: 'numeric'; month?: 'short' | 'long' }
): string {
  const wd = o.weekday ? (o.weekday === 'long' ? WEEKDAY_LONG : WEEKDAY_SHORT)[l][d.getDay()] : '';
  const dm = [o.day ? String(d.getDate()) : '', o.month ? (o.month === 'long' ? MONTH_GEN : MONTH_SHORT)[l][d.getMonth()] : '']
    .filter(Boolean)
    .join(' ');
  return wd && dm ? `${wd}, ${dm}` : wd || dm;
}

type Str = Record<Locale, string>;
const s = (ka: string, ru: string, en: string): Str => ({ ka, ru, en });

export const T = {
  // header
  navHome: s('მთავარი', 'Главная', 'Home'),
  navMenu: s('მენიუ', 'Меню', 'Menu'),
  navCalc: s('კალკულატორი', 'Калькулятор', 'Calculator'),
  navAbout: s('ჩვენ შესახებ', 'О нас', 'About us'),
  navContacts: s('კონტაქტი', 'Контакты', 'Contacts'),
  navDelivery: s('მიტანა', 'Доставка', 'Delivery'),
  navOpen: s('მენიუს გახსნა', 'Открыть меню', 'Open menu'),
  navLang: s('ენა', 'Язык', 'Language'),

  // home page
  homeTitle: s('რაციონი მომზადების გარეშე', 'Рацион без готовки', 'Meals without the cooking'),
  homeSub: s(
    'აირჩიე კალორია და ნახე, რას მიიღებ. ბათუმში მოგიტანთ საღამოს.',
    'Выберите калории и посмотрите, что получите. По Батуми привозим вечером.',
    'Pick your calories and see what you get. We deliver in Batumi in the evening.'
  ),
  homeKcalLabel: s('რამდენი კალორია დღეში?', 'Сколько калорий в день?', 'How many calories a day?'),
  homeMacros: s('დღეში: ცილა {p}\u00a0გ, ცხიმი {f}\u00a0გ, ნახშირწყალი {c}\u00a0გ', 'За день: белки {p}\u00a0г, жиры {f}\u00a0г, углеводы {c}\u00a0г', 'Per day: protein {p}\u00a0g, fat {f}\u00a0g, carbs {c}\u00a0g'),
  homeOrderKcal: s('შეუკვეთე {n} კკალ', 'Заказать на {n} ккал', 'Order {n} kcal'),
  homePriceNote: s('ფასი ერთი დღისაა, 30-დღიანი შეკვეთისას.', 'Цена за день при заказе на 30 дней.', 'Price per day when you order 30 days.'),
  choAsk: s('როგორ ავარჩიოთ რაციონი?', 'Как подберём рацион?', 'How shall we pick your ration?'),
  choPick: s('არჩევა', 'Выбрать', 'Choose'),
  choPickText: s('{a}-დან {b} კკალ-მდე, დღეში {gel}\u00a0GEL-დან', 'От {a} до {b} ккал, от {gel}\u00a0GEL в\u00a0день', '{a} to {b} kcal, from {gel} GEL a day'),
  choCalcText: s('ექვსი კითხვა და შენი ნორმა მზადაა', 'Шесть вопросов, и ваша норма готова', 'Six questions and you have your number'),
  choChange: s('სხვა კალორია', 'Другие калории', 'Other calories'),
  durAsk: s('რამდენი დღით?', 'На сколько дней?', 'For how many days?'),
  startAsk: s('როდის დავიწყოთ?', 'Когда начнём?', 'When shall we start?'),
  slotAsk: s('რომელ საათზე მოვიტანოთ?', 'Во сколько привозить?', 'What time shall we deliver?'),
  whoAsk: s('ვინ მიიღებს შეკვეთას?', 'Кто получает заказ?', 'Who receives the order?'),
  whereAsk: s('სად მოვიტანოთ?', 'Куда привезти?', 'Where shall we deliver?'),
  payAsk: s('როგორ გადაიხდი?', 'Как оплатите?', 'How will you pay?'),
  sDays: s('ვადა', 'Срок', 'Duration'),
  sByAddress: s('მისამართის მიხედვით', 'по адресу', 'depends on the address'),
  submitSum: s('შეკვეთა, {n} GEL', 'Заказать за {n} GEL', 'Order for {n} GEL'),
  homeCalcShort: s('გამოთვლა', 'Рассчитать', 'Calculate'),
  homeDontKnow: s('არ იცი, რამდენი გჭირდება?', 'Не знаете, сколько вам нужно?', 'Not sure how much you need?'),
  homeBest: s('შენთვის', 'Для вас', 'For you'),
  homeCalc: s('გამოთვალე ჩემი კალორია', 'Рассчитать мою норму', 'Work out my calories'),
  homeSaved: s('გათვლა: {who}.', 'Расчёт: {who}.', 'Based on: {who}.'),
  homeTooLow: s(
    '{cal} კკალ ძალიან ცოტაა შენი მონაცემებისთვის ({who}). თუ სხვისთვის ირჩევ, გამოთვალე თავიდან.',
    '{cal} ккал слишком мало для сохранённых данных ({who}). Если выбираете для другого человека, рассчитайте заново.',
    '{cal} kcal is too low for the saved details ({who}). If this is for someone else, calculate again.'
  ),
  homeRecalc: s('თავიდან გამოთვლა', 'Рассчитать заново', 'Calculate again'),
  homeChanges: s('კერძები ყოველდღე იცვლება.', 'Блюда меняются каждый день.', 'The dishes change daily.'),
  homeDishes: s('რას ვამზადებთ', 'Что мы готовим', 'What we cook'),
  homeDishesText: s(
    'მენიუში {n} კერძია. ნებისმიერ დღეს შეგიძლია კერძი სხვით შეცვალო.',
    'Блюд в меню: {n}. Любое можно заменить в любой день рациона.',
    'There are {n} dishes on the menu. You can swap any dish on any day.'
  ),
  dayFor: s('მაგალითად, ერთი დღე {cal} კკალ-ზე', 'Например, один день на {cal} ккал', 'For example, one day at {cal} kcal'),
  homeOwnBtn: s('შეადგინე მენიუ თავად', 'Составить меню самому', 'Make my own menu'),
  homePrev: s('წინა კერძები', 'Предыдущие блюда', 'Previous dishes'),
  homeNext: s('შემდეგი კერძები', 'Следующие блюда', 'Next dishes'),
  homeWhy: s('იცი, რას ჭამ', 'Вы знаете, что едите', 'You know what you eat'),
  homeWhyText: s(
    'კალორია, ცილა, ცხიმი და ნახშირწყალი თავსახურზე წერია. შემადგენლობასა და წონას კი შეკვეთამდე ნახავ, აქვე, საიტზე.',
    'Калории, белки, жиры и углеводы написаны на крышке. А состав и вес видны здесь, на сайте, ещё до заказа.',
    'Calories, protein, fat and carbs are printed on the lid. Ingredients and weight are here on the site, before you order.'
  ),
  homeWhyWho: s('რაციონებს ნუტრიციოლოგები ადგენენ.', 'Рационы составляют нутрициологи.', 'Nutritionists put the rations together.'),
  homeKitchen: s('ვამზადებთ ჩვენს სამზარეულოში', 'Готовим на своей кухне', 'Cooked in our own kitchen'),
  homeKitchenText: s('თავად ვჭრით, ვხარშავთ და ვფუთავთ. ბათუმში.', 'Сами режем, варим и упаковываем. В Батуми.', 'We chop, cook and pack it ourselves. In Batumi.'),
  homePause: s('ვიდეოს შეჩერება', 'Остановить видео', 'Pause the video'),
  homePlay: s('ვიდეოს ჩართვა', 'Включить видео', 'Play the video'),
  homeProtein: s('ცილა', 'Белки', 'Protein'),
  homeFat: s('ცხიმი', 'Жиры', 'Fat'),
  homeCarbs: s('ნახშირწყალი', 'Углеводы', 'Carbs'),
  homeWeight: s('წონა', 'Вес', 'Weight'),
  homeDelivery: s('მიწოდების პირობები', 'Условия доставки', 'Delivery terms'),
  homePay: s('გადახდა', 'Оплата', 'Payment'),
  homePayText: s('ბარათით ონლაინ, გადარიცხვით ან ნაღდით პარტნიორ დარბაზში', 'Картой онлайн, переводом или наличными в зале-партнёре', 'Card online, bank transfer, or cash at a partner gym'),

  // home page, 2026-12 redesign
  homeHeroSub: s(
    'კერძები ჩვენი სამზარეულოდან, დათვლილი კალორიებით. ბათუმში საღამოს მოგიტანთ.',
    'Блюда с нашей кухни, калории уже посчитаны. Привозим по Батуми вечером.',
    'Dishes from our kitchen, calories already counted. Delivered in Batumi in the evening.'
  ),
  homePickRation: s('რაციონის არჩევა', 'Выбрать рацион', 'Choose a ration'),
  factKcal: s('კკალ დღეში', 'ккал в день', 'kcal a day'),
  factFrom: s('{n} GEL-დან', 'от {n} GEL', 'from {n} GEL'),
  factPrice: s('დღე, 30-დღიან შეკვეთაზე', 'за день при заказе на 30 дней', 'a day on a 30-day order'),
  factDelivery: s('მიტანა საღამოს', 'доставка вечером', 'evening delivery'),
  factDishes: s('კერძი მენიუში', 'блюд в меню', 'dishes on the menu'),
  dayTitle: s('ერთი დღე {cal} კკალ-ზე', 'Один день на {cal} ккал', 'One day at {cal} kcal'),
  dayPerDay: s('დღეში, 30-დღიან შეკვეთაზე', 'в день при заказе на 30 дней', 'a day on a 30-day order'),
  menuAll: s('ყველა', 'Все', 'All'),
  menuShowAll: s('ყველა კერძის ნახვა ({n})', 'Показать все блюда ({n})', 'Show all dishes ({n})'),
  menuShowLess: s('ნაკლების ჩვენება', 'Свернуть', 'Show fewer'),
  dishProtein: s('{kcal} კკალ, ცილა {p}\u00a0გ', '{kcal} ккал, белки {p}\u00a0г', '{kcal} kcal, protein {p}\u00a0g'),
  stHowTitle: s('როგორ მუშაობს', 'Как это работает', 'How it works'),
  stHow1: s('აირჩიე კალორია', 'Выберите калории', 'Pick your calories'),
  stHow1Text: s('1000-დან 3000-მდე. ან უპასუხე ექვს კითხვას და ნორმას ჩვენ გამოვთვლით.', 'От 1000 до 3000. Или ответьте на шесть вопросов, и мы рассчитаем норму.', 'From 1000 to 3000. Or answer six questions and we work out your number.'),
  stHow2: s('აირჩიე ვადა', 'Выберите срок', 'Choose how long'),
  stHow2Text: s('2-დან 30 დღემდე. რაც მეტი დღეა, მით იაფია თითოეული.', 'От 2 до 30 дней. Чем дольше срок, тем дешевле каждый день.', 'From 2 to 30 days. The longer the order, the cheaper each day.'),
  stHow3: s('შეცვალე კერძები', 'Поменяйте блюда', 'Swap dishes'),
  stHow3Text: s('რაღაც არ გიყვარს? ნებისმიერი კერძი შეცვალე ნებისმიერ დღეს.', 'Что-то не любите? Замените любое блюдо в любой день.', "Not keen on something? Swap any dish on any day."),
  stHow4: s('მიიღე საღამოს', 'Получайте вечером', 'Receive it in the evening'),
  stHow4Text: s('კურიერი მოგიტანს 20:00-დან 23:00-მდე, შენს მიერ არჩეულ საათში.', 'Курьер привезёт с 20:00 до 23:00, в выбранный вами час.', 'A courier brings it between 20:00 and 23:00, in the hour you choose.'),
  dpAllergens: s('ალერგენები', 'Аллергены', 'Allergens'),
  dpMore: s('კიდევ მენიუდან', 'Ещё из меню', 'More from the menu'),
  dpInRation: s(
    'ეს კერძი რაციონებშია. კალორიას შენ ირჩევ, კერძს კი ნებისმიერ დღეს შეცვლი.',
    'Это блюдо входит в рационы. Калории выбираете вы, а любое блюдо можно заменить в любой день.',
    'This dish is part of the rations. You pick the calories and can swap any dish on any day.'
  ),
  dpPage: s('კერძის გვერდი', 'Страница блюда', 'Dish page'),
  dpBack: s('მთელი მენიუ', 'Всё меню', 'Whole menu'),
  storyClose: s('დახურვა', 'Закрыть', 'Close'),
  storySoundOn: s('ხმის ჩართვა', 'Включить звук', 'Turn the sound on'),
  storySoundOff: s('ხმის გამორთვა', 'Выключить звук', 'Turn the sound off'),
  reelsTitle: s('როგორ ვამზადებთ', 'Как мы готовим', 'How we cook'),
  reelsText: s('ოთხი კერძი მენიუდან, დაჭრიდან შეფუთვამდე.', 'Четыре блюда из меню, от нарезки до упаковки.', 'Four dishes from the menu, from chopping to packing.'),
  whyLid: s('კალორია და მაკროები ყველა თავსახურზე', 'КБЖУ на каждой крышке', 'Calories and macros on every lid'),
  whySite: s('შემადგენლობა და წონა საიტზე', 'Состав и вес на сайте', 'Ingredients and weight on the site'),
  whyFresh: s('ვამზადებთ ყოველდღე, ბათუმში', 'Готовим каждый день, в Батуми', 'Cooked every day, in Batumi'),
  shipSlots: s('მიტანის საათები', 'Часы доставки', 'Delivery hours'),
  shipZones: s('ზონები და ფასი', 'Зоны и стоимость', 'Zones and prices'),
  shipGyms: s('ნაღდით გადახდა დარბაზში', 'Оплата наличными в зале', 'Pay cash at a gym'),

  // the menu page
  mpTitle: s('მენიუ', 'Меню', 'Menu'),
  mpSub: s(
    '{n} კერძი. ნებისმიერი შეგიძლია ჩასვა რაციონში ან შეცვალო ნებისმიერ დღეს. ყოველ კერძს აქვს კალორია, ცილა, ცხიმი და ნახშირწყალი.',
    '{n} блюда. Любое можно поставить в рацион или заменить в любой день. У каждого посчитаны калории, белки, жиры и углеводы.',
    '{n} dishes. Put any of them in your ration or swap it on any day. Every dish has its calories, protein, fat and carbs counted.'
  ),
  mpSearch: s('კერძის ძებნა', 'Найти блюдо', 'Find a dish'),
  mpSort: s('დალაგება', 'Сортировка', 'Sort'),
  mpSortMenu: s('მენიუს მიხედვით', 'Как в меню', 'Menu order'),
  mpSortKcal: s('ნაკლები კალორია', 'Меньше калорий', 'Fewest calories'),
  mpSortProtein: s('მეტი ცილა', 'Больше белка', 'Most protein'),
  mpNone: s('ვერაფერი მოიძებნა. სცადე სხვა სიტყვა ან კატეგორია.', 'Ничего не нашлось. Попробуйте другое слово или раздел.', 'Nothing found. Try another word or section.'),
  mpMore: s('კიდევ მენიუში', 'Ещё в меню', 'Also on the menu'),
  mpDish: s('კერძი', 'Блюдо', 'Dish'),
  mpP: s('ც', 'Б', 'P'),
  mpF: s('ცხ', 'Ж', 'F'),
  mpC: s('ნ', 'У', 'C'),
  mpCtaTitle: s('შეადგინე რაციონი ამ კერძებიდან', 'Соберите рацион из этих блюд', 'Build a ration from these dishes'),
  mpCtaText: s(
    'აირჩიე კალორია და კვირის მენიუ თავად შედგება. ნებისმიერ კერძს შეცვლი ერთი დაჭერით.',
    'Выберите калории, и меню на неделю составится само. Любое блюдо меняется одним нажатием.',
    'Pick your calories and the week’s menu builds itself. Swap any dish with one tap.'
  ),
  mpOpenAll: s('მთელი მენიუ ({n})', 'Всё меню ({n})', 'The whole menu ({n})'),
  mpFactDishes: s('კერძი', 'блюд', 'dishes'),
  mpFactKcal: s('კკალ ერთ კერძში', 'ккал в одном блюде', 'kcal per dish'),
  mpFactProtein: s('ცილა მაქსიმუმ', 'белка максимум', 'protein at most'),

  nfTitle: s('ეს გვერდი არ არსებობს', 'Такой страницы нет', 'This page doesn’t exist'),
  nfText: s(
    'ბმული შეიძლება მოძველდა. მთავარი გვერდიდან შეგიძლია აირჩიო რაციონი ან ნახო მენიუ.',
    'Возможно, ссылка устарела. На главной можно выбрать рацион или посмотреть меню.',
    'The link may be out of date. From the home page you can pick a ration or look at the menu.'
  ),
  nfHome: s('მთავარ გვერდზე', 'На главную', 'To the home page'),

  brandTag: s('რაციონები ბათუმში', 'Рационы в Батуми', 'Meal plans in Batumi'),
  back: s('მთავარი', 'На главную', 'Home'),
  order: s('შეკვეთა', 'Заказать', 'Order'),
  heroKicker: s('ონლაინ შეკვეთა · ბათუმი', 'Онлайн-заказ · Батуми', 'Order online · Batumi'),
  heroTitle1: s('შეკვეთე შენი', 'Собери свой', 'Build your'),
  heroTitle2: s('რაციონი', 'рацион', 'ration'),
  heroTitle3: s('3 წუთში', 'за 3 минуты', 'in 3 minutes'),
  heroSub: s(
    'აირჩიე პროგრამა, კალორიები და დღეები. ნახე რას მიიღებ ყოველ დღე — და ჩვენ მოგიტანთ კარამდე.',
    'Выберите программу, калории и срок. Посмотрите, что будете есть каждый день — и мы привезём к двери.',
    'Pick a program, calories and duration. Preview what you will eat each day — we deliver to your door.'
  ),
  heroCta: s('რაციონის აწყობა', 'Собрать рацион', 'Build my ration'),
  stat1: s('გამეორების გარეშე', 'без повторов', 'no repeats'),
  stat2: s('ზუსტი ბჟუ', 'точный КБЖУ', 'exact macros'),
  stat3: s('მიტანა ბათუმში', 'доставка по Батуми', 'Batumi delivery'),
  stat4: s('კერძი ბაზაში', 'блюд в базе', 'dishes'),

  s1: s('პროგრამა', 'Программа', 'Program'),
  s2: s('კალორიები და ვადა', 'Калории и срок', 'Calories & duration'),
  s3: s('ხანგრძლივობა', 'Срок', 'Duration'),
  s4: s('დაწყება და მიტანა', 'Старт и доставка', 'Start & delivery'),
  s5: s('ალერგიები', 'Аллергии и стоп-лист', 'Allergies & stop-list'),
  s6: s('შენი მენიუ', 'Ваше меню', 'Your menu'),
  s7: s('კონტაქტები', 'Контакты и оплата', 'Contacts & payment'),

  perDay: s('დღე', 'день', 'day'),
  from: s('დან', 'от', 'from'),
  mealsDay: s('კვება დღეში', 'приёмов пищи в день', 'meals a day'),
  kcal: s('კკალ', 'ккал', 'kcal'),
  days: s('დღე', 'дней', 'days'),
  trial: s('სატესტო', 'пробный', 'trial'),
  save: s('დანაზოგი', 'выгода', 'save'),
  popular: s('პოპულარული', 'Хит', 'Popular'),
  startDate: s('დაწყების თარიღი', 'Дата старта', 'Start date'),
  startHint: s(
    'მიტანა ხდება მხოლოდ საღამოს 20:00–23:00. უახლოესი მიტანა — ზეგ, შეკვეთის დღიდან 2 დღეში.',
    'Пока доставляем только вечером, с 20:00 до 23:00. Ближайшая доставка — послезавтра: готовим заранее, поэтому заказ сегодня стартует через 2 дня.',
    'For now we deliver in the evening only, 20:00–23:00. The earliest delivery is the day after tomorrow — we cook ahead, so an order today starts in 2 days.'
  ),
  slot: s('მიტანის დრო', 'Время доставки', 'Delivery time'),
  stopHint: s(
    'მონიშნე რისი ჭამა არ შეგიძლია — კერძებს ავტომატურად გავფილტრავთ.',
    'Отметьте, что вам нельзя — мы подсветим блюда и предложим замену.',
    'Tick what you cannot eat — we flag dishes and suggest swaps.'
  ),
  customStop: s('სხვა (მაგ. სოკო)', 'Другое (напр. грибы)', 'Other (e.g. mushrooms)'),
  addBtn: s('დამატება', 'Добавить', 'Add'),
  noneStop: s('შეზღუდვების გარეშე', 'Без ограничений', 'No restrictions'),
  menuReadyTitle: s('მენიუ უკვე მზადაა', 'Меню уже составлено', 'Your menu is ready'),
  menuReadyText: s(
    'ყოველდღე {n}, დაახლოებით {kcal} კკალ. სხვა არაფრის არჩევა არ გჭირდება. თუ რომელიმე კერძი არ მოგწონს, დააჭირე „შეცვლა“.',
    'Каждый день {n}, около {kcal} ккал. Больше ничего выбирать не нужно. Если какое-то блюдо не нравится, нажмите «Заменить».',
    'Every day {n}, about {kcal} kcal. There is nothing else to choose. If you do not like a dish, tap “Swap”.'
  ),
  menuKeep: s('მისამართის მითითება', 'Указать адрес', 'Enter the address'),
  toStart: s('მიწოდების თარიღის არჩევა', 'Выбрать дату доставки', 'Choose the delivery date'),
  toMenu: s('მენიუს ნახვა', 'Посмотреть меню', 'See the menu'),
  payNow: s('{n} GEL-ის გადახდა', 'Оплатить {n} GEL', 'Pay {n} GEL'),
  orderTransfer: s('შეკვეთა, გადახდა გადარიცხვით', 'Заказать, оплата переводом', 'Order, pay by transfer'),
  orderGym: s('შეკვეთა, გადახდა დარბაზში', 'Заказать, оплата в зале', 'Order, pay at the gym'),
  qToHeight: s('სიმაღლის მითითება', 'Указать рост', 'Enter height'),
  qToWeight: s('წონის მითითება', 'Указать вес', 'Enter weight'),
  qToActivity: s('აქტივობის არჩევა', 'Выбрать активность', 'Choose activity'),
  qPickLevel: s('აირჩიეთ კალორიულობა', 'Выберите калорийность', 'Choose a calorie level'),
  menuDetails: s('კალორია და ბჟუ დეტალურად', 'Подробно о калориях и БЖУ', 'Calories and macros in detail'),
  swapNear: s('ზემოთ არის კალორიით ყველაზე ახლო კერძები.', 'Сверху самые близкие по калориям блюда.', 'The closest dishes by calories are on top.'),
  swapSame: s('იგივე კალორია', 'столько же калорий', 'same calories'),
  swap: s('შეცვლა', 'Заменить', 'Swap'),
  swapped: s('შეცვლილია', 'заменено', 'swapped'),
  legalDocs: s('დოკუმენტები', 'Документы', 'Documents'),
  legalTerms: s('მოხმარების პირობები', 'Условия пользования', 'Terms of use'),
  legalRefund: s('გაუქმება და თანხის დაბრუნება', 'Отмена и возврат денег', 'Cancellation and refunds'),
  legalPrivacy: s('კონფიდენციალურობის პოლიტიკა', 'Политика конфиденциальности', 'Privacy policy'),
  legalDate: s('ვერსიის თარიღი', 'Дата версии', 'Version date'),
  companyDetails: s('კომპანიის რეკვიზიტები', 'Реквизиты компании', 'Company details'),
  company: s('კომპანია', 'Компания', 'Company'),
  companyId: s('საიდენტიფიკაციო კოდი', 'ИНН', 'Identification number'),
  email: s('ელფოსტა', 'Почта', 'Email'),
  phoneOrders: s('ტელეფონი შეკვეთებისთვის', 'Телефон для заказов', 'Phone for orders'),
  phoneCompany: s('კომპანიის ტელეფონი', 'Телефон компании', 'Company phone'),
  website: s('საიტი', 'Сайт', 'Website'),
  // [terms], [refund] and [privacy] become links to the documents
  agree: s(
    'ვეთანხმები [terms] და [refund], ასევე ჩემი მონაცემების დამუშავებას [privacy] მიხედვით.',
    'Принимаю [terms] и [refund], даю согласие на обработку моих данных по [privacy].',
    'I accept the [terms] and the [refund], and agree to my data being processed under the [privacy].'
  ),
  agreeTerms: s('მოხმარების პირობებს', 'условия пользования', 'terms of use'),
  agreeRefund: s('თანხის დაბრუნების წესებს', 'правила возврата денег', 'refund rules'),
  agreePrivacy: s('კონფიდენციალურობის პოლიტიკის', 'политике конфиденциальности', 'privacy policy'),
  agreeNeeded: s('შეკვეთისთვის მონიშნეთ, რომ ეთანხმებით პირობებს.', 'Чтобы заказать, отметьте, что принимаете условия.', 'To order, tick the box to accept the terms.'),
  cancelPrice: s(
    'თუ რაციონს ვადამდე გააუქმებთ, მიღებული დღეები ფასდაკლების გარეშე ჩაითვლება: დღე {n} GEL.',
    'Если отмените рацион раньше срока, полученные дни посчитаем без скидки: {n} GEL за день.',
    'If you cancel early, the days you received are charged without the discount: {n} GEL a day.'
  ),
  photoCredits: s('ფოტოების წყაროები', 'Источники фото', 'Photo credits'),
  orderLead: s(
    'ოთხი ნაბიჯი: კალორიულობა, დაწყების თარიღი, მენიუ და მისამართი. გადახდა ბოლოს, როცა ყველაფერს გადაამოწმებთ.',
    'Четыре шага: калорийность, дата начала, меню и адрес. Оплата в самом конце, когда всё проверите.',
    'Four steps: calories, start date, menu and address. You pay at the very end, after checking everything.'
  ),
  testCardTitle: s('სატესტო გადახდა.', 'Тестовая оплата.', 'Test payment.'),
  testCardText: s(
    'ბარათიდან ჩამოიჭრება 1 GEL. შეკვეთა სამზარეულოში და Telegram-ში არ წავა.',
    'С карты спишется 1 GEL. Заказ не уйдёт на кухню и в Telegram.',
    '1 GEL will be charged to the card. The order goes neither to the kitchen nor to Telegram.'
  ),
  testCardOff: s('გამორთვა', 'Выключить', 'Turn off'),
  hideDish: s('ეს კერძი აღარ შემომთავაზოთ', 'Больше не предлагать это блюдо', 'Don’t offer this dish again'),
  hideDishSub: s(
    'ამოვიღებთ რაციონის ყველა დღიდან და ახლო კალორიის კერძით შევცვლით.',
    'Уберём его из всех дней рациона и поставим блюдо, близкое по калориям.',
    'We’ll take it out of every day of the ration and put in a dish close in calories.'
  ),
  hiddenTitle: s('არ ვთავაზობთ', 'Не предлагаем', 'Not offered'),
  hiddenSwapped: s('დამალული კერძი შეიცვალა', 'скрытое блюдо заменено', 'hidden dish replaced'),
  unhide: s('ისევ შეთავაზება', 'Снова предлагать', 'Offer again'),
  swapTitle: s('აირჩიე ჩანაცვლება', 'Выберите замену', 'Choose a replacement'),
  revert: s('დაბრუნება', 'Вернуть исходное', 'Revert'),
  conflict: s('შეიცავს', 'Содержит', 'Contains'),
  safeOnly: s('მხოლოდ უსაფრთხო', 'Только безопасные', 'Safe only'),
  rationOnly: s('მხოლოდ რაციონში', 'Только в рационах', 'Rations only'),
  protein: s('ცილა', 'Б', 'P'),
  fat: s('ცხიმი', 'Ж', 'F'),
  carbs: s('ნახშ.', 'У', 'C'),
  ingredients: s('შემადგენლობა', 'Состав', 'Ingredients'),
  mealName: {
    breakfast: s('საუზმე', 'Завтрак', 'Breakfast'),
    snack: s('სამხარი', 'Перекус', 'Snack'),
    lunch: s('სადილი', 'Обед', 'Lunch'),
    dinner: s('ვახშამი', 'Ужин', 'Dinner'),
    dessert: s('დესერტი', 'Десерт', 'Dessert'),
    smoothie: s('სმუზი', 'Смузи', 'Smoothie'),
  } as Record<string, Str>,
  name: s('სახელი', 'Имя', 'Name'),
  phone: s('ტელეფონი', 'Телефон', 'Phone'),
  zone: s('მიტანის ზონა', 'Зона доставки', 'Delivery zone'),
  address: s('მისამართი', 'Адрес', 'Address'),
  addressPh: s('ქუჩა, სახლი, ბინა / სასტუმრო', 'Улица, дом, кв. / отель и номер', 'Street, apt / hotel & room'),
  comment: s('კომენტარი კურიერისთვის', 'Комментарий курьеру', 'Note for the courier'),
  payment: s('გადახდა', 'Оплата', 'Payment'),
  payCash: s('ნაღდი კურიერთან', 'Наличными курьеру', 'Cash to courier'),
  payCard: s('ბარათი კურიერთან', 'Картой курьеру', 'Card to courier'),
  payTransfer: s('გადარიცხვა ანგარიშზე', 'Перевод на счёт', 'Bank transfer'),
  payTransferSub: s('რეკვიზიტებს მიიღებთ შეკვეთის შემდეგ', 'Реквизиты — сразу после заказа', 'Bank details right after you order'),
  payGym: s('ნაღდი ფული სპორტდარბაზში', 'Наличными в фитнес-зале', 'Cash at a fitness gym'),
  payGymSub: s('მიიღებთ კოდს — დარბაზში შეიტანეთ თანხა ამ კოდით', 'Получите код — внесите сумму в зале по этому коду', 'You get a code — pay the amount at the gym with it'),
  gymChoose: s('აირჩიე დარბაზი', 'Выберите зал', 'Choose a gym'),
  payCode: s('გადახდის კოდი', 'Код оплаты', 'Payment code'),
  codeHelp: s(
    'დარბაზში უთხარით ეს კოდი ადმინისტრატორს და შეიტანეთ {amount} GEL.',
    'Назовите этот код администратору зала и внесите {amount} GEL.',
    'Tell this code to the gym front desk and pay {amount} GEL.'
  ),
  transferHelp: s(
    'გადარიცხვისას მიუთითეთ შეკვეთის ნომერი:',
    'В назначении перевода укажите номер заказа:',
    'Put the order number in the transfer reference:'
  ),
  transferLater: s('რეკვიზიტებს გამოგიგზავნით ტელეფონზე.', 'Реквизиты пришлём на ваш телефон.', 'We will send the bank details to your phone.'),
  bank: s('ბანკი', 'Банк', 'Bank'),
  recipient: s('მიმღები', 'Получатель', 'Recipient'),
  payOnline: s('ონლაინ ბარათით', 'Онлайн картой', 'Pay online by card'),
  payOnlineSub: s('უსაფრთხო გადახდა ბანკის გვერდზე — Visa / Mastercard', 'Безопасная оплата на странице банка — Visa / Mastercard', 'Secure payment on the bank page — Visa / Mastercard'),
  doneLink: s('მენეჯერი გამოგიგზავნით გადახდის ბმულს ტელეფონზე.', 'Менеджер пришлёт ссылку на оплату на ваш телефон.', 'A manager will send the payment link to your phone.'),
  account: s('პირადი კაბინეტი', 'Личный кабинет', 'My account'),
  free: s('უფასო', 'Бесплатно', 'Free'),

  summary: s('შენი შეკვეთა', 'Ваш заказ', 'Your order'),
  sProgram: s('პროგრამა', 'Программа', 'Program'),
  sPrice: s('რაციონი', 'Рацион', 'Ration'),
  sPeriod: s('პერიოდი', 'Период', 'Period'),
  sDelivery: s('მიტანა', 'Доставка', 'Delivery'),
  sStop: s('გამორიცხულია', 'Исключено', 'Excluded'),
  sSwaps: s('ჩანაცვლება', 'Замен', 'Swaps'),
  total: s('სულ', 'Итого', 'Total'),
  submit: s('შეკვეთის გაფორმება', 'Оформить заказ', 'Place order'),
  sending: s('იგზავნება…', 'Отправляем…', 'Sending…'),
  fillRequired: s('შეავსე სახელი, ტელეფონი და მისამართი', 'Заполните имя, телефон и адрес', 'Fill in name, phone and address'),
  badPhone: s('შეამოწმე ტელეფონის ნომერი', 'Проверьте номер телефона', 'Check the phone number'),
  secure: s('გადახდა მიტანისას ან ბმულით — წინასწარ არაფერი', 'Оплата при получении или по ссылке', 'Pay on delivery or via link'),
  stepOf: s('ნაბიჯი', 'Шаг', 'Step'),
  toOrder: s('გადასვლა შეკვეთაზე', 'К оформлению', 'Go to checkout'),

  filmsKicker: s('ფირმენი კერძები', 'ФИРМЕННЫЕ БЛЮДА', 'SIGNATURE DISHES'),
  filmsTitle: s('ნახე, როგორ ვამზადებთ', 'Смотрите, как мы готовим', 'See how we cook'),
  filmsSub: s('აირჩიე კერძი — ვიდეო გაჩვენებს, როგორ მზადდება ჩვენს სამზარეულოში.', 'Выберите блюдо — видео покажет, как оно готовится на нашей кухне.', 'Pick a dish — the video shows how it is made in our kitchen.'),
  watch: s('ვიდეო', 'Видео', 'Video'),
  toRation: s('რაციონში', 'Хочу в рацион', 'Add to my ration'),
  loadingMenu: s('მენიუ იტვირთება…', 'Загружаем меню…', 'Loading the menu…'),
  menuError: s('მენიუ ვერ ჩაიტვირთა. სცადე გვერდის განახლება.', 'Не удалось загрузить меню. Обновите страницу.', 'Could not load the menu. Please refresh.'),
  menuEmpty: s('ამ დღისთვის მენიუ ჯერ არ არის შევსებული.', 'На этот день меню ещё не заполнено.', 'The menu for this day is not filled in yet.'),
  stepRation: s('რაციონი', 'Рацион', 'Ration'),
  prev: s('უკან', 'Назад', 'Back'),
  dayTotal: s('დღის ჯამი', 'Итого за день', 'Day total'),
  calcTitle: s('გამოთვალეთ თქვენი რაციონი', 'Рассчитайте свой рацион', 'Work out your ration'),
  calcSex: s('სქესი', 'Пол', 'Sex'),
  male: s('კაცი', 'Мужчина', 'Man'),
  female: s('ქალი', 'Женщина', 'Woman'),
  calcAge: s('ასაკი', 'Возраст', 'Age'),
  calcHeight: s('სიმაღლე, სმ', 'Рост, см', 'Height, cm'),
  calcWeight: s('წონა, კგ', 'Вес, кг', 'Weight, kg'),
  calcActivity: s('აქტივობა', 'Активность', 'Activity'),
  actSedentary: s('ჯდომითი, ვარჯიშის გარეშე', 'Сидячая, без тренировок', 'Desk job, no workouts'),
  actLight: s('მსუბუქი, 1–3 ვარჯიში კვირაში', 'Лёгкая, 1–3 тренировки в неделю', 'Light, 1–3 workouts a week'),
  actModerate: s('საშუალო, 3–5 ვარჯიში', 'Средняя, 3–5 тренировок', 'Moderate, 3–5 workouts'),
  actHigh: s('მაღალი, 6–7 ვარჯიში ან ფიზიკური შრომა', 'Высокая, 6–7 тренировок или физический труд', 'High, 6–7 workouts or a physical job'),
  calcGoal: s('მიზანი', 'Цель', 'Goal'),
  goalLose: s('წონის კლება', 'Похудение', 'Lose weight'),
  goalMaintain: s('ფორმის შენარჩუნება', 'Поддержание веса', 'Maintain weight'),
  goalGain: s('მასის მატება', 'Набор массы', 'Gain muscle'),
  calcResult: s(
    'თქვენი დღიური ნორმა {need} კკალ. მიზნისთვის საჭიროა დაახლოებით {target} კკალ.',
    'Ваша норма — {need} ккал в день. Для вашей цели нужно около {target} ккал.',
    'Your daily need is {need} kcal. For your goal, about {target} kcal.'
  ),
  calcClosest: s('უახლოესი ხელმისაწვდომი რაციონი: {cal} კკალ.', 'Ближайший доступный рацион — {cal} ккал.', 'The closest available ration is {cal} kcal.'),
  calcGap: s(
    'ზუსტად თქვენი მიზნისთვის რაციონი ჯერ არ გვაქვს — მენიუს შევსებისას დაემატება.',
    'Точно под вашу цель рациона пока нет — появится, когда мы пополним меню.',
    'We do not have a ration right at your target yet — it will appear as the menu grows.'
  ),
  calcSafe: s(
    'ეს უსაფრთხო მინიმუმზე დაბალია, ამიტომ მიზანი ავწიეთ. დიეტა ექიმთან შეათანხმეთ.',
    'Это ниже безопасного минимума, поэтому цель мы подняли. Диету лучше согласовать с врачом.',
    'That is below a safe minimum, so we raised the target. Please check a diet with a doctor.'
  ),
  calcNote: s(
    'ფორმულა Mifflin–St Jeor. ეს ორიენტირია და არა სამედიცინო რეკომენდაცია.',
    'Формула Миффлина — Сан Жеора. Это ориентир, а не медицинская рекомендация.',
    'Mifflin–St Jeor formula. A guide, not medical advice.'
  ),
  recommended: s('რეკომენდებული', 'Рекомендуем', 'Recommended'),
  pickCal: s('კალორიულობა', 'Калорийность', 'Calories'),
  vsNeed: s('ნორმასთან შედარებით', 'к вашей норме', 'vs your need'),
  quizTitle: s('არ იცით, რომელი რაციონი გჭირდებათ?', 'Не знаете, какой рацион вам нужен?', 'Not sure which ration you need?'),
  quizSub: s('6 მარტივი კითხვა — და ჩვენ გამოვთვლით კალორიულობას', '6 простых вопросов — и мы рассчитаем калорийность', 'Six quick questions and we work out the calories'),
  quizBtn: s('რაციონის შერჩევა', 'Подобрать рацион', 'Find my ration'),
  quizReset: s('გასუფთავება', 'Сбросить', 'Reset'),
  quizEdit: s('შეცვლა', 'Изменить', 'Edit'),
  quizApply: s('არჩევა: {cal} კკალ', 'Выбрать {cal} ккал', 'Choose {cal} kcal'),
  qSex: s('ვისთვის ვარჩევთ?', 'Для кого подбираем?', 'Who is it for?'),
  qAge: s('რამდენი წლის ხართ?', 'Сколько вам лет?', 'How old are you?'),
  qHeight: s('რა სიმაღლე გაქვთ?', 'Какой у вас рост?', 'How tall are you?'),
  qWeight: s('რამდენს იწონით?', 'Сколько вы весите?', 'How much do you weigh?'),
  qActivity: s('რამდენად აქტიური ხართ?', 'Насколько вы активны?', 'How active are you?'),
  qGoal: s('რა არის თქვენი მიზანი?', 'Какая у вас цель?', 'What is your goal?'),
  qResult: s('თქვენი რაციონი', 'Ваш рацион', 'Your ration'),
  yrs: s('წლის', 'лет', 'years'),
  cm: s('სმ', 'см', 'cm'),
  kg: s('კგ', 'кг', 'kg'),
  savedNote: s('პარამეტრები შეინახება ამ მოწყობილობაზე.', 'Параметры сохранятся на этом устройстве.', 'Your details are saved on this device.'),
  contains: s('შეიცავს', 'Содержит', 'Contains'),
  rBody: s('თქვენი სხეული', 'Ваше тело', 'Your body'),
  rBmi: s('სმი', 'ИМТ', 'BMI'),
  bmiUnder: s('წონის დეფიციტი', 'Недостаток веса', 'Underweight'),
  bmiNormal: s('ნორმა', 'Норма', 'Healthy'),
  bmiOver: s('ჭარბი წონა', 'Избыточный вес', 'Overweight'),
  bmiObese: s('სიმსუქნე', 'Ожирение', 'Obesity'),
  rHealthy: s('ჯანსაღი წონა თქვენი სიმაღლისთვის: {a}–{b} კგ', 'Здоровый вес для вашего роста: {a}–{b} кг', 'Healthy weight for your height: {a}–{b} kg'),
  rCalories: s('კალორიები დღეში', 'Калории в день', 'Calories a day'),
  rMaintain: s('შენარჩუნება', 'Поддержание', 'To maintain'),
  rTarget: s('თქვენი მიზანი', 'Ваша цель', 'Your goal'),
  rRation: s('არჩეული რაციონი', 'Выбранный рацион', 'Chosen ration'),
  rMacros: s('ცილა · ცხიმი · ნახშირწყლები დღეში', 'БЖУ в день', 'Macros a day'),
  rWater: s('წყალი', 'Вода', 'Water'),
  rWaterText: s('დაახლოებით {l} ლიტრი დღეში', 'Около {l} л в день', 'About {l} L a day'),
  rPace: s('ტემპი', 'Темп', 'Pace'),
  rPaceText: s('დაახლოებით {kg} კგ კვირაში', 'Около {kg} кг в неделю', 'About {kg} kg a week'),
  rPaceKeep: s('წონა სტაბილური დარჩება', 'Вес останется стабильным', 'Your weight stays steady'),
  rChoose: s('აირჩიეთ რაციონი', 'Выберите рацион', 'Choose a ration'),
  tooLow: s('თქვენთვის ძალიან ცოტაა', 'Слишком мало для вас', 'Too low for you'),
  calcShort: s(
    'ეს {diff} კკალ-ით ნაკლებია თქვენს მიზანზე — დანარჩენი შეგიძლიათ საკუთარი ულუფით შეავსოთ.',
    'Это на {diff} ккал меньше вашей цели — недостающее можно добрать своим перекусом.',
    'That is {diff} kcal under your target — top it up with a snack of your own.'
  ),
  mapExpand: s('გაშლა', 'На весь экран', 'Full screen'),
  mapDone: s('მზადაა', 'Готово', 'Done'),
  deliveryPoint: s('მიტანის წერტილი', 'Точка доставки', 'Delivery point'),
  pickOnMap: s('მონიშნეთ მისამართი რუკაზე', 'Отметьте адрес на карте', 'Pin your address on the map'),
  mapHint: s('დააჭირეთ რუკას ან გადაიტანეთ მარკერი', 'Нажмите на карту или перетащите метку', 'Tap the map or drag the pin'),
  mapLocate: s('ჩემი მდებარეობა', 'Где я', 'Where am I'),
  mapResolving: s('ვადგენთ მისამართს…', 'Определяем адрес…', 'Finding the address…'),
  mapPinned: s('წერტილი მონიშნულია', 'Точка отмечена', 'Point pinned'),
  mapGpsFail: s('მდებარეობა ვერ დადგინდა. ნება დართეთ ბრაუზერში ან მონიშნეთ რუკაზე.', 'Не удалось определить местоположение. Разрешите доступ в браузере или отметьте точку на карте.', 'Could not get your location. Allow it in the browser or pin the point on the map.'),
  outOfZone: s('ამ წერტილში მიტანა ჯერ არ ხერხდება — დაგვირეკეთ.', 'В эту точку мы пока не доставляем — позвоните нам.', 'We do not deliver to this point yet — please call us.'),
  soon: s('მალე', 'Скоро', 'Soon'),
  inWork: s('მენიუ მუშავდება', 'Меню в проработке', 'Menu in the works'),
  inWorkShort: s('მუშავდება', 'В проработке', 'In the works'),
  payCourierCash: s('ნაღდი ფული კურიერთან', 'Наличными курьеру', 'Cash to the courier'),
  payCourierCard: s('ბარათი კურიერთან', 'Картой курьеру', 'Card to the courier'),
  dayMenuNote: s(
    'რაციონი {kcal} კკალ · დღის მენიუ {sum} კკალ ({diff}). მონაცემები — რეალური პორციები.',
    'Рацион {kcal} ккал · меню дня {sum} ккал ({diff}). Данные — реальные порции.',
    'Ration {kcal} kcal · menu of the day {sum} kcal ({diff}). Real portions.'
  ),
  dayMenuOff: s(
    'ამ დღის კერძები ჯერ ზუსტად არ ემთხვევა რაციონის კალორიებს — მენიუს შევსებისას დაიხვეწება.',
    'Блюда этого дня пока не дают точно калорийность рациона — расчёт уточнится по мере пополнения меню.',
    'The dishes of this day do not hit the ration calories exactly yet — it gets tighter as the menu grows.'
  ),
  macroGoalLine: s(
    'თქვენი მიზანი: ც {p} · ც {f} · ნ {c} გ',
    'Ваша цель: Б {p} · Ж {f} · У {c} г',
    'Your target: P {p} · F {f} · C {c} g'
  ),
  proteinLow: s(
    'კვირის საშუალო ცილა მიზანზე {g} გ-ით ნაკლებია. ჩანაცვლებისას აირჩიე მეტი ცილის კერძი.',
    'Белка в среднем за неделю на {g} г меньше вашей цели. При замене выбирайте блюдо с большим количеством белка.',
    'Weekly average protein is {g} g under your target. When swapping, pick a dish with more protein.'
  ),
  surplus: s(
    'კალორიების ჭარბი: ჩანაცვლების შემდეგ დღე {kcal} კკალ-ით აღემატება თქვენს რაციონს ({ration} კკალ).',
    'Излишек калорий: после замен день на {kcal} ккал больше вашего рациона ({ration} ккал).',
    'Calorie surplus: after the swaps the day is {kcal} kcal over your ration ({ration} kcal).'
  ),
  surplusFix: s(
    'დასაბალანსებლად ამოიღე «{dish}» (−{kcal} კკალ).',
    'Чтобы сбалансировать, уберите «{dish}» (−{kcal} ккал).',
    'To balance it, drop “{dish}” (−{kcal} kcal).'
  ),
  surplusNoFix: s(
    'აირჩიე უფრო მსუბუქი კერძი ან პატარა რაციონი.',
    'Выберите блюдо полегче или рацион поменьше.',
    'Pick a lighter dish or a smaller ration.'
  ),
  weekAvg: s(
    'საშუალო კვირაში: {kcal} კკალ · ც {p} · ც {f} · ნ {c}',
    'В среднем за неделю: {kcal} ккал · Б {p} · Ж {f} · У {c}',
    'Weekly average: {kcal} kcal · P {p} · F {f} · C {c}'
  ),
  weekVsNeed: s(
    'თქვენს ნორმასთან ({need} კკალ): {delta} კკალ ({pct}%)',
    'К вашей норме ({need} ккал): {delta} ккал ({pct}%)',
    'Versus your need ({need} kcal): {delta} kcal ({pct}%)'
  ),
  deficitHigh: s(
    'რეალური დეფიციტი ძალიან დიდია. აირჩიე უფრო დიდი რაციონი ან უფრო კალორიული კერძები.',
    'Реальный дефицит слишком большой. Выберите рацион крупнее или замените блюда на более калорийные.',
    'The real deficit is too large. Pick a bigger ration or swap in more caloric dishes.'
  ),
  surplusWeek: s(
    'კვირის საშუალო ნორმას აჭარბებს. აირჩიე უფრო პატარა რაციონი.',
    'В среднем за неделю выходит заметно больше вашей нормы. Выберите рацион поменьше.',
    'The weekly average is well above your need. Pick a smaller ration.'
  ),
  weekOk: s('კვირის საშუალო ნორმა დაცულია', 'Средняя недельная норма соблюдена', 'Weekly average is on target'),
  goalWord: s('მიზანი', 'цель', 'goal'),
  removeDish: s('ამოღება', 'Убрать', 'Remove'),
  restoreDish: s('დაბრუნება', 'Вернуть', 'Restore'),
  removedLabel: s('ამოღებულია', 'убрано', 'removed'),
  grams: s('გ', 'г', 'g'),
  portionNote: s(
    'პორციები მორგებულია თქვენს {kcal} კკალ-ზე (×{k}). სტანდარტული პორციებით: {base} კკალ.',
    'Порции подогнаны под ваши {kcal} ккал (×{k}). В стандартных порциях: {base} ккал.',
    'Portions are scaled to your {kcal} kcal (×{k}). Standard portions: {base} kcal.'
  ),
  perMeals: s('კვება', 'приёма', 'meals'),
  noRations: s(
    'ამ დროისთვის რაციონები მიუწვდომელია — მენიუ ივსება. დაგვირეკეთ და დაგეხმარებით.',
    'Рационы временно недоступны — меню пополняется. Позвоните нам, мы поможем.',
    'Rations are temporarily unavailable — the menu is being filled. Call us and we will help.'
  ),
  callUs: s('დაგვირეკეთ', 'Позвонить', 'Call us'),
  contactsTitle: s('კითხვები? ჩვენ ხაზზე ვართ', 'Есть вопросы? Мы на связи', 'Questions? We are here'),
  howTitle: s('როგორ მუშაობს', 'Как это работает', 'How it works'),
  how1: s('აირჩიე რაციონი', 'Выбираете рацион', 'Pick a ration'),
  how1d: s('პროგრამა, კალორიები, დღეები და ალერგიები.', 'Программа, калорийность, срок и аллергии.', 'Program, calories, duration and allergies.'),
  how2: s('ვამზადებთ ყოველდღე', 'Готовим каждый день', 'We cook daily'),
  how2d: s('ახალი კერძები, ზუსტი ბჟუ, გამეორების გარეშე.', 'Свежие блюда, точный КБЖУ, без повторов.', 'Fresh dishes, exact macros, no repeats.'),
  how3: s('მოგვაქვს კარამდე', 'Привозим к двери', 'Delivered to your door'),
  how3d: s('ბათუმის მასშტაბით, დილის ან საღამოს სლოტში.', 'По всему Батуми, в утренний или вечерний слот.', 'Across Batumi, in a morning or evening slot.'),

  doneTitle: s('შეკვეთა მიღებულია!', 'Заказ принят!', 'Order received!'),
  doneSub: s('მენეჯერი დაგირეკავთ დასადასტურებლად.', 'Менеджер свяжется с вами для подтверждения.', 'A manager will contact you to confirm.'),
  orderNo: s('შეკვეთის ნომერი', 'Номер заказа', 'Order number'),
  newOrder: s('ახალი შეკვეთა', 'Новый заказ', 'New order'),
  stopCount: s('გამორიცხულია', 'исключено', 'excluded'),
};

export const tr = (str: Str, l: Locale) => str[l];

/** "приёма" / "приёмов" / "კვება" / "meals" for n meals. */
/** "5 dishes": how many containers a day */
export const dishesWord = (n: number, l: Locale) => `${n} ${l === 'ru' ? (n < 5 ? 'блюда' : 'блюд') : l === 'ka' ? 'კერძი' : 'dishes'}`;
export const daysWord = (n: number, l: Locale) => (l === 'ru' ? (n % 10 >= 2 && n % 10 <= 4 && (n < 10 || n > 20) ? 'дня' : 'дней') : T.days[l]);
export const mealsWord = (n: number, l: Locale) => (l === 'ru' ? (n < 5 ? 'приёма' : 'приёмов') : l === 'ka' ? 'კვება' : 'meals');

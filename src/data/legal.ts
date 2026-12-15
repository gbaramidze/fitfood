import { Locale } from '@/types';
import { COMPANY, CONTACT, SLOTS, fullDayPrice, rationPrice } from '@/components/order/orderData';
import { mealsFor } from '@/lib/rationOptions';

/**
 * Texts of /terms, /refund and /privacy in three languages.
 * A string is a paragraph, an array is a list. The Georgian version is the one that counts legally.
 * When a text changes, change LEGAL_DATE too.
 */
export type LegalId = 'terms' | 'refund' | 'privacy';
export type Block = string | string[];
export interface LegalDoc {
  title: string;
  lead: string;
  sections: { h: string; body: Block[] }[];
}

export const LEGAL_DATE: Record<Locale, string> = { ka: '2026 წლის 15 დეკემბერი', ru: '15 декабря 2026', en: '15 December 2026' };

// The worked example on /refund is calculated from the real prices, so it never goes out of date.
const EX = (() => {
  const cal = 2500;
  const days = 30;
  const got = 4; // 2 days delivered + 2 days inside the notice period
  const paid = rationPrice(mealsFor(undefined, cal), cal, days);
  const full = fullDayPrice(cal);
  return { cal, days, paid, full, perDay: Math.round(paid / days), charged: full * got, back: paid - full * got };
})();

const hours = `${SLOTS[0].time.slice(0, 5)}–${SLOTS[SLOTS.length - 1].time.slice(-5)}`;
const C = COMPANY;

const terms: Record<Locale, LegalDoc> = {
  ka: {
    title: 'მოხმარების პირობები',
    lead: 'FitFood-ის რაციონების შეკვეთის წესები. შეკვეთის გაფორმებისას თქვენ ეთანხმებით ამ პირობებს.',
    sections: [
      { h: 'ვინ ვართ', body: [
        `საიტსა და FitFood-ის რაციონებს უზრუნველყოფს ${C.name.ka}, საიდენტიფიკაციო კოდი ${C.id}, მისამართი: ${C.address.ka}.`,
        'ხელშეკრულება თქვენსა და კომპანიას შორის დადებულია, როცა საიტზე შეკვეთას გააფორმებთ და მის ნომერს მიიღებთ.',
      ] },
      { h: 'შეკვეთა', body: [[
        'რაციონი არის მზა კერძები 2, 7, 14 ან 30 დღეზე. კალორიულობას, ვადას და დაწყების თარიღს თქვენ ირჩევთ.',
        'კერძების შემადგენლობა, კალორია და ბჟუ შეკვეთამდე ჩანს. კერძების შეცვლა შეკვეთის გაფორმებამდე შეგიძლიათ.',
        'თუ რომელიმე პროდუქტი არ გვექნება, გაგაფრთხილებთ და კერძს კალორიით ახლო კერძით შევცვლით.',
        'შეკვეთას აფორმებს სრულწლოვანი პირი.',
      ]] },
      { h: 'ფასი და გადახდა', body: [[
        'ფასები მითითებულია ლარში. საბოლოო თანხა მიტანის ჩათვლით გადახდამდე ჩანს.',
        'გადახდა შეგიძლიათ ბარათით ონლაინ, საბანკო გადარიცხვით ან ნაღდი ფულით პარტნიორ დარბაზში.',
        'ბარათით გადახდა ხდება Flitt-ის დაცულ გვერდზე. ბარათის ნომერს ჩვენ ვერ ვხედავთ.',
        'რაც უფრო გრძელია ვადა, მით იაფია დღე. ეს ფასდაკლება მოქმედებს, თუ რაციონს ბოლომდე მიიღებთ.',
      ]] },
      { h: 'მიტანა', body: [[
        `კერძებს მოგიტანთ ბათუმსა და მის შემოგარენში, საღამოს ${hours}, თქვენ მიერ არჩეულ საათში.`,
        'უახლოესი მიტანა შეკვეთიდან მეორე დღის შემდეგ, ანუ ზეგ არის.',
        'ფასიან ზონაში მიტანის საფასური ყოველ დღეზე ირიცხება და შეკვეთამდე ჩანს.',
        'თუ კურიერი არჩეულ საათში მოვიდა, კარი არავინ გააღო და ტელეფონზე არ პასუხობთ, ეს დღე მიტანილად ითვლება.',
        'მისამართის ან საათის შეცვლის შესახებ წინასწარ შეგვატყობინეთ.',
      ]] },
      { h: 'გაუქმება და თანხის დაბრუნება', body: [
        'რაციონის გაუქმება ნებისმიერ დროს შეგიძლიათ, თუ მინიმუმ 2 სამუშაო დღით ადრე გაგვაფრთხილებთ. თანხის გამოთვლის წესი აღწერილია გვერდზე „გაუქმება და თანხის დაბრუნება“ და ამ პირობების ნაწილია.',
      ] },
      { h: 'ალერგია და ჯანმრთელობა', body: [[
        'სამზარეულოში ვიყენებთ რძეს, კვერცხს, თევზს, ზღვის პროდუქტებს, თხილეულს, სოიას და გლუტენის შემცველ პროდუქტებს. კერძში შეიძლება იყოს მათი კვალი.',
        'გადაამოწმეთ კერძების შემადგენლობა და ალერგიის შესახებ შეკვეთის კომენტარში მოგვწერეთ. მძიმე ალერგიის შემთხვევაში შეკვეთამდე დაგვირეკეთ.',
        'კალორიების კალკულატორი საორიენტაციო გამოთვლაა და არა სამედიცინო რჩევა. ორსულობის, ძუძუთი კვების ან ქრონიკული დაავადების დროს ექიმს მიმართეთ.',
      ]] },
      { h: 'შენახვა', body: [
        'მიღებისთანავე კერძები მაცივარში შეინახეთ და ვარგისიანობის ვადაში მიირთვით.',
      ] },
      { h: 'პასუხისმგებლობა', body: [
        'ჩვენ ვაგებთ პასუხს კერძების ხარისხსა და მიტანაზე. არ ვაგებთ პასუხს შედეგებზე, თუ ალერგიის შესახებ არ შეგვატყობინეთ ან კერძები მაცივრის გარეშე ინახებოდა.',
        'თუ მიტანას სტიქია, გზის გადაკეტვა ან სხვა ჩვენგან დამოუკიდებელი მიზეზი შეუშლის ხელს, შეგატყობინებთ და თქვენი არჩევანით გადავიტანთ დღეს ან დაგიბრუნებთ თანხას.',
      ] },
      { h: 'საჩივარი და კანონი', body: [
        `მოგვწერეთ ${C.email} ან დაგვირეკეთ ${CONTACT.phone}. თუ ვერ შევთანხმდით, შეგიძლიათ მიმართოთ საქართველოს კონკურენციისა და მომხმარებლის დაცვის სააგენტოს ან სასამართლოს.`,
        'მოქმედებს საქართველოს კანონმდებლობა. ეს პირობები არ ზღუდავს კანონით მინიჭებულ თქვენს უფლებებს.',
      ] },
      { h: 'ცვლილებები', body: [
        'თქვენს შეკვეთაზე მოქმედებს ის ვერსია, რომელიც შეკვეთის დღეს იყო გამოქვეყნებული. თუ თარგმანებს შორის განსხვავებაა, უპირატესობა ქართულ ტექსტს აქვს.',
      ] },
    ],
  },
  ru: {
    title: 'Условия пользования',
    lead: 'Правила заказа рационов FitFood. Оформляя заказ, вы соглашаетесь с ними.',
    sections: [
      { h: 'Кто мы', body: [
        `Сайтом и рационами FitFood занимается ${C.name.ru}, ИНН ${C.id}, адрес: ${C.address.ru}.`,
        'Договор между вами и компанией заключён, когда вы оформили заказ на сайте и получили его номер.',
      ] },
      { h: 'Заказ', body: [[
        'Рацион — это готовые блюда на 2, 7, 14 или 30 дней. Калорийность, срок и дату начала выбираете вы.',
        'Состав, калории и БЖУ блюд видны до заказа. Заменить блюда можно до оформления заказа.',
        'Если какого-то продукта не окажется, мы предупредим вас и заменим блюдо близким по калориям.',
        'Заказ оформляет совершеннолетний.',
      ]] },
      { h: 'Цена и оплата', body: [[
        'Цены указаны в лари. Итоговую сумму вместе с доставкой видно до оплаты.',
        'Оплатить можно картой онлайн, банковским переводом или наличными в зале-партнёре.',
        'Оплата картой проходит на защищённой странице Flitt. Номер карты мы не видим.',
        'Чем дольше срок, тем дешевле день. Эта скидка действует, если вы получаете рацион до конца.',
      ]] },
      { h: 'Доставка', body: [[
        `Привозим по Батуми и окрестностям вечером, ${hours}, в выбранный вами час.`,
        'Ближайшая доставка — послезавтра после заказа.',
        'В платной зоне доставка считается за каждый день, сумму видно до заказа.',
        'Если курьер приехал в выбранный час, дверь никто не открыл и телефон не отвечает, день считается доставленным.',
        'Если меняется адрес или час, сообщите нам заранее.',
      ]] },
      { h: 'Отмена и возврат денег', body: [
        'Отменить рацион можно в любой момент, предупредив нас минимум за 2 рабочих дня. Как считается сумма, описано на странице «Отмена и возврат денег». Она входит в эти условия.',
      ] },
      { h: 'Аллергии и здоровье', body: [[
        'На кухне есть молоко, яйца, рыба, морепродукты, орехи, соя и продукты с глютеном. Их следы могут попасть в любое блюдо.',
        'Проверьте состав блюд и напишите об аллергии в комментарии к заказу. При тяжёлой аллергии позвоните нам до заказа.',
        'Калькулятор калорий даёт примерный расчёт, это не медицинская рекомендация. При беременности, кормлении грудью или хронической болезни посоветуйтесь с врачом.',
      ]] },
      { h: 'Хранение', body: [
        'Сразу уберите блюда в холодильник и съешьте их в пределах срока годности.',
      ] },
      { h: 'Ответственность', body: [
        'Мы отвечаем за качество еды и доставку. Мы не отвечаем за последствия, если вы не сообщили об аллергии или хранили еду без холодильника.',
        'Если доставке помешает стихия, перекрытая дорога или другая причина, которая от нас не зависит, мы сообщим вам и по вашему выбору перенесём день или вернём за него деньги.',
      ] },
      { h: 'Жалобы и закон', body: [
        `Напишите на ${C.email} или позвоните: ${CONTACT.phone}. Если договориться не удалось, вы можете обратиться в Агентство по конкуренции и защите потребителей Грузии или в суд.`,
        'Действует законодательство Грузии. Эти условия не ограничивают права, которые даёт вам закон.',
      ] },
      { h: 'Изменения', body: [
        'К вашему заказу применяется версия, опубликованная в день заказа. Если переводы расходятся, верен грузинский текст.',
      ] },
    ],
  },
  en: {
    title: 'Terms of use',
    lead: 'The rules for ordering FitFood rations. By placing an order you agree to them.',
    sections: [
      { h: 'Who we are', body: [
        `The FitFood site and rations are run by ${C.name.en}, identification number ${C.id}, address: ${C.address.en}.`,
        'The contract between you and the company is made when you place an order on the site and receive its number.',
      ] },
      { h: 'Your order', body: [[
        'A ration is ready-made meals for 2, 7, 14 or 30 days. You choose the calories, the length and the start date.',
        'Ingredients, calories and macros are shown before you order. You can swap dishes until you place the order.',
        'If we run out of a product, we will tell you and replace the dish with one close in calories.',
        'Orders are placed by adults.',
      ]] },
      { h: 'Price and payment', body: [[
        'Prices are in Georgian lari. You see the full amount, delivery included, before you pay.',
        'You can pay by card online, by bank transfer, or in cash at a partner gym.',
        'Card payments are made on a secure Flitt page. We never see your card number.',
        'The longer the ration, the cheaper each day. This discount applies if you receive the ration to the end.',
      ]] },
      { h: 'Delivery', body: [[
        `We deliver in and around Batumi in the evening, ${hours}, in the hour you choose.`,
        'The earliest delivery is the day after tomorrow, counted from the order.',
        'In a paid zone the delivery fee is charged for each day and is shown before you order.',
        'If the courier arrives in the chosen hour, nobody opens the door and your phone does not answer, the day counts as delivered.',
        'If your address or hour changes, let us know in advance.',
      ]] },
      { h: 'Cancellation and refunds', body: [
        'You can cancel a ration at any time with at least 2 working days’ notice. The page “Cancellation and refunds” explains how the amount is calculated and is part of these terms.',
      ] },
      { h: 'Allergies and health', body: [[
        'Our kitchen uses milk, eggs, fish, seafood, nuts, soy and products with gluten. Any dish may contain traces of them.',
        'Check the ingredients and tell us about an allergy in the order comment. If your allergy is severe, call us before ordering.',
        'The calorie calculator gives an estimate, not medical advice. If you are pregnant, breastfeeding or have a chronic illness, ask your doctor.',
      ]] },
      { h: 'Storage', body: [
        'Put the meals in the fridge right away and eat them before their use-by date.',
      ] },
      { h: 'Responsibility', body: [
        'We are responsible for the quality of the food and for delivery. We are not responsible for the consequences if you did not tell us about an allergy or kept the food out of the fridge.',
        'If a natural event, a closed road or another cause outside our control stops a delivery, we will tell you and either move the day or refund it, as you choose.',
      ] },
      { h: 'Complaints and law', body: [
        `Write to ${C.email} or call ${CONTACT.phone}. If we cannot agree, you can apply to the Georgian Competition and Consumer Agency or to a court.`,
        'The law of Georgia applies. These terms do not limit the rights the law gives you.',
      ] },
      { h: 'Changes', body: [
        'Your order follows the version published on the day you placed it. If translations differ, the Georgian text prevails.',
      ] },
    ],
  },
};

const refund: Record<Locale, LegalDoc> = {
  ka: {
    title: 'გაუქმება და თანხის დაბრუნება',
    lead: 'რაციონის გაუქმება ნებისმიერ დროს შეგიძლიათ. გაგვაფრთხილეთ მინიმუმ 2 სამუშაო დღით ადრე: სამზარეულო წინასწარ ემზადება.',
    sections: [
      { h: 'როგორ გავაუქმო', body: [
        `მოგვწერეთ ${C.email} ან დაგვირეკეთ ${CONTACT.phone} და გვითხარით შეკვეთის ნომერი. ვადა აითვლება იმ დღიდან, როცა თქვენი შეტყობინება მივიღეთ.`,
        'სამუშაო დღეებია ორშაბათიდან პარასკევის ჩათვლით, უქმე დღეების გარდა.',
        ['შეგვატყობინეთ ორშაბათს: ვაუქმებთ მიტანებს ოთხშაბათიდან.', 'შეგვატყობინეთ პარასკევს: ვაუქმებთ მიტანებს სამშაბათიდან.'],
      ] },
      { h: 'თუ პირველი მიტანა ჯერ არ ყოფილა', body: [
        'თუ პირველ მიტანამდე მინიმუმ 2 სამუშაო დღით ადრე გაგვაფრთხილეთ, სრულ თანხას დაგიბრუნებთ.',
        'თუ უფრო გვიან, დღეები, რომელთა გაუქმებასაც ვეღარ ვასწრებთ, მიღებულად ითვლება.',
      ] },
      { h: 'თუ რაციონი უკვე დაიწყო', body: [
        'ფასდაკლება გრძელ ვადაზე მოქმედებს, თუ რაციონს ბოლომდე მიიღებთ. გაუქმებისას მიღებული დღეები ითვლება დღის ფასით ფასდაკლების გარეშე, ანუ 2-დღიანი რაციონის ფასით.',
        [
          'მიღებულია უკვე მიტანილი დღეები და დღეები, რომლებიც გაფრთხილების ვადაში მოხვდა.',
          'გიბრუნებთ სხვაობას გადახდილ თანხასა და მიღებული დღეების ღირებულებას შორის.',
          'ფასიან ზონაში მიუტანელი დღეების მიტანის საფასურიც გიბრუნდებათ.',
          'თუ მიღებული დღეების ღირებულება გადახდილ თანხას აღემატება, დამატებით არაფერს იხდით.',
        ],
        `მაგალითი: რაციონი ${EX.cal} კკალ ${EX.days} დღეზე ღირს ${EX.paid} ლარი, დღეში დაახლოებით ${EX.perDay}. ფასდაკლების გარეშე დღე ${EX.full} ლარია. 2 დღე მიიღეთ, კიდევ 2 დღე გაფრთხილების ვადაში მოხვდა: 4 × ${EX.full} = ${EX.charged} ლარი. გიბრუნდებათ ${EX.paid} − ${EX.charged} = ${EX.back} ლარი.`,
      ] },
      { h: 'თუ შეცდომა ჩვენია', body: [
        'თუ კერძი არ მოგიტანეთ, სხვა კერძი მოგიტანეთ ან კერძი გაფუჭებულია, თქვენი არჩევანით შეგიცვლით მას ან დაგიბრუნებთ მის ფულს.',
        'დაგვირეკეთ რაც შეიძლება მალე, სასურველია მიტანის დღესვე, და ფოტო გამოგვიგზავნეთ.',
        'თუ რაციონს ჩვენი მიზეზით აუქმებთ, ფასდაკლება გინარჩუნდებათ და 2 დღის ვადა არ მოქმედებს.',
      ] },
      { h: 'რა არ ბრუნდება', body: [
        'უკვე მომზადებული ან მიტანილი ხარისხიანი კერძების თანხა არ ბრუნდება, თუ უბრალოდ გადაიფიქრეთ. რაციონი თქვენი შეკვეთით მზადდება და მალე ფუჭდება, ამიტომ ასეთ კერძებზე კანონით დადგენილი 14-დღიანი უარის უფლება არ ვრცელდება („მომხმარებლის უფლებების დაცვის შესახებ“ კანონის მე-14 მუხლი).',
      ] },
      { h: 'როდის და როგორ ბრუნდება თანხა', body: [[
        'თანხას ვაბრუნებთ არაუგვიანეს 14 კალენდარული დღისა თქვენი შეტყობინების მიღებიდან, საკომისიოს გარეშე.',
        'ბარათით გადახდილი თანხა იმავე ბარათზე ბრუნდება. ბანკს ჩარიცხვისთვის შეიძლება კიდევ რამდენიმე დღე დასჭირდეს.',
        'გადარიცხვით გადახდილი თანხა თქვენს ანგარიშზე ბრუნდება.',
        'ნაღდით გადახდილი თანხა ნაღდად ან, თქვენი თანხმობით, ანგარიშზე ბრუნდება.',
      ]] },
      { h: 'თუ არ გვეთანხმებით', body: [
        'შეგიძლიათ მიმართოთ საქართველოს კონკურენციისა და მომხმარებლის დაცვის სააგენტოს ან სასამართლოს. ეს წესები არ ზღუდავს კანონით მინიჭებულ თქვენს უფლებებს.',
      ] },
    ],
  },
  ru: {
    title: 'Отмена и возврат денег',
    lead: 'Отменить рацион можно в любой момент. Предупредите нас минимум за 2 рабочих дня: кухня готовится заранее.',
    sections: [
      { h: 'Как отменить', body: [
        `Напишите на ${C.email} или позвоните: ${CONTACT.phone}. Назовите номер заказа. Срок считается со дня, когда мы получили ваше сообщение.`,
        'Рабочие дни — с понедельника по пятницу, кроме официальных праздников.',
        ['Сообщили в понедельник: отменяем доставки со среды.', 'Сообщили в пятницу: отменяем доставки со вторника.'],
      ] },
      { h: 'Если первой доставки ещё не было', body: [
        'Если вы предупредили минимум за 2 рабочих дня до первой доставки, вернём всю сумму.',
        'Если позже, дни, которые мы уже не успеваем отменить, считаются полученными.',
      ] },
      { h: 'Если рацион уже начался', body: [
        'Скидка за длинный срок действует, если вы получаете рацион до конца. При отмене полученные дни считаются по цене дня без скидки, то есть по цене рациона на 2 дня.',
        [
          'Полученные дни — это уже доставленные дни и дни, которые попали в срок предупреждения.',
          'Возвращаем разницу между тем, что вы заплатили, и стоимостью полученных дней.',
          'В платной зоне возвращаем и плату за доставку в отменённые дни.',
          'Если полученные дни стоят больше, чем вы заплатили, доплачивать не нужно.',
        ],
        `Пример: рацион ${EX.cal} ккал на ${EX.days} дней стоит ${EX.paid} GEL, примерно ${EX.perDay} в день. Без скидки день стоит ${EX.full} GEL. Вы получили 2 дня, ещё 2 попали в срок предупреждения: 4 × ${EX.full} = ${EX.charged} GEL. Вернём ${EX.paid} − ${EX.charged} = ${EX.back} GEL.`,
      ] },
      { h: 'Если ошиблись мы', body: [
        'Если блюдо не привезли, привезли другое или оно испорчено, по вашему выбору заменим его или вернём за него деньги.',
        'Сообщите нам как можно скорее, лучше в день доставки, и пришлите фото.',
        'Если вы отменяете рацион по нашей вине, скидка сохраняется, а предупреждать за 2 дня не нужно.',
      ] },
      { h: 'Что не возвращаем', body: [
        'За уже приготовленные или доставленные блюда хорошего качества деньги не возвращаем, если вы просто передумали. Рацион готовится под ваш заказ и быстро портится, поэтому право отказаться в течение 14 дней на такие блюда не распространяется (статья 14 закона Грузии «О защите прав потребителей»).',
      ] },
      { h: 'Когда и как вернём деньги', body: [[
        'Не позже чем через 14 календарных дней после вашего сообщения, без комиссии.',
        'Оплату картой возвращаем на ту же карту. Банку может понадобиться ещё несколько дней на зачисление.',
        'Оплату переводом возвращаем на ваш счёт.',
        'Оплату наличными возвращаем наличными или, если вы согласны, на счёт.',
      ]] },
      { h: 'Если вы не согласны', body: [
        'Вы можете обратиться в Агентство по конкуренции и защите потребителей Грузии или в суд. Эти правила не ограничивают права, которые даёт вам закон.',
      ] },
    ],
  },
  en: {
    title: 'Cancellation and refunds',
    lead: 'You can cancel a ration at any time. Give us at least 2 working days’ notice: the kitchen prepares ahead.',
    sections: [
      { h: 'How to cancel', body: [
        `Write to ${C.email} or call ${CONTACT.phone} and tell us the order number. Notice counts from the day we receive your message.`,
        'Working days are Monday to Friday, except public holidays.',
        ['You tell us on Monday: deliveries are cancelled from Wednesday.', 'You tell us on Friday: deliveries are cancelled from Tuesday.'],
      ] },
      { h: 'Before the first delivery', body: [
        'If you give notice at least 2 working days before the first delivery, we refund the full amount.',
        'If it is later than that, the days we can no longer cancel count as received.',
      ] },
      { h: 'After the ration has started', body: [
        'The discount for a longer ration applies if you receive it to the end. When you cancel, received days are charged at the day price without the discount, which is the price of a 2-day ration.',
        [
          'Received days are the days already delivered and the days inside the notice period.',
          'We refund the difference between what you paid and the cost of the received days.',
          'In a paid zone we also refund the delivery fee for the cancelled days.',
          'If the received days cost more than you paid, you owe nothing extra.',
        ],
        `Example: a ${EX.cal} kcal ration for ${EX.days} days costs ${EX.paid} GEL, about ${EX.perDay} a day. Without the discount a day costs ${EX.full} GEL. You received 2 days and 2 more were inside the notice period: 4 × ${EX.full} = ${EX.charged} GEL. We refund ${EX.paid} − ${EX.charged} = ${EX.back} GEL.`,
      ] },
      { h: 'If the mistake is ours', body: [
        'If a dish was not delivered, was the wrong one or was spoiled, we replace it or refund it, as you choose.',
        'Tell us as soon as you can, ideally on the day of delivery, and send a photo.',
        'If you cancel because of our mistake, you keep the discount and the 2-day notice does not apply.',
      ] },
      { h: 'What is not refunded', body: [
        'We do not refund good-quality meals that are already cooked or delivered if you simply changed your mind. A ration is made to your order and spoils quickly, so the 14-day right of withdrawal does not cover these meals (Article 14 of the Law of Georgia on the Protection of Consumer Rights).',
      ] },
      { h: 'When and how you get the money', body: [[
        'No later than 14 calendar days after we receive your message, with no fee.',
        'Card payments go back to the same card. Your bank may need a few more days to credit them.',
        'Bank transfers go back to your account.',
        'Cash payments are refunded in cash or, if you agree, to your account.',
      ]] },
      { h: 'If you disagree', body: [
        'You can apply to the Georgian Competition and Consumer Agency or to a court. These rules do not limit the rights the law gives you.',
      ] },
    ],
  },
};

const privacy: Record<Locale, LegalDoc> = {
  ka: {
    title: 'კონფიდენციალურობის პოლიტიკა',
    lead: 'რა მონაცემებს ვიღებთ, რისთვის გვჭირდება და როგორ შეგიძლიათ მათი წაშლა.',
    sections: [
      { h: 'ვინ აგებს პასუხს მონაცემებზე', body: [
        `${C.name.ka}, საიდენტიფიკაციო კოდი ${C.id}, ${C.address.ka}. მონაცემებთან დაკავშირებით მოგვწერეთ: ${C.email}.`,
      ] },
      { h: 'რა მონაცემებს ვიღებთ', body: [[
        'სახელი, ტელეფონი, მისამართი, წერტილი რუკაზე და კომენტარი.',
        'შეკვეთა: კალორიულობა, დღეები, ბჟუ-ის მიზანი, შეცვლილი და გამორიცხული კერძები, თანხა და გადახდის სტატუსი.',
        'ალერგია და ჯანმრთელობის სხვა მონაცემები, თუ მათ კომენტარში თავად მოგვწერთ.',
        'ბარათით გადახდისას: თანხა, სტატუსი და გადახდის ნომერი. ბარათის მონაცემებს Flitt იღებს, ჩვენ მათ ვერ ვხედავთ.',
      ],
        'კალკულატორის პასუხები (სქესი, ასაკი, სიმაღლე, წონა, აქტივობა) მხოლოდ თქვენს ბრაუზერში ინახება. შეკვეთასთან ერთად მხოლოდ კალორიულობა და ბჟუ-ის მიზანი გვეგზავნება.',
      ] },
      { h: 'რისთვის და რა საფუძვლით', body: [[
        'რაციონის მომზადება, მიტანა, თქვენთან დაკავშირება და კაბინეტში შესვლა: თქვენთან დადებული ხელშეკრულება.',
        'ბუღალტერია და გადასახადები: კანონის მოთხოვნა.',
        'ალერგიის გათვალისწინება: თქვენი თანხმობა, რომელსაც შეკვეთისას იძლევით.',
      ],
        'სახელის, ტელეფონისა და მისამართის გარეშე რაციონს ვერ მოგიტანთ. დანარჩენი ნებაყოფლობითია. სარეკლამო შეტყობინებებს მხოლოდ ცალკე თანხმობით გამოგიგზავნით.',
      ] },
      { h: 'ვის გადავცემთ', body: [[
        'ჩვენს გუნდს, სამზარეულოსა და კურიერებს, შეკვეთის შესასრულებლად. შეკვეთის შეტყობინებას გუნდი Telegram-ში იღებს.',
        'პარტნიორ დარბაზს, თუ იქ ნაღდით იხდით.',
        'Flitt-სა და ბანკს, გადახდისა და თანხის დაბრუნებისთვის.',
        'Supabase-ს (მონაცემთა ბაზა და კაბინეტში შესვლა), SMS-სერვისს და საიტის ჰოსტინგს.',
        'OpenStreetMap-ს: რუკაზე არჩეულ წერტილს, რომ მისამართი ვიპოვოთ.',
        'სახელმწიფო ორგანოებს, თუ ამას კანონი მოითხოვს.',
      ],
        'მონაცემებს არ ვყიდით.',
      ] },
      { h: 'მონაცემები საზღვარგარეთ', body: [
        'ამ სერვისების ნაწილის სერვერები საქართველოს ფარგლებს გარეთაა, მათ შორის ქვეყნებში, სადაც დაცვის დონე შეიძლება განსხვავდებოდეს. შეკვეთისას თანხმობით თქვენ ამ გადაცემასაც ეთანხმებით.',
      ] },
      { h: 'რამდენ ხანს ვინახავთ', body: [
        'შეკვეთისა და გადახდის მონაცემებს ვინახავთ იმდენ ხანს, რამდენსაც საგადასახადო კანონმდებლობა მოითხოვს. დანარჩენს ვინახავთ, სანამ შეკვეთის შესასრულებლად გვჭირდება ან სანამ წაშლას არ მოგვთხოვთ.',
      ] },
      { h: 'ბრაუზერის მეხსიერება', body: [
        'საიტი თქვენს ბრაუზერში ინახავს ენას, კალკულატორის პასუხებს, გამორიცხულ კერძებს, ბოლო შეკვეთასა და კაბინეტში შესვლას. სარეკლამო და ანალიტიკურ ქუქიებს არ ვიყენებთ. ამ მონაცემების წაშლა ბრაუზერის პარამეტრებიდან შეგიძლიათ.',
      ] },
      { h: 'თქვენი უფლებები', body: [
        ['გაიგოთ, რა მონაცემები გვაქვს, და მიიღოთ მათი ასლი.', 'შეასწოროთ, დაბლოკოთ ან წაშალოთ მონაცემები.', 'გადაიტანოთ მონაცემები სხვა კომპანიაში, თუ ტექნიკურად შესაძლებელია.', 'ნებისმიერ დროს გააუქმოთ თანხმობა, ახსნა-განმარტების გარეშე.'],
        `მოგვწერეთ ${C.email}. გიპასუხებთ 10 სამუშაო დღის ვადაში, უფასოდ. თუ თვლით, რომ უფლება დაგირღვიეთ, შეგიძლიათ მიმართოთ სახელმწიფო აუდიტის სამსახურს ან სასამართლოს.`,
      ] },
      { h: 'ბავშვები', body: [
        '16 წლამდე ბავშვის მონაცემები, ხოლო 18 წლამდე პირის ჯანმრთელობის მონაცემები მშობელმა ან კანონიერმა წარმომადგენელმა უნდა მოგვაწოდოს.',
      ] },
      { h: 'ცვლილებები', body: [
        'ახალ ვერსიას ამ გვერდზე გამოვაქვეყნებთ და თარიღს შევცვლით. თუ თარგმანებს შორის განსხვავებაა, უპირატესობა ქართულ ტექსტს აქვს.',
      ] },
    ],
  },
  ru: {
    title: 'Политика конфиденциальности',
    lead: 'Какие данные мы получаем, зачем они нам и как их удалить.',
    sections: [
      { h: 'Кто отвечает за данные', body: [
        `${C.name.ru}, ИНН ${C.id}, ${C.address.ru}. По вопросам о данных пишите на ${C.email}.`,
      ] },
      { h: 'Какие данные мы получаем', body: [[
        'Имя, телефон, адрес, точку на карте и комментарий.',
        'Заказ: калорийность, дни, цель по БЖУ, заменённые и исключённые блюда, сумму и статус оплаты.',
        'Сведения об аллергии и здоровье, если вы сами написали о них в комментарии.',
        'При оплате картой: сумму, статус и номер платежа. Данные карты получает Flitt, мы их не видим.',
      ],
        'Ответы калькулятора (пол, возраст, рост, вес, активность) хранятся только в вашем браузере. С заказом к нам уходят только калорийность и цель по БЖУ.',
      ] },
      { h: 'Зачем и на каком основании', body: [[
        'Приготовить и доставить рацион, связаться с вами, пустить вас в кабинет: договор с вами.',
        'Вести бухгалтерию и платить налоги: требование закона.',
        'Учесть аллергию: ваше согласие, которое вы даёте при заказе.',
      ],
        'Без имени, телефона и адреса мы не сможем привезти рацион. Остальное по желанию. Рекламу присылаем только с отдельного согласия.',
      ] },
      { h: 'Кому передаём', body: [[
        'Нашей команде, кухне и курьерам, чтобы выполнить заказ. Уведомление о заказе команда получает в Telegram.',
        'Залу-партнёру, если вы платите там наличными.',
        'Flitt и банку, чтобы принять оплату или вернуть деньги.',
        'Supabase (база данных и вход в кабинет), SMS-сервису и хостингу сайта.',
        'OpenStreetMap: точку, которую вы выбрали на карте, чтобы найти адрес.',
        'Государственным органам, если этого требует закон.',
      ],
        'Данные мы не продаём.',
      ] },
      { h: 'Данные за границей', body: [
        'Серверы части этих сервисов находятся за пределами Грузии, в том числе в странах, где уровень защиты данных может отличаться. Давая согласие при заказе, вы соглашаетесь и на такую передачу.',
      ] },
      { h: 'Сколько храним', body: [
        'Данные о заказах и оплатах храним столько, сколько требует налоговое законодательство. Остальное — пока это нужно для заказа или пока вы не попросите удалить.',
      ] },
      { h: 'Память браузера', body: [
        'Сайт хранит в вашем браузере язык, ответы калькулятора, исключённые блюда, последний заказ и вход в кабинет. Рекламных и аналитических cookie нет. Удалить эти данные можно в настройках браузера.',
      ] },
      { h: 'Ваши права', body: [
        ['Узнать, какие данные у нас есть, и получить их копию.', 'Исправить, заблокировать или удалить данные.', 'Перенести данные в другую компанию, если это технически возможно.', 'В любой момент отозвать согласие без объяснений.'],
        `Напишите на ${C.email}. Ответим в течение 10 рабочих дней, бесплатно. Если считаете, что ваши права нарушены, вы можете обратиться в Службу государственного аудита Грузии или в суд.`,
      ] },
      { h: 'Дети', body: [
        'Данные ребёнка до 16 лет, а сведения о здоровье — до 18 лет, должен передавать родитель или законный представитель.',
      ] },
      { h: 'Изменения', body: [
        'Новую версию опубликуем на этой странице и поменяем дату. Если переводы расходятся, верен грузинский текст.',
      ] },
    ],
  },
  en: {
    title: 'Privacy policy',
    lead: 'What data we receive, why we need it and how to have it deleted.',
    sections: [
      { h: 'Who is responsible for your data', body: [
        `${C.name.en}, identification number ${C.id}, ${C.address.en}. For questions about your data write to ${C.email}.`,
      ] },
      { h: 'What data we receive', body: [[
        'Your name, phone, address, the pin on the map and your comment.',
        'The order: calories, days, macro target, swapped and excluded dishes, the amount and the payment status.',
        'Allergy and health details, if you write them in the comment yourself.',
        'For card payments: the amount, status and payment number. Flitt receives your card details; we never see them.',
      ],
        'Your calculator answers (sex, age, height, weight, activity) stay in your browser. Only the calories and the macro target are sent to us with an order.',
      ] },
      { h: 'Why, and on what basis', body: [[
        'To cook and deliver the ration, contact you and sign you in to your account: our contract with you.',
        'Accounting and taxes: required by law.',
        'To take an allergy into account: your consent, given when you order.',
      ],
        'Without a name, phone and address we cannot deliver. The rest is optional. We send advertising only with separate consent.',
      ] },
      { h: 'Who we share it with', body: [[
        'Our team, kitchen and couriers, to fulfil the order. The team receives order notifications in Telegram.',
        'A partner gym, if you pay there in cash.',
        'Flitt and the bank, to take a payment or refund it.',
        'Supabase (database and account sign-in), the SMS service and the site hosting.',
        'OpenStreetMap: the point you pick on the map, to find its address.',
        'State authorities, if the law requires it.',
      ],
        'We do not sell your data.',
      ] },
      { h: 'Data outside Georgia', body: [
        'Some of these services keep their servers outside Georgia, including in countries where the level of data protection may differ. By giving consent when you order, you also agree to this transfer.',
      ] },
      { h: 'How long we keep it', body: [
        'We keep order and payment data for as long as tax law requires. We keep the rest while the order needs it or until you ask us to delete it.',
      ] },
      { h: 'Browser storage', body: [
        'The site keeps your language, calculator answers, excluded dishes, last order and account sign-in in your browser. There are no advertising or analytics cookies. You can clear this data in your browser settings.',
      ] },
      { h: 'Your rights', body: [
        ['Find out what data we hold and get a copy.', 'Have your data corrected, blocked or deleted.', 'Move your data to another company where technically possible.', 'Withdraw consent at any time without giving a reason.'],
        `Write to ${C.email}. We answer within 10 working days, free of charge. If you think your rights were violated, you can apply to the State Audit Office of Georgia or to a court.`,
      ] },
      { h: 'Children', body: [
        'Data about a child under 16, and health data about anyone under 18, must be given by a parent or legal representative.',
      ] },
      { h: 'Changes', body: [
        'We will publish a new version on this page and change the date. If translations differ, the Georgian text prevails.',
      ] },
    ],
  },
};

export const LEGAL: Record<LegalId, Record<Locale, LegalDoc>> = { terms, refund, privacy };

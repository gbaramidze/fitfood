/**
 * Ingredient photos used as decoration around the trays (public/images/decor).
 * All come from Wikimedia Commons; backgrounds were removed and the files resized.
 * CC BY / CC BY-SA require naming the author and the licence: the /credits page lists them.
 * The cut-outs of CC BY-SA photos are shared under the same licence.
 */
export type PhotoCredit = { what: { ka: string; ru: string; en: string }; files: string[]; author: string; licence: string; licenceUrl: string; source: string };

const BY2 = 'https://creativecommons.org/licenses/by/2.0/';
const BYSA3 = 'https://creativecommons.org/licenses/by-sa/3.0/';
const BYSA4 = 'https://creativecommons.org/licenses/by-sa/4.0/';
const CC0 = 'https://creativecommons.org/publicdomain/zero/1.0/';
const PD = 'https://commons.wikimedia.org/wiki/Help:Public_domain';

export const PHOTO_CREDITS: PhotoCredit[] = [
  { what: { ka: 'ჩერი პომიდორი', ru: 'Помидор черри', en: 'Cherry tomato' }, files: ['tomato.webp'], author: 'Fructibus', licence: 'CC0', licenceUrl: CC0, source: 'https://commons.wikimedia.org/wiki/File:Cross_section_of_Cherry_Nebula_tomato_2017_A.jpg' },
  { what: { ka: 'ლიმონი', ru: 'Лимон', en: 'Lemon' }, files: ['lemon.webp'], author: 'Evan-Amos', licence: 'Public domain', licenceUrl: PD, source: 'https://commons.wikimedia.org/wiki/File:Lemon-Whole-Split.jpg' },
  { what: { ka: 'კიტრი', ru: 'Огурец', en: 'Cucumber' }, files: ['cucumber.webp'], author: 'viZZZual.com', licence: 'CC BY 2.0', licenceUrl: BY2, source: 'https://commons.wikimedia.org/wiki/File:Cucumber1.jpg' },
  { what: { ka: 'შავი პილპილი', ru: 'Чёрный перец', en: 'Black peppercorns' }, files: ['pepper1.webp', 'pepper2.webp', 'pepper3.webp'], author: 'Ryan Snyder', licence: 'CC BY 2.0', licenceUrl: BY2, source: 'https://commons.wikimedia.org/wiki/File:Black_Peppercorns_(4422070187).jpg' },
  { what: { ka: 'როზმარინი', ru: 'Розмарин', en: 'Rosemary' }, files: ['rosemary.webp'], author: 'Fir0002', licence: 'CC BY-SA 3.0', licenceUrl: BYSA3, source: 'https://commons.wikimedia.org/wiki/File:Rosemary_white_bg.jpg' },
  { what: { ka: 'ისპანახი', ru: 'Шпинат', en: 'Spinach' }, files: ['spinach.webp'], author: 'Tiia Monto', licence: 'CC BY-SA 4.0', licenceUrl: BYSA4, source: 'https://commons.wikimedia.org/wiki/File:Spinach_leaves.png' },
  { what: { ka: 'სალათის ფოთოლი', ru: 'Салат', en: 'Lettuce' }, files: ['lettuce.webp'], author: 'Tiia Monto', licence: 'CC BY-SA 3.0', licenceUrl: BYSA3, source: 'https://commons.wikimedia.org/wiki/File:Lettuce.png' },
  { what: { ka: 'ბულგარული წიწაკა', ru: 'Сладкий перец', en: 'Bell pepper' }, files: ['bellpepper.webp'], author: 'Tiia Monto', licence: 'CC BY-SA 4.0', licenceUrl: BYSA4, source: 'https://commons.wikimedia.org/wiki/File:Bell_pepper.png' },
  { what: { ka: 'წიწაკა', ru: 'Перец чили', en: 'Chili pepper' }, files: ['chili.webp'], author: 'Tiia Monto', licence: 'CC BY-SA 4.0', licenceUrl: BYSA4, source: 'https://commons.wikimedia.org/wiki/File:Palermo_red_pepper.png' },
];

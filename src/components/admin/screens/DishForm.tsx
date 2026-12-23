'use client';

import React, { useRef, useState } from 'react';
import { FileJson, ImageUp, Trash2 } from 'lucide-react';
import { useAdmin } from '@/context/AdminContext';
import { dishFromJson, ingredientLines, type DishDraft } from '@/lib/admin/dishJson';
import { CATEGORIES, COOKING, DAY_KEYS, MEAL_TYPES, exact, num, pick, weekdayName, type Pair } from '@/lib/admin/labels';
import { compressImageToBlob, supabaseStorageService } from '@/services/supabaseStorageService';
import type { DayOfWeek, MealType } from '@/types';
import type { AdminDish, DishCategory } from '@/types/admin';
import { Thumb } from '../data';
import { Btn, Field, FieldSelect, Modal, Note, NumberInput, Seg, useFeedback, useSave, useT } from '../ui';

/** Stored in Georgian, shown in both languages. */
const ALLERGENS: Record<string, Pair> = {
  'გლუტენი': ['Глютен', 'გლუტენი'], 'ლაქტოზა': ['Лактоза', 'ლაქტოზა'], 'კვერცხი': ['Яйца', 'კვერცხი'], 'თხილი/არაქისი': ['Орехи, арахис', 'თხილი/არაქისი'], 'თევზი': ['Рыба', 'თევზი'],
  'ზღვის პროდუქტები': ['Морепродукты', 'ზღვის პროდუქტები'], 'სოიო': ['Соя', 'სოიო'], 'სეზამი': ['Кунжут', 'სეზამი'], 'შაქრის გარეშე': ['Без сахара', 'შაქრის გარეშე'],
};
const GALLERY = ['syrniki-strawberry', 'chicken-ptitim', 'beef-demiglace-puree', 'fish-cheese-risotto', 'protein-pancakes', 'curd-casserole', 'meatloaf-bbq', 'cutlet-kasha', 'fish-cutlet-potato', 'fish-rice', 'chicken-roll-bulgur', 'chicken-cheese-buckwheat', 'orzo-shrimp', 'risotto-vegetables', 'pumpkin-bluecheese', 'bulgur-mushrooms', 'beetroot-salad', 'cream-cranberry', 'mousse-granola'].map(f => `/images/meals/${f}.webp`);
const EXAMPLE = `{
  "name": { "ru": "Лосось с рисом", "ka": "ორაგული ბრინჯით", "en": "Salmon with rice" },
  "description": { "ru": "Запечённый лосось", "ka": "გამომცხვარი ორაგული" },
  "category": "fish", "mealType": "lunch", "day": "mon", "cookingMethod": "baked",
  "macros": { "calories": 450, "protein": 38, "fat": 14, "carbs": 42, "weightGrams": 320 },
  "costPrice": 7, "retailPrice": 19,
  "ingredients": { "ru": ["Лосось — 150 г", "Рис — 60 г"], "ka": ["ორაგული — 150 გ", "ბრინჯი — 60 გ"] },
  "allergens": ["თევზი"], "targetChannels": ["site", "pos"]
}`;

const EMPTY: DishDraft = {
  nameKa: '', nameRu: '', nameEn: '', descKa: '', descRu: '', descEn: '', ingKa: '', ingRu: '', ingEn: '',
  category: 'poultry', mealType: 'lunch', day: 'mon', cookingMethod: 'baked', calories: '', protein: '', fat: '', carbs: '', weight: '', cost: '', price: '', image: '', allergens: [], channels: ['site', 'pos'],
};
const fromDish = (d: AdminDish): DishDraft => ({
  nameKa: d.name.ka, nameRu: d.name.ru, nameEn: d.name.en, descKa: d.description.ka, descRu: d.description.ru, descEn: d.description.en,
  ingKa: d.ingredients.ka.join('\n'), ingRu: d.ingredients.ru.join('\n'), ingEn: d.ingredients.en.join('\n'),
  category: d.category, mealType: d.mealType, day: d.day || 'mon', cookingMethod: d.cookingMethod,
  calories: String(d.macros.calories), protein: String(d.macros.protein), fat: String(d.macros.fat), carbs: String(d.macros.carbs), weight: String(d.macros.weightGrams),
  cost: d.costPrice ? String(d.costPrice) : '', price: String(d.retailPrice), image: d.image, allergens: d.allergens, channels: d.targetChannels?.length ? d.targetChannels : ['site', 'pos'],
});

export const DishForm: React.FC<{ dish?: AdminDish; fill?: Partial<DishDraft>; onClose: () => void }> = ({ dish, fill, onClose }) => {
  const { addDish, updateDish, deleteDish } = useAdmin();
  const { t, p, lang, name } = useT();
  const { ask, say } = useFeedback();
  const { busy, save } = useSave();
  const [d, setD] = useState<DishDraft>(() => ({ ...(dish ? fromDish(dish) : EMPTY), ...fill }));
  const [text, setText] = useState<'Ru' | 'Ka' | 'En'>(lang === 'ka' ? 'Ka' : 'Ru');
  const [json, setJson] = useState(false);
  const [gallery, setGallery] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const set = (patch: Partial<DishDraft>) => { setError(''); setD(x => ({ ...x, ...patch })); };
  const toggle = <K,>(list: K[], v: K) => (list.includes(v) ? list.filter(x => x !== v) : [...list, v]);

  const upload = async (f: File | undefined) => {
    if (!f) return;
    setUploading(true);
    const r = await compressImageToBlob(f, 1200, 1200, 0.85).then(({ blob }) => supabaseStorageService.uploadProductImage(blob, 'dish')).catch(() => null);
    setUploading(false);
    if (file.current) file.current.value = '';
    if (r?.publicUrl) set({ image: r.publicUrl });
    else say(t('Фото не загрузилось. Попробуйте другой файл JPG, PNG или WEBP.', 'ფოტო ვერ აიტვირთა. სცადეთ სხვა JPG, PNG ან WEBP ფაილი.'), 'bad');
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ka = d.nameKa.trim() || d.nameRu.trim();
    if (!ka) { setText(lang === 'ka' ? 'Ka' : 'Ru'); return setError(t('Напишите название блюда.', 'დაწერეთ კერძის სახელი.')); }
    if (d.channels.length === 0) return setError(t('Выберите, где продаётся блюдо. Чтобы временно убрать его, нажмите СТОП.', 'აირჩიეთ, სად იყიდება. დროებით მოსახსნელად დააჭირეთ სტოპს.'));
    const ing = { ka: ingredientLines(d.ingKa), ru: ingredientLines(d.ingRu), en: ingredientLines(d.ingEn) };
    const desc = d.descKa.trim() || d.descRu.trim();
    const slug = (d.nameEn || d.nameKa).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
    const row = {
      slug: dish?.slug || slug || 'dish',
      name: { ka, ru: d.nameRu.trim() || ka, en: d.nameEn.trim() || ka },
      description: { ka: desc, ru: d.descRu.trim() || desc, en: d.descEn.trim() || desc },
      category: d.category as DishCategory, mealType: d.mealType as MealType, day: d.day as DayOfWeek, cookingMethod: d.cookingMethod as AdminDish['cookingMethod'],
      macros: { calories: Number(d.calories) || 0, protein: Number(d.protein) || 0, fat: Number(d.fat) || 0, carbs: Number(d.carbs) || 0, weightGrams: Number(d.weight) || 0 },
      costPrice: Number(d.cost) || 0, retailPrice: Number(d.price) || 0,
      targetChannels: d.channels, image: d.image.trim(), allergens: d.allergens,
      ingredients: { ka: ing.ka.length ? ing.ka : ing.ru, ru: ing.ru.length ? ing.ru : ing.ka, en: ing.en.length ? ing.en : ing.ka.length ? ing.ka : ing.ru },
      tags: dish?.tags || ['#FitFood'], isGeorgianFit: true, inStockCount: dish?.inStockCount || 0,
    };
    if (await save(async () => (dish ? updateDish(dish.id, row) : Boolean(await addDish(row))), t(`Сохранено: ${row.name.ru}`, `შენახულია: ${row.name.ka}`))) onClose();
  };
  const remove = async () => {
    if (dish && (await ask({ title: t(`Удалить «${name(dish.name)}» из меню?`, `წავშალოთ «${name(dish.name)}» მენიუდან?`), text: t('Вернуть блюдо будет нельзя. Если оно нужно позже, поставьте его на СТОП.', 'კერძის აღდგენა შეუძლებელია. თუ მოგვიანებით დაგჭირდებათ, დააყენეთ სტოპზე.'), yes: t('Удалить блюдо', 'კერძის წაშლა'), danger: true })) && (await save(() => deleteDish(dish.id), t('Блюдо удалено', 'კერძი წაიშალა')))) onClose();
  };

  const options = (map: Record<string, Pair>, current: string) => [...new Set([...Object.keys(map), current])].map(id => ({ id, label: pick(map, id, lang) }));
  const price = Number(d.price) || 0;
  const cost = Number(d.cost) || 0;
  const numberField = (key: 'calories' | 'protein' | 'fat' | 'carbs' | 'weight', label: string) => <div className="ad-field half"><label htmlFor={`dish-${key}`}>{label}</label><NumberInput id={`dish-${key}`} required value={d[key]} onChange={v => set({ [key]: v })} /></div>;

  return (
    <Modal wide title={dish ? name(dish.name) : t('Новое блюдо', 'ახალი კერძი')} onClose={onClose} footer={<>
      {dish && <Btn kind="danger" icon={<Trash2 size={16} aria-hidden />} disabled={busy} onClick={remove}>{t('Удалить', 'წაშლა')}</Btn>}
      <Btn icon={<FileJson size={16} aria-hidden />} onClick={() => setJson(true)}>{t('Заполнить из JSON', 'JSON-ით შევსება')}</Btn>
      <Btn onClick={onClose}>{t('Отмена', 'გაუქმება')}</Btn>
      <Btn kind="primary" type="submit" form="dish" busy={busy} disabled={uploading}>{t('Сохранить блюдо', 'კერძის შენახვა')}</Btn>
    </>}>
      <form id="dish" className="ad-stack" onSubmit={submit}>
        {error && <Note tone="bad">{error}</Note>}
        <fieldset className="ad-fieldset">
          <legend className="ad-legend-title">{t('Где продаётся', 'სად იყიდება')}</legend>
          <div className="ad-form" style={{ marginTop: 6 }}>
            <label className="ad-choice"><input type="checkbox" checked={d.channels.includes('pos')} onChange={() => set({ channels: toggle(d.channels, 'pos') })} /><span>{t('В залах', 'დარბაზებში')}<small>{t('видно на кассе и в плане кухни', 'ჩანს სალაროზე და სამზარეულოს გეგმაში')}</small></span></label>
            <label className="ad-choice"><input type="checkbox" checked={d.channels.includes('site')} onChange={() => set({ channels: toggle(d.channels, 'site') })} /><span>{t('На сайте', 'საიტზე')}<small>{t('попадает в рационы', 'ხვდება რაციონებში')}</small></span></label>
          </div>
        </fieldset>

        <div className="ad-stack" style={{ gap: 12 }}>
          <div><Seg<'Ru' | 'Ka' | 'En'> label={t('Язык текста', 'ტექსტის ენა')} value={text} onChange={setText} options={[{ id: 'Ru', label: 'Русский' }, { id: 'Ka', label: 'ქართული' }, { id: 'En', label: 'English' }]} /></div>
          <div className="ad-form">
            <Field label={t('Название', 'სახელი')} wide hint={t('Пустой язык заполнится из другого', 'ცარიელი ენა მეორიდან შეივსება')}><input className="ad-input" value={d[`name${text}`]} onChange={e => set({ [`name${text}`]: e.target.value })} /></Field>
            <Field label={t('Описание', 'აღწერა')}><textarea className="ad-input" value={d[`desc${text}`]} onChange={e => set({ [`desc${text}`]: e.target.value })} /></Field>
            <Field label={t('Состав, каждый продукт с новой строки', 'შემადგენლობა, თითო პროდუქტი ახალ სტრიქონზე')}><textarea className="ad-input" value={d[`ing${text}`]} onChange={e => set({ [`ing${text}`]: e.target.value })} /></Field>
          </div>
        </div>

        <div className="ad-photo">
          <Thumb src={d.image} />
          <div>
            <div className="ad-row">
              <input ref={file} type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => upload(e.target.files?.[0])} />
              <Btn busy={uploading} icon={<ImageUp size={17} aria-hidden />} onClick={() => file.current?.click()}>{t('Загрузить фото', 'ფოტოს ატვირთვა')}</Btn>
              <Btn aria-expanded={gallery} onClick={() => setGallery(v => !v)}>{t('Выбрать из галереи', 'გალერეიდან არჩევა')}</Btn>
              {d.image && <Btn kind="quiet" onClick={() => set({ image: '' })}>{t('Убрать фото', 'ფოტოს მოხსნა')}</Btn>}
            </div>
            <Field label={t('Или ссылка на фото', 'ან ფოტოს ბმული')}><input className="ad-input" value={d.image} onChange={e => set({ image: e.target.value })} placeholder="https://" /></Field>
          </div>
        </div>
        {gallery && <div className="ad-presets">{GALLERY.map((src, i) => (
          <button key={src} type="button" aria-pressed={d.image === src} aria-label={t(`Фото ${i + 1}`, `ფოტო ${i + 1}`)} onClick={() => set({ image: src })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={src} alt="" loading="lazy" />
          </button>
        ))}</div>}

        <div className="ad-form four">
          <Field label={t('Категория', 'კატეგორია')}><FieldSelect value={d.category} onChange={category => set({ category })} options={options(Object.fromEntries(Object.entries(CATEGORIES).filter(([k]) => k !== 'other')), d.category)} /></Field>
          <Field label={t('Приём пищи', 'კვების დრო')}><FieldSelect value={d.mealType} onChange={mealType => set({ mealType })} options={options(MEAL_TYPES, d.mealType)} /></Field>
          <Field label={t('День на сайте', 'დღე საიტზე')}><FieldSelect value={d.day} onChange={day => set({ day })} options={DAY_KEYS.map((id, i) => ({ id, label: weekdayName((i + 1) % 7, lang) }))} /></Field>
          <Field label={t('Как готовим', 'მომზადება')}><FieldSelect value={d.cookingMethod} onChange={cookingMethod => set({ cookingMethod })} options={options(COOKING, d.cookingMethod)} /></Field>
          {numberField('calories', t('Калории', 'კალორია'))}
          {numberField('protein', t('Белки, г', 'ცილა, გ'))}
          {numberField('fat', t('Жиры, г', 'ცხიმი, გ'))}
          {numberField('carbs', t('Углеводы, г', 'ნახშირწყალი, გ'))}
          {numberField('weight', t('Вес, г', 'წონა, გ'))}
          <div className="ad-field half"><label htmlFor="dish-price">{t('Цена в зале, ₾', 'ფასი დარბაზში, ₾')}</label><NumberInput id="dish-price" required min={0.01} step="0.01" value={d.price} onChange={v => set({ price: v })} /></div>
          <div className="ad-field half"><label htmlFor="dish-cost">{t('Себестоимость, ₾', 'თვითღირებულება, ₾')}</label><NumberInput id="dish-cost" step="0.01" value={d.cost} onChange={v => set({ cost: v })} /></div>
          <div className="ad-field half"><span className="ad-legend-title">{t('Заработок с порции', 'მოგება ულუფაზე')}</span><span style={{ minHeight: 40, display: 'flex', alignItems: 'center' }}>{cost && price ? `${exact(price - cost)}, ${num((1 - cost / price) * 100)}%` : <span className="ad-muted">{t('нужна себестоимость', 'საჭიროა თვითღირებულება')}</span>}</span></div>
        </div>

        <fieldset className="ad-fieldset">
          <legend className="ad-legend-title">{t('Аллергены и пометки', 'ალერგენები და აღნიშვნები')}</legend>
          <div className="ad-chips" style={{ marginTop: 6 }}>{[...new Set([...Object.keys(ALLERGENS), ...d.allergens])].map(a => <button key={a} type="button" className="ad-chip" aria-pressed={d.allergens.includes(a)} onClick={() => set({ allergens: toggle(d.allergens, a) })}>{p(ALLERGENS[a], a)}</button>)}</div>
        </fieldset>
      </form>
      {json && <JsonImport onClose={() => setJson(false)} onRead={x => { set(x); setJson(false); }} />}
    </Modal>
  );
};

export const JsonImport: React.FC<{ onClose: () => void; onRead: (d: Partial<DishDraft>) => void }> = ({ onClose, onRead }) => {
  const { t } = useT();
  const [text, setText] = useState('');
  const [bad, setBad] = useState(false);
  const read = () => {
    try {
      onRead(dishFromJson(text));
    } catch {
      setBad(true);
    }
  };
  return (
    <Modal title={t('Блюдо из JSON', 'კერძი JSON-იდან')} sub={t('Поля формы заполнятся, сохраните их сами после проверки', 'ფორმის ველები შეივსება, შემოწმების შემდეგ თავად შეინახეთ')} onClose={onClose} footer={<>
      <Btn onClick={() => { setText(EXAMPLE); setBad(false); }}>{t('Показать пример', 'მაგალითის ჩვენება')}</Btn>
      <Btn kind="primary" disabled={!text.trim()} onClick={read}>{t('Заполнить форму', 'ფორმის შევსება')}</Btn>
    </>}>
      <Field label="JSON"><textarea className="ad-input" style={{ minHeight: 260, fontFamily: 'ui-monospace, Consolas, monospace', fontSize: 14 }} spellCheck={false} value={text} onChange={e => { setText(e.target.value); setBad(false); }} /></Field>
      {bad && <Note tone="bad">{t('Это не похоже на JSON. Проверьте кавычки, запятые и скобки.', 'ეს JSON-ს არ ჰგავს. შეამოწმეთ ბრჭყალები, მძიმეები და ფრჩხილები.')}</Note>}
    </Modal>
  );
};

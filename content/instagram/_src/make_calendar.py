"""The posting plan 2026-12-16 ... 2027-01-06: captions, files, hours. Writes calendar.html (to read) and calendar.json (to schedule from).
Run:  python content/instagram/_src/make_calendar.py"""
import base64, datetime as dt, html, io, json, pathlib, subprocess
from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
IG, CONTENT = HERE.parent, HERE.parents[1]
TAGS = '#ბათუმი #Батуми #рационпитания #фитнесбатуми #batumi'
MENU = ('დაწერე კომენტარში „ცილა“ და მენიუს გამოგიგზავნით.', 'Напишите в комментариях «БЕЛОК», пришлём меню.')
KCAL = ('დაწერე კომენტარში „კალორია“ და კალკულატორს გამოგიგზავნით.', 'Напишите в комментариях «КАЛОРИИ», пришлём калькулятор.')
SAVE = ('შეინახე, დარბაზში გამოგადგება.', 'Сохраните, пригодится в зале.')
FRIEND = ('მონიშნე მეგობარი, რომელიც ორშაბათიდან იწყებს.', 'Отметьте друга, который начинает с понедельника.')
ORDER = ('შეუკვეთე საიტზე, ბმული პროფილშია.', 'Заказ на сайте, ссылка в профиле.')

# date, kind, file, name, first line ka / ru, body ka / ru, ask
P = [
    ('12-16', 'reel', 'fitfood-gyms-victoria.mp4', 'Рационы в залах', 'შენს დარბაზს უკვე აქვს რაციონები.', 'В вашем зале теперь есть рационы.',
     'Mega Gym, Fitness Academy და BBA. შვიდი დონე, 1000-დან 3000 კკალ-მდე. მაგალითად, 1800 კკალ-ში დაახლოებით 145 გ ცილაა. შეკვეთა ყველას შეუძლია, დარბაზში სიარული აუცილებელი არ არის.',
     'Mega Gym, Fitness Academy и BBA. Семь уровней, от 1000 до 3000 ккал. Например, в дне на 1800 ккал около 145 г белка. Заказать может каждый, ходить в зал не обязательно.', MENU),
    ('12-17', 'reel', 'fitfood-day-1800-sergey.mp4', 'День на 1800 ккал', '5 კვება, 1800 კკალ, 156 გ ცილა.', '5 блюд, 1800 ккал, 156 г белка.',
     'საუზმე, ორი წახემსება, სადილი და ვახშამი. ხუთივე ყუთი ერთად მოდის საღამოს, 20:00-დან 23:00-მდე. კერძები ყოველდღე იცვლება.',
     'Завтрак, два перекуса, обед и ужин. Все пять коробок приезжают вечером одной доставкой, с 20:00 до 23:00. Блюда меняются каждый день.', MENU),
    ('12-18', 'loop', '6-cook.mp4', 'Готовим каждый день', 'ასე მზადდება შენი რაციონი.', 'Так готовится ваш рацион.',
     'თავად ვჭრით, ვხარშავთ და ვფუთავთ, ჩვენს სამზარეულოში, ბათუმში.', 'Сами режем, варим и упаковываем, на своей кухне в Батуми.', ORDER),
    ('12-19', 'reel', 'fitfood-day-two-meme.mp4', 'Мем «День второй»', 'ორშაბათი: ყველაფერს თავად ვამზადებ. სამშაბათი:', 'Понедельник: готовлю сам. Вторник:',
     'ცილა უკვე დათვლილია. რაციონი გელოდება Mega Gym-ში, Fitness Academy-სა და BBA-ში, ან სახლში მოგიტანთ.', 'Белок уже посчитан. Рационы есть в Mega Gym, Fitness Academy и BBA, или привезём домой.', FRIEND),
    ('12-20', 'loop', '1-belt.mp4', '63 блюда', '63 კერძი. რომელს გასინჯავდი პირველს?', '63 блюда. Какое попробуете первым?',
     'თითოეულზე დათვლილია კალორია, ცილა, ცხიმი და ნახშირწყალი.', 'У каждого посчитаны калории, белки, жиры и углеводы.', ('დაწერე კომენტარში.', 'Напишите в комментариях.')),
    ('12-21', 'reel', 'fitfood-no-fish-victoria.mp4', 'Не любите рыбу?', 'არ გიყვარს თევზი? ამოიღე მენიუდან.', 'Не любите рыбу? Уберите её из меню.',
     'საიტზე კერძს ერთი დაჭერით შეცვლი. ზემოთ გამოჩნდება ვარიანტები იმავე კალორიით, ასე რომ დღის ნორმა არ ირღვევა.', 'На сайте блюдо меняется одним нажатием. Сверху будут варианты с теми же калориями, и дневная норма не собьётся.', MENU),
    ('12-22', 'loop', '5-clock.mp4', 'Доставка 20:00–23:00', 'საღამოს მოგიტანთ, 20:00-დან 23:00-მდე.', 'Привезём вечером, с 20:00 до 23:00.',
     'საათს შენ ირჩევ. ცენტრსა და ახალ ბათუმში მიტანა უფასოა. დღეს შეუკვეთავ, ზეგ მოგიტანთ.', 'Час выбираете вы. В центр и Новый Батуми доставка бесплатная. Закажете сегодня, привезём послезавтра.', ORDER),
    ('12-23', 'reel', 'fitfood-calculator-fuad.mp4', 'Калькулятор', 'რამდენი კალორია გჭირდება? ექვსი კითხვა და გეცოდინება.', 'Сколько калорий вам нужно? Шесть вопросов, и узнаете.',
     'სქესი, ასაკი, სიმაღლე, წონა, აქტიურობა და მიზანი. კალკულატორი აჩვენებს ნორმასა და შესაფერის რაციონს.', 'Пол, возраст, рост, вес, активность и цель. Калькулятор покажет норму и подходящий рацион.', MENU),
    ('12-25', 'reel', 'fitfood-evening-stanislav.mp4', 'Вечер у плиты', 'დღეში 2 საათი ქურასთან თვეში 60 საათია.', '2 часа у плиты в день, это 60 часов в месяц.',
     'მაღაზია, დაჭრა, აწონვა, ჭურჭელი. ან ვარჯიში და მზა ვახშამი, რომელსაც კურიერი მოიტანს. რაციონები დღეში 42 GEL-დან, 30-დღიან შეკვეთაზე.',
     'Магазин, нарезка, взвешивание, посуда. Или тренировка и готовый ужин, который привёз курьер. Рационы от 42 GEL в день при заказе на 30 дней.', MENU),
    ('12-26', 'loop', '3-swap.mp4', 'Замена блюд', 'არ გიყვარს? შეცვალე.', 'Не любите? Замените.',
     'ნებისმიერი კერძი, ნებისმიერ დღეს. საიტი ჯერ იმავე კალორიის კერძებს გაჩვენებს.', 'Любое блюдо, в любой день. Сайт сначала покажет блюда с теми же калориями.', ORDER),
    ('12-27', 'reel', 'fitfood-pay-at-gym.mp4', 'Оплата в зале', 'ბარათი არ გაქვს? გადაიხადე ნაღდით დარბაზში.', 'Нет карты? Заплатите наличными в зале.',
     'საიტზე აირჩიე ნაღდით გადახდა და მიიღებ 6-ნიშნა კოდს. აჩვენე ის დარბაზში: Mega Gym, კაჩინსკების 5ბ. Fitness Academy, ფიროსმანის 18. BBA, კაჩინსკების 1.',
     'На сайте выберите оплату наличными и получите код из 6 знаков. Назовите его в зале: Mega Gym, Качинских 5Б. Fitness Academy, Пиросмани 18. BBA, Качинских 1.', SAVE),
    ('12-28', 'loop', '7-mexican.mp4', 'Mexican Beef Balance', 'Mexican Beef Balance: 550 კკალ, 50 გ ცილა.', '550 ккал и 50 г белка в одном блюде.',
     'საქონლის ხორცი, ყველი და ბოსტნეული. ჩასვი რაციონში ნებისმიერ დღეს.', 'Говядина, сыр и овощи. Можно поставить в рацион на любой день.', ORDER),
    ('12-30', 'reel', 'fitfood-2-days-vs-month.mp4', '2 дня или месяц', 'ერთი და იგივე კერძები, სხვაობა 230 GEL.', 'Те же блюда, разница 230 GEL.',
     '1800 კკალ, 5 კვება. 2-დღიანი შეკვეთით დღე 64 GEL ღირს, 30-დღიანით დაახლოებით 56 GEL. თვეში ეს 1690 GEL-ია 1920-ის ნაცვლად.',
     '1800 ккал, 5 блюд. При заказе на 2 дня день стоит 64 GEL, на 30 дней около 56 GEL. За месяц это 1690 GEL вместо 1920.', MENU),
    ('01-01', 'loop', '4-day.mp4', 'Кольцо дня', '2027 წლის პირველი გეგმა უკვე დათვლილია.', 'Первый план на 2027 год уже посчитан.',
     'ერთი დღე 1800 კკალ-ზე: 5 კვება, 155 გ ცილა. გილოცავთ ახალ წელს!', 'Один день на 1800 ккал: 5 блюд, 155 г белка. С Новым годом!', ORDER),
    ('01-02', 'reel', 'fitfood-eat-less-victoria.mp4', '«Просто ешь меньше»', '„უბრალოდ ნაკლები ჭამე“ ცილას არ მოგცემს.', '«Просто ешь меньше» не даст вам белка.',
     'რაციონს ნუტრიციოლოგი ადგენს. დღე 1800 კკალ-ზე: 145 გ ცილა, 37 გ ცხიმი, 208 გ ნახშირწყალი.', 'Рацион составляет нутрициолог. День на 1800 ккал: 145 г белка, 37 г жиров, 208 г углеводов.', MENU),
    ('01-03', 'loop', '2-levels.mp4', 'Семь уровней', '1000 თუ 3000? აირჩიე შენი კალორია.', '1000 или 3000? Выберите свои калории.',
     'შვიდი დონე, 3-დან 7 კვებამდე. დღე 42 GEL-დან 77 GEL-მდე, 30-დღიან შეკვეთაზე.', 'Семь уровней, от 3 до 7 блюд. День от 42 до 77 GEL при заказе на 30 дней.', ORDER),
    ('01-04', 'reel', 'fitfood-1000-vs-3000-nikolay.mp4', '1000 или 3000 ккал', '94 გ ცილა თუ 305 გ?', '94 г белка или 305 г?',
     '1000 კკალ სამი კერძია, 3000 კკალ შვიდი. ვახშამი კი ორივეში ერთი და იგივეა: ქათამი ბროკოლით და წიწიბურით.', '1000 ккал это три блюда, 3000 ккал это семь. А ужин в обоих один и тот же: курица с брокколи и гречкой.', KCAL),
    ('01-05', 'loop', '8-italian.mp4', 'Italian Balance', 'სპაგეტი, რომელიც რაციონში ჯდება.', 'Спагетти, которые входят в рацион.',
     'Italian Balance: 530 კკალ, 39 გ ცილა.', 'Italian Balance: 530 ккал, 39 г белка.', ORDER),
    ('01-06', 'reel', 'fitfood-80-percent-artem.mp4', '80% это питание', '100 კგ-ს წევ, მუცელი კი ადგილზეა?', 'Жмёте 100 кг, а живот на месте?',
     'ვარჯიშთან ერთად კვებაც უნდა დაითვალოს. წონის დასაკლებად, შესანარჩუნებლად თუ მასისთვის, რაციონს ნუტრიციოლოგი ადგენს.', 'Вместе с тренировками нужно считать и еду. Для похудения, поддержания или массы рацион составляет нутрициолог.', MENU),
]
HOLD = {'fitfood-80-percent-artem.mp4': 'Сначала замена кадров с темнокожим мужчиной'}


def caption(x):
    _, _, _, _, k1, r1, kb, rb, (ka, ra) = x
    return f'{k1}\n{r1}\n\n{kb}\n{ka}\n\n{rb}\n{ra}\n\n{TAGS}'


sorted_names = lambda d: sorted(p.relative_to(IG).as_posix() for p in (IG / d).glob('*.*'))
DISH = sorted_names('daily/dish')
PAIR = sorted(p for p in sorted_names('daily/ask') if 'pair' in p)
FACT = sorted(p for p in sorted_names('daily/ask') if 'fact' in p)
LOOP = sorted_names('loops')
EVE = [f'highlights/stories/{n}.png' for n in ['2-prices-1', '3-order-1', '4-calc-1', '5-gyms-1', '3-order-2', '2-prices-3', '5-gyms-2']]
# facts shifted so that no dish comes twice on one day
FACT = FACT[3:] + FACT[:3]
NAMES = {'2-prices-1': 'От 42 GEL', '3-order-1': 'Как заказать', '4-calc-1': 'Сколько калорий', '5-gyms-1': 'Залы', '3-order-2': 'Доставка', '2-prices-3': 'Чем дольше, тем дешевле', '5-gyms-2': 'Оплата в зале'}

days, posts = [], {p[0]: p for p in P}
start = dt.date(2026, 12, 16)
pairs, facts = iter(PAIR + PAIR[:1]), iter(FACT)
for i in range(22):
    d = start + dt.timedelta(i)
    key = d.strftime('%m-%d')
    post = posts.get(key)
    ask = 'daily/ask/new-year.png' if key == '01-01' else next(pairs if (i if i < 16 else i - 1) % 2 == 0 else facts)
    loop = LOOP[(i + 3) % 8]
    if post and loop.endswith(post[2]):
        loop = LOOP[(i + 6) % 8]
    days.append({'date': d.isoformat(), 'post': post and {'kind': post[1], 'time': '19:00', 'name': post[3], 'file': ('loops/' if post[1] == 'loop' else 'reels/') + post[2], 'caption': caption(post), 'hold': HOLD.get(post[2])},
                 'stories': [['09:00', DISH[i]], ['13:00', ask], ['18:00', loop], ['21:00', EVE[i % 7]]]})

if __name__ == '__main__':
    files = [s[1] for x in days for s in x['stories']] + [x['post']['file'] for x in days if x['post']]
    missing = [f for f in files if not f or not (IG / f).resolve().exists()]
    assert not missing, missing
    (IG / 'calendar.json').write_text(json.dumps(days, ensure_ascii=False, indent=1), encoding='utf-8')
    cache = {}

    def thumb(f, w=150):
        if f not in cache:
            p = (IG / f).resolve()
            data = subprocess.run(['ffmpeg', '-v', 'error', '-ss', '2', '-i', str(p), '-frames:v', '1', '-f', 'image2pipe', '-c:v', 'png', '-'], capture_output=True).stdout if p.suffix == '.mp4' else p.read_bytes()
            im = Image.open(io.BytesIO(data)).convert('RGB'); im.thumbnail((w * 2, 999)); b = io.BytesIO(); im.save(b, 'JPEG', quality=72)
            cache[f] = 'data:image/jpeg;base64,' + base64.b64encode(b.getvalue()).decode()
        return cache[f]
    WD, MO = ['понедельник', 'вторник', 'среда', 'четверг', 'пятница', 'суббота', 'воскресенье'], {12: 'декабря', 1: 'января'}
    out = ''
    for x in days:
        d, p = dt.date.fromisoformat(x['date']), x['post']
        st = ''.join(f"<figure><img src='{thumb(f)}' alt=''><figcaption>{t}{' · видео' if f.endswith('mp4') else ''}</figcaption></figure>" for t, f in x['stories'])
        body = (f"<img class='pv' src='{thumb(p['file'])}' alt=''><div><p class='k'><b class='{p['kind']}'>{'Рилс' if p['kind'] == 'reel' else 'Цикличное видео'}</b> {p['time']}</p><h3>{html.escape(p['name'])}</h3>"
                + (f"<p class='hold'>{p['hold']}</p>" if p['hold'] else '') + f"<pre>{html.escape(p['caption'])}</pre></div>") if p else "<p class='none'>В ленте пауза, только сторис</p>"
        out += f"<section><h2>{d.day} {MO[d.month]}<small>{WD[d.weekday()]}</small></h2><div class='post'>{body}</div><div class='st'>{st}</div></section>"
    (IG / 'calendar.html').write_text("""<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>План Instagram FitFood</title><style>
*{box-sizing:border-box;margin:0}body{font:16px/1.5 'Noto Sans','Noto Sans Georgian','Segoe UI',sans-serif;background:#f5f6f1;color:#142019;padding:32px 20px}main{max-width:1180px;margin:auto}h1{font-size:34px;line-height:1.15;color:#183a2c}.lead{margin:12px 0 30px;max-width:70ch;color:#4f5f55}
section{background:#fff;border-radius:20px;padding:22px;margin-bottom:16px;display:grid;grid-template-columns:130px minmax(0,1fr) 400px;gap:24px;align-items:start}h2{font-size:21px;line-height:1.2;color:#183a2c}h2 small{display:block;font-size:14px;font-weight:500;color:#6b7a70}
.post{display:flex;gap:18px;min-width:0}.post>div{min-width:0}.pv{width:130px;height:231px;object-fit:cover;border-radius:12px;flex:none}h3{font-size:18px;margin:6px 0}.k{font-size:14px;color:#4f5f55}.k b{padding:3px 10px;border-radius:99px;background:#183a2c;color:#fff;margin-right:6px}.k b.loop{background:#f3b52a;color:#142019}
pre{font:14px/1.5 inherit;font-family:inherit;font-size:14px;white-space:pre-wrap;overflow-wrap:anywhere}.hold{color:#b3382c;font-weight:600;font-size:14px;margin-bottom:6px}.none{color:#6b7a70}
.st{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}figure img{width:100%;aspect-ratio:9/16;object-fit:cover;border-radius:10px;display:block}figcaption{font-size:12px;color:#4f5f55;margin-top:4px}
@media(max-width:960px){section{grid-template-columns:1fr;gap:14px}}@media(max-width:520px){.pv{width:92px;height:164px}body{padding:20px 12px}section{padding:16px}}</style></head><body><main><h1>План Instagram и Facebook, 16 декабря – 6 января</h1>
<p class="lead">Публикации выходят в 19:00, сторис в 9:00, 13:00, 18:00 и 21:00. Каждая живёт 24 часа, поэтому с вечера 16 декабря на странице всегда четыре сторис. Сегодня, 15 декабря, публикуем 18 сторис для актуальных.</p>""" + out + '</main></body></html>', encoding='utf-8')
    print(len(days), 'days', len(P), 'posts', (IG / 'calendar.html').stat().st_size // 1024, 'KB')
    for x in P:
        c = caption(x)
        assert len(c) < 2200 and '—' not in c
        print(x[0], len(x[4]) + len(x[5]) + 1, 'chars before the cut')
    key_of = lambda f: pathlib.Path(f).stem[3:]
    from build_daily import PAIRS, FACTS
    for x in days:
        dish, ask = key_of(x['stories'][0][1]), pathlib.Path(x['stories'][1][1]).stem
        inside = PAIRS[int(ask[-2:]) - 1] if 'pair' in ask else [FACTS[int(ask[-2:]) - 1]] if 'fact' in ask else []
        if dish in inside:
            print('SAME DISH TWICE', x['date'], dish, ask)

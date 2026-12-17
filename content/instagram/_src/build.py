"""FitFood Instagram: highlight covers and the stories inside them (1080x1920, Georgian + Russian).
Run:  python content/instagram/_src/build.py [name-filter]
Colours and type follow src/components/order/order.css and site.css. Prices and dishes: fitnessfood.ge, 2026-12-15."""
import pathlib, subprocess, sys, tempfile

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
IMG = (ROOT / 'public/images').as_uri()
OUT = HERE.parent / 'highlights'
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'

CSS = """
*{box-sizing:border-box;margin:0;padding:0}
:root{--laurel:#183a2c;--laurel2:#21483a;--ink:#142019;--sub:#4c5d52;--bg:#e4ebe1;--pepper:#f3b52a;--paper:#fbfcf8;--sage:#e9efe6}
html,body{width:1080px;height:1920px;overflow:hidden}
body{font-family:'Noto Sans','Noto Sans Georgian',sans-serif;color:var(--ink);background:var(--bg);position:relative}
.dark{background:var(--laurel);color:var(--sage)}
.safe{position:absolute;left:84px;right:84px;top:270px;bottom:350px;display:flex;flex-direction:column;z-index:2}
h1,h2,.num{font-stretch:78%;font-weight:800;letter-spacing:-.01em;line-height:1.06;text-wrap:balance}
h1{font-size:88px;color:var(--laurel)} h2{font-size:62px;color:var(--sub);font-weight:700;margin-top:22px}
.dark h1{color:#fff}.dark h2{color:var(--pepper)}
.decor{position:absolute;z-index:1}
.disc{position:absolute;border-radius:50%;z-index:0}
.tray{filter:drop-shadow(0 26px 22px rgba(30,48,36,.32)) drop-shadow(0 5px 6px rgba(30,48,36,.22))}
.row{display:flex;align-items:center;gap:40px}
.ka{font-size:38px;font-weight:700;line-height:1.2;color:var(--laurel)}
.ru{font-size:32px;font-weight:500;line-height:1.25;color:var(--sub);margin-top:8px}
.chips{display:flex;gap:12px;margin-top:20px}
.chip{border-radius:999px;padding:10px 22px;font-size:30px;font-weight:800;font-stretch:85%;white-space:nowrap;background:var(--pepper);color:var(--ink)}
.chip.g{background:var(--laurel);color:#fff}
.card{background:var(--paper);border-radius:36px;box-shadow:0 18px 40px -20px rgba(30,48,36,.4)}
.site{position:absolute;left:84px;bottom:272px;z-index:3;font-size:34px;font-weight:700;color:var(--laurel);display:flex;align-items:center;gap:18px}
.dark .site,.photo .site{color:#fff}
.crest{width:52px;height:64px;background:currentColor;-webkit-mask:url('%IMG%/logo-white.png') center/contain no-repeat;mask:url('%IMG%/logo-white.png') center/contain no-repeat}
.photo .shade{position:absolute;inset:0;background:linear-gradient(180deg,rgba(12,30,22,.25) 0%,rgba(12,30,22,.05) 35%,rgba(12,30,22,.82) 68%,rgba(12,30,22,.94) 100%);z-index:1}
.photo>img.full{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
.photo h1{color:#fff}.photo h2{color:var(--pepper)}
""".replace('%IMG%', IMG)

FONTS = ("<link href='https://fonts.googleapis.com/css2?family=Noto+Sans:wdth,wght@62.5..100,400..900"
         "&family=Noto+Sans+Georgian:wdth,wght@62.5..100,400..900&display=block' rel='stylesheet'>")


def page(body, cls='', extra=''):
    return f"<!doctype html><html><head><meta charset='utf-8'>{FONTS}<style>{CSS}{extra}</style></head><body class='{cls}'>{body}</body></html>"


# ---------- covers: one laurel field, pepper-yellow drawing, sage details ----------
P, S, L = '#f3b52a', '#e9efe6', '#183a2c'
ICONS = {
    # plate, fork and knife: still readable at 60 px
    'menu': f"""<circle cx='100' cy='100' r='52' fill='{P}'/><circle cx='100' cy='100' r='34' fill='none' stroke='{L}' stroke-width='6'/>
      <path d='M14 34 V74 A16 16 0 0 0 23 88 V158 A7 7 0 0 0 37 158 V88 A16 16 0 0 0 46 74 V34' fill='{S}'/><g stroke='{L}' stroke-width='5' stroke-linecap='round'><path d='M24.500 32 V66'/><path d='M35.500 32 V66'/></g>
      <path d='M163 158 V36 C182 44 188 70 186 104 H177 V158 A7 7 0 0 1 163 158Z' fill='{S}'/>""",
    'prices': f"""<text x='100' y='170' text-anchor='middle' font-family='Noto Sans Georgian' font-weight='800' font-size='205' fill='{P}'>₾</text>""",
    'order': f"""<rect x='48' y='12' width='104' height='176' rx='24' fill='{P}'/><rect x='60' y='34' width='80' height='132' rx='10' fill='{L}'/>
      <rect x='86' y='20' width='28' height='6' rx='3' fill='{L}'/><path d='M78 102 l16 17 l30 -36' fill='none' stroke='{S}' stroke-width='13' stroke-linecap='round' stroke-linejoin='round'/>""",
    # the day's protein / fat / carbs ring around a flame
    'calc': f"""<g fill='none' stroke-width='24' transform='rotate(-90 100 100)'><circle cx='100' cy='100' r='74' stroke='{P}' pathLength='100' stroke-dasharray='46 54'/>
      <circle cx='100' cy='100' r='74' stroke='{S}' pathLength='100' stroke-dasharray='27 73' stroke-dashoffset='-50'/><circle cx='100' cy='100' r='74' stroke='#7fa48d' pathLength='100' stroke-dasharray='15 85' stroke-dashoffset='-81'/></g>
      <path d='M102 56 C108 78 132 86 132 112 A32 32 0 0 1 68 112 C68 98 76 90 82 82 C84 92 88 96 93 97 C90 82 92 68 102 56Z' fill='{P}'/>""",
    'gyms': f"""<g transform='rotate(-28 100 100)'><rect x='50' y='89' width='100' height='22' rx='6' fill='{S}'/>
      <rect x='36' y='48' width='28' height='104' rx='11' fill='{P}'/><rect x='136' y='48' width='28' height='104' rx='11' fill='{P}'/>
      <rect x='12' y='66' width='20' height='68' rx='9' fill='{P}'/><rect x='168' y='66' width='20' height='68' rx='9' fill='{P}'/></g>""",
    'kitchen': f"""<g fill='none' stroke='{S}' stroke-width='10' stroke-linecap='round'><path d='M72 56 C62 44 82 36 72 22'/><path d='M100 56 C90 44 110 36 100 22'/><path d='M128 56 C118 44 138 36 128 22'/></g>
      <rect x='28' y='72' width='144' height='18' rx='9' fill='{P}'/><path d='M40 98 H160 V150 A28 28 0 0 1 132 178 H68 A28 28 0 0 1 40 150Z' fill='{P}'/>
      <rect x='10' y='108' width='24' height='18' rx='9' fill='{P}'/><rect x='166' y='108' width='24' height='18' rx='9' fill='{P}'/>""",
}


def cover(key):
    return page(f"<svg viewBox='0 0 200 200' style='position:absolute;left:210px;top:630px;width:660px;height:660px'>{ICONS[key]}</svg>", 'dark')


# ---------- stories ----------
def deco(name, style):
    return f"<img class='decor' src='{IMG}/decor/{name}.webp' style='{style}'>"


SITE = "<div class='site'><span class='crest'></span>fitnessfood.ge</div>"
EDGE = (deco('rosemary', 'right:-95px;top:-80px;width:210px;transform:rotate(24deg)')
        + deco('lemon', 'right:-80px;bottom:60px;width:250px;transform:rotate(-12deg)')
        + deco('spinach', 'left:-80px;bottom:-30px;width:270px'))


def tray(key, style):
    return f"<img class='tray' src='{IMG}/dishes/{key}.webp' style='{style}'>"


def dishes(ka, ru, items):
    rows = ''
    for i, (key, k, r, kcal, p) in enumerate(items):
        rows += (f"<div class='row' style='flex:1'>{tray(key, f'width:430px;flex:none;transform:rotate({(-4, 3, -2)[i]}deg)')}"
                 f"<div><div class='ka'>{k}</div><div class='ru'>{r}</div><div class='chips'><span class='chip'>{kcal} კკალ / ккал</span></div>"
                 f"<div class='chips' style='margin-top:10px'><span class='chip g'>ცილა / белок {p} გ</span></div></div></div>")
    return page(deco('chili', 'right:-40px;bottom:190px;width:240px;transform:rotate(-14deg)')
                + deco('rosemary', 'right:-95px;top:-80px;width:210px;transform:rotate(24deg)')
                + f"<div class='safe'><h1>{ka}</h1><h2 style='margin-top:10px'>{ru}</h2><div style='flex:1;display:flex;flex-direction:column;margin-top:24px'>{rows}</div></div>{SITE}")


def table(head, rows, hi=None):
    r = ''
    for i, cells in enumerate(rows):
        on = i == hi
        c = ''.join(f"<span class='num' style='font-size:{58 if j in (0, len(cells) - 1) else 34}px;flex:{1 if j else 1.1};text-align:{'left' if j == 0 else 'right' if j == len(cells) - 1 else 'center'};"
                    f"{'font-weight:600;font-stretch:90%;' if 0 < j < len(cells) - 1 else ''}'>{x}</span>" for j, x in enumerate(cells))
        r += f"<div style='display:flex;align-items:center;flex:1;padding:0 40px;border-radius:26px;background:{'var(--laurel);color:#fff' if on else 'var(--paper);color:var(--laurel)'}'>{c}</div>"
    return f"<div style='font-size:30px;font-weight:600;color:var(--sub);margin:34px 0 16px'>{head}</div><div style='flex:1;display:flex;flex-direction:column;gap:14px;margin-bottom:34px'>{r}</div>"


def step(n, ka, ru):
    return (f"<div class='card' style='flex:1;display:flex;align-items:center;gap:34px;padding:0 40px'>"
            f"<span class='num' style='flex:none;width:104px;height:104px;border-radius:50%;background:var(--pepper);display:grid;place-items:center;font-size:60px'>{n}</span>"
            f"<div><div class='ka' style='font-size:42px'>{ka}</div><div class='ru' style='font-size:34px'>{ru}</div></div></div>")


def steps(ka, ru, items, deco_html=EDGE, marks=None):
    body = ''.join(step(marks or i + 1, *x) for i, x in enumerate(items))
    return page(f"{deco_html}<div class='safe'><h1>{ka}</h1><h2>{ru}</h2><div style='flex:1;display:flex;flex-direction:column;gap:22px;margin:40px 0 34px'>{body}</div></div>{SITE}")


def photo(src, ka, ru, pos='center'):
    return page(f"<img class='full' src='{src}' style='object-position:{pos}'><div class='shade'></div>"
                f"<div class='safe' style='justify-content:flex-end;bottom:380px'><h1>{ka}</h1><h2>{ru}</h2></div>{SITE}", 'photo')


def gym(logo, name, ka, ru, pos='center'):
    return (f"<div class='card' style='flex:1;display:flex;align-items:center;gap:40px;padding:0 40px'><img src='{IMG}/{logo}' style='width:210px;height:210px;border-radius:40px;object-fit:cover;object-position:{pos}'>"
            f"<div><div class='num' style='font-size:56px;color:var(--laurel)'>{name}</div><div class='ka' style='font-size:34px;margin-top:14px'>{ka}</div><div class='ru'>{ru}</div></div></div>")


LEVELS = [(1000, 3, 42), (1250, 4, 49), (1500, 5, 53), (1800, 5, 56), (2200, 6, 61), (2500, 6, 63), (3000, 7, 77)]
SRC = HERE.as_uri()

def fb_cover():
    # Facebook shows 820x312 on a computer and crops the sides on a phone: text and logo stay in the middle 1280 px
    d = ''.join(f"<div style='position:absolute;left:{x}px;top:{y}px;z-index:1'>{tray(k, f'width:{w}px;transform:rotate({r}deg)')}</div>" for k, x, y, w, r in [
        ('bowl-trout', -60, -50, 330, -8), ('chicken-quesadilla', -90, 330, 380, 6), ('poke-chicken-teriyaki', 1400, -30, 380, 8), ('bowl-bbq-chicken', 1380, 300, 330, -6)])
    return page(d + "<div style='position:absolute;left:300px;right:300px;top:0;bottom:0;z-index:2;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center'>"
                "<span class='crest' style='width:92px;height:112px;color:var(--laurel);margin-bottom:20px'></span><h1 style='font-size:72px'>მთელი დღის კვება, უკვე მზად</h1><h2 style='font-size:50px;margin-top:12px'>Еда на весь день, уже готовая</h2>"
                "<div class='chips' style='margin-top:30px'><span class='chip'>1000–3000 კკალ / ккал</span><span class='chip g'>fitnessfood.ge</span></div></div>", '', 'html,body{width:1640px;height:624px}')


PAGES = {
    '../facebook-cover': fb_cover,
    'stories/1-menu-1': lambda: page(
        EDGE + "<div class='disc' style='width:980px;height:980px;left:50px;top:660px;background:#f1f5ee'></div>"
        "<div class='safe'><h1>63 კერძი, დათვლილი კალორიებით</h1><h2>63 блюда с&nbsp;посчитанными калориями</h2></div>"
        + ''.join(f"<div style='position:absolute;z-index:2;left:{x}px;top:{y}px'>{tray(k, f'width:{w}px;transform:rotate({r}deg)')}</div>" for k, x, y, w, r in [
            ('bowl-trout', 70, 700, 440, -6), ('poke-chicken-teriyaki', 530, 760, 480, 4), ('chicken-quesadilla', 60, 1120, 470, 4), ('bowl-bbq-chicken', 560, 1090, 430, -4)]) + SITE),
    'stories/1-menu-2': lambda: dishes('საუზმე', 'Завтрак', [
        ('omelet-tomato', 'ომლეტი პომიდორით', 'Омлет с томатами и овощами на пару', 275, 23),
        ('chicken-cutlets-puree', 'ქათმის კატლეტები პიურესა და ბოსტნეულით', 'Куриные котлеты с пюре и овощами', 392, 31),
        ('chicken-sandwich', 'სენდვიჩი ქათმით', 'Сэндвич с курицей', 253, 24)]),
    'stories/1-menu-3': lambda: dishes('სადილი', 'Обед', [
        ('fish-veg-crust-buckwheat', 'თევზი ბოსტნეულის „ქურქით“ და წიწიბურით', 'Рыба под овощной «шубой» с гречкой', 421, 34),
        ('beef-mushroom-stroganoff', 'საქონლის ხორცი სოკოთი', 'Говядина с грибами в стиле бефстроганов', 409, 31),
        ('baked-chicken-tomato-cream', 'ქათმის მკერდი ტომატ-ნაღების სოუსში', 'Грудка в томатно-сливочном соусе', 439, 38)]),
    'stories/1-menu-4': lambda: dishes('ვახშამი', 'Ужин', [
        ('bowl-bbq-chicken', 'ბოული BBQ ქათმით', 'Боул с курицей BBQ', 474, 40),
        ('poke-chicken-teriyaki', 'პოკე ქათმის ტერიაკით', 'Поке с курицей терияки', 500, 36),
        ('bowl-shrimp', 'ბოული კრევეტით', 'Боул с креветками', 336, 30)]),
    'stories/1-menu-5': lambda: dishes('წახემსება და დესერტი', 'Перекус и десерт', [
        ('chicken-quesadilla', 'კესადილია ქათმითა და პომიდვრით', 'Кесадилья с курицей и томатами', 400, 41),
        ('salad-olivier', 'დიეტური „ოლივიე“', 'Диетический «Оливье»', 235, 23),
        ('cheesecake', 'ჩიზქეიქი', 'Чизкейк', 278, 28)]),

    'stories/2-prices-1': lambda: page(
        EDGE + "<div class='safe'><h1>მთელი დღის კვება, უკვე მზად</h1><h2>Еда на весь день, уже&nbsp;готовая</h2></div>"
        "<div class='disc' style='z-index:2;width:600px;height:600px;left:84px;top:720px;background:var(--pepper);display:grid;place-content:center;text-align:center'>"
        "<div style='font-size:40px;font-weight:700'>დღეში / в день</div><div class='num' style='font-size:210px;line-height:1'>42</div><div class='num' style='font-size:64px'>GEL-დან / от</div></div>"
        f"<div style='position:absolute;z-index:3;right:40px;top:930px'>{tray('bowl-bbq-chicken', 'width:430px;transform:rotate(8deg)')}</div>"
        "<div style='position:absolute;z-index:3;left:84px;top:1400px;font-size:34px;font-weight:600;line-height:1.4;color:var(--sub)'>1000 კკალ, 30-დღიან შეკვეთაზე<br>1000 ккал при заказе на 30 дней</div>" + SITE),
    'stories/2-prices-2': lambda: page(
        "<div class='safe'><h1>ფასი დღეში</h1><h2 style='margin-top:10px'>Цена за день</h2>"
        + table('30-დღიან შეკვეთაზე / при заказе на 30 дней', [(f"{k} <small style='font-size:30px;font-weight:600'>კკალ</small>", f"{m} კვება / блюд{'а' if m < 5 else ''}", f"{p} GEL") for k, m, p in LEVELS], 3) + "</div>" + SITE),
    'stories/2-prices-3': lambda: page(
        deco('tomato', 'right:-70px;top:40px;width:210px') + "<div class='safe'><h1>რაც მეტი დღეა, მით იაფია</h1><h2>Чем дольше срок, тем дешевле день</h2>"
        + table('1800 კკალ, 5 კვება / 1800 ккал, 5 блюд', [(f"{d} <small style='font-size:34px;font-weight:600'>დღე / дн.</small>", s, f"{p} <small style='font-size:34px;font-weight:600'>GEL / დღე</small>") for d, s, p in [(2, '', 64), (7, '−5%', 61), (14, '−8%', 59), (30, '−12%', 56)]], 3) + "</div>" + SITE),

    'stories/3-order-1': lambda: steps('როგორ შევუკვეთო', 'Как заказать', [
        ('აირჩიე კალორია', 'Выберите калории, от 1000 до 3000'),
        ('აირჩიე ვადა', 'Выберите срок, от 2 до 30 дней'),
        ('შეცვალე კერძები', 'Замените то, что не любите'),
        ('მიიღე საღამოს', 'Получите вечером, в выбранный час')]),
    'stories/3-order-2': lambda: page(
        deco('rosemary', 'right:-95px;top:-80px;width:210px;transform:rotate(24deg)') + "<div class='safe'><h1>მიტანა 20:00–23:00</h1><h2>Доставка 20:00–23:00</h2>"
        "<div style='display:flex;flex-direction:column;gap:18px;margin:44px 0 30px;flex:1'>"
        + ''.join(f"<div class='card' style='flex:1;display:flex;align-items:center;justify-content:space-between;gap:24px;padding:0 40px'><div><div class='ka'>{k}</div><div class='ru'>{r}</div></div><span class='chip' style='font-size:34px;{st}'>{p}</span></div>" for k, r, p, st in [
            ('ძველი ბათუმი და ცენტრი', 'Старый Батуми и центр', 'უფასო / 0 GEL', ''), ('ახალი ბათუმი', 'Новый Батуми', 'უფასო / 0 GEL', ''),
            ('მახინჯაური', 'Махинджаури', '5 GEL / დღე', 'background:var(--sage)'), ('გონიო, კვარიათი, სარფი', 'Гонио, Квариати, Сарпи', '7 GEL / დღე', 'background:var(--sage)')])
        + "</div><div class='ka' style='font-size:34px;margin-bottom:34px'>დღეს შეუკვეთე, ზეგ მოგიტანთ<div class='ru'>Закажите сегодня, привезём послезавтра</div></div></div>" + SITE),
    'stories/3-order-3': lambda: steps('როგორ გადავიხადო', 'Как оплатить', [
        ('ბარათით ონლაინ', 'Картой онлайн'), ('საბანკო გადარიცხვით', 'Банковским переводом'), ('ნაღდი ფულით დარბაზში', 'Наличными в зале-партнёре')], marks='✓'),

    'stories/4-calc-1': lambda: page(
        "<div class='safe'><h1>რამდენი კალორია გჭირდება?</h1><h2>Сколько калорий вам&nbsp;нужно?</h2></div>"
        f"<svg viewBox='0 0 200 200' style='position:absolute;left:270px;top:730px;width:540px'>{ICONS['calc']}</svg>"
        "<div style='position:absolute;left:84px;right:84px;top:1330px;font-size:40px;font-weight:600;line-height:1.35;color:#fff'>უპასუხე ექვს კითხვას და ნორმას გამოვითვლით<div style='color:#a9bdb0;font-weight:500;margin-top:12px'>Ответьте на шесть вопросов, и&nbsp;мы рассчитаем норму</div></div>" + SITE, 'dark'),
    'stories/4-calc-2': lambda: steps('ექვსი კითხვა საიტზე', 'Шесть вопросов на сайте', [
        ('სქესი, ასაკი, სიმაღლე, წონა', 'Пол, возраст, рост, вес'), ('აქტიურობა და მიზანი', 'Активность и цель'), ('კალორია და შენი რაციონი', 'Калории и подходящий рацион')]),

    'stories/5-gyms-1': lambda: page(
        deco('rosemary', 'right:-95px;top:-80px;width:210px;transform:rotate(24deg)') + "<div class='safe'><h1>პარტნიორი დარბაზები</h1><h2>Залы-партнёры</h2><div style='flex:1;display:flex;flex-direction:column;gap:24px;margin:44px 0 34px'>"
        + gym('points/mega.jpg', 'Mega Gym', 'კაჩინსკების 5ბ', 'ул. Качинских, 5Б') + gym('points/fitness-academy.png', 'Fitness Academy', 'ფიროსმანის 18', 'ул. Пиросмани, 18')
        + gym('gyms/gym-5-batumi-boxing-academy.webp', 'BBA', 'კაჩინსკების 1', 'ул. Качинских, 1', '50% 20%') + "</div></div>" + SITE),
    'stories/5-gyms-2': lambda: steps('ნაღდით გადახდა დარბაზში', 'Оплата наличными в зале', [
        ('საიტზე აირჩიე „ნაღდით დარბაზში“', 'На сайте выберите «Наличными в фитнес-зале»'), ('მიიღე 6-ნიშნა კოდი', 'Получите код из 6 знаков'), ('აჩვენე კოდი და გადაიხადე', 'Назовите код в зале и оплатите')]),

    'stories/6-kitchen-1': lambda: photo(f'{SRC}/img/kitchen-1.jpg', 'ვამზადებთ ჩვენს სამზარეულოში', 'Готовим на своей кухне в&nbsp;Батуми'),
    'stories/6-kitchen-2': lambda: photo(f'{SRC}/img/kitchen-2.jpg', 'თავად ვჭრით, ვხარშავთ და ვფუთავთ', 'Сами режем, варим и&nbsp;упаковываем'),
    # the lid is lifted into the upper half so the label stays readable above the text
    'stories/6-kitchen-3': lambda: page(
        f"<img src='{SRC}/img/kitchen-3.jpg' style='position:absolute;left:0;top:-380px;width:1080px'>"
        "<div style='position:absolute;inset:0;background:linear-gradient(180deg,rgba(24,58,44,0) 48%,#183a2c 63%)'></div>"
        f"<div class='safe' style='justify-content:flex-end;bottom:380px'><h1>კალორია და ცილა თავსახურზე წერია</h1><h2>Калории и белки написаны на крышке</h2></div>{SITE}", 'dark'),
}
for i, k in enumerate(ICONS):
    PAGES[f'covers/{i + 1}-{k}'] = (lambda k=k: cover(k))


def render(name, html, size='1080,1920'):
    out = OUT / f'{name}.png'
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
        f = pathlib.Path(t) / 'p.html'
        f.write_text(html, encoding='utf-8')
        subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--allow-file-access-from-files', f'--user-data-dir={t}/u',
                        f'--window-size={size}', '--force-device-scale-factor=1', '--virtual-time-budget=8000', f'--screenshot={out}', f.as_uri()],
                       check=True, capture_output=True, timeout=90)
    print(name, out.stat().st_size)


if __name__ == '__main__':
    want = sys.argv[1] if len(sys.argv) > 1 else ''
    for n, fn in PAGES.items():
        if want in n:
            render(n, fn(), '1640,624' if 'facebook' in n else '1080,1920')

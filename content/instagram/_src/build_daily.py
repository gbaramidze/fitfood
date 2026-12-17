"""Daily stories: a dish from the menu (09:00) and 'this or that' / protein fact (13:00). Macros: fitnessfood.ge, 2026-12-15.
Run:  python content/instagram/_src/build_daily.py [name-filter]"""
import sys
import build as b
from build import page, tray, deco, SITE

b.OUT = b.HERE.parent / 'daily'
(b.OUT / 'dish').mkdir(parents=True, exist_ok=True)
(b.OUT / 'ask').mkdir(exist_ok=True)

# key: Georgian, Russian, kcal, protein, fat, carbs
D = {
    'omelet-tomato': ('ომლეტი პომიდორით', 'Омлет с томатами и овощами', 275, 23, 9, 26),
    'bowl-bbq-chicken': ('ბოული BBQ ქათმით', 'Боул с курицей BBQ', 474, 40, 10, 56),
    'chicken-salad': ('სალათი ქათმით', 'Салат с курицей', 250, 27, 6, 22),
    'lazy-tolma-turkey': ('ზარმაცი თოლმა ინდაურით', 'Ленивая толма с индейкой', 410, 31, 10, 49),
    'tuna-sandwich': ('სენდვიჩი თინუსით', 'Сэндвич с тунцом', 340, 40, 8, 27),
    'bowl-shrimp': ('ბოული კრევეტით', 'Боул с креветками', 336, 30, 8, 36),
    'cheesecake': ('ჩიზქეიქი', 'Чизкейк', 278, 28, 6, 28),
    'fish-veg-crust-buckwheat': ('თევზი ბოსტნეულის „ქურქით“', 'Рыба под овощной «шубой»', 421, 34, 9, 51),
    'chicken-burger': ('ბურგერი ქათმით', 'Бургер с курицей', 365, 28, 9, 43),
    'mushroom-cream-soup': ('სოკოს კრემ-სუპი', 'Грибной крем-суп', 457, 37, 13, 48),
    'poke-chicken-teriyaki': ('პოკე ქათმის ტერიაკით', 'Поке с курицей терияки', 500, 36, 13, 62),
    'chicken-cutlets-puree': ('ქათმის კატლეტები პიურეთი', 'Куриные котлеты с пюре', 392, 31, 8, 49),
    'chicken-quesadilla': ('კესადილია ქათმით', 'Кесадилья с курицей', 400, 41, 11.5, 33),
    'meatballs-puree': ('მითბოლები პიურეთი', 'Митболы с пюре', 476, 37, 12, 55),
    'bowl-trout': ('ბოული კალმახით', 'Боул с форелью и авокадо', 414, 21, 14, 51),
    'chicken-zharkoe': ('ქათამი კარტოფილით', 'Жаркое из курицы', 420, 32, 8, 55),
    'salad-olivier': ('დიეტური „ოლივიე“', 'Диетический «Оливье»', 235, 23, 7, 20),
    'crepe-chicken-mushroom': ('ბლინი ქათმითა და სოკოთი', 'Блин с курицей и грибами', 195, 23, 7, 10),
    'turkey-hedgehogs': ('ინდაურის „ზღარბები“ სოუსში', 'Ёжики из индейки в соусе', 341, 35, 5, 39),
    'chicken-meatballs-spaghetti': ('ქათმის ტეფტელები სპაგეტით', 'Тефтели со спагетти', 444, 30, 9, 61),
    'beef-mushroom-stroganoff': ('საქონლის ხორცი სოკოთი', 'Говядина с грибами', 409, 31, 9, 51),
    'braised-cabbage-turkey': ('მოშუშული კომბოსტო ინდაურით', 'Тушёная капуста с индейкой', 337, 34, 9, 30),
    'crepes-banana': ('ბლინები ბანანით', 'Блины с бананом', 201, 11, 5, 28),
    'salad-stolichny': ('„სტოლიჩნის“ სალათი', 'Салат «Столичный»', 248, 24, 8, 20),
}
DISH_ORDER = list(D)[:22]
PAIRS = [('chicken-burger', 'tuna-sandwich'), ('poke-chicken-teriyaki', 'bowl-bbq-chicken'), ('cheesecake', 'crepes-banana'), ('omelet-tomato', 'chicken-cutlets-puree'),
         ('mushroom-cream-soup', 'chicken-quesadilla'), ('bowl-shrimp', 'bowl-trout'), ('salad-olivier', 'salad-stolichny'), ('lazy-tolma-turkey', 'chicken-zharkoe'),
         ('chicken-meatballs-spaghetti', 'beef-mushroom-stroganoff'), ('turkey-hedgehogs', 'meatballs-puree')]
FACTS = ['cheesecake', 'tuna-sandwich', 'chicken-quesadilla', 'crepe-chicken-mushroom', 'chicken-salad', 'chicken-burger', 'turkey-hedgehogs', 'bowl-shrimp', 'braised-cabbage-turkey', 'salad-olivier']
n = lambda x: str(x).replace('.', ',')


def dish(key, i):
    ka, ru, k, p, f, c = D[key]
    macro = ''.join(f"<div class='card' style='flex:1;text-align:center;padding:24px 0 20px;border-radius:30px'><div class='num' style='font-size:66px;color:var(--laurel)'>{n(v)} გ</div><div style='font-size:27px;font-weight:600;color:var(--sub)'>{a}<br>{r}</div></div>"
                    for v, a, r in [(p, 'ცილა', 'белки'), (f, 'ცხიმი', 'жиры'), (c, 'ნახშირწყალი', 'углеводы')])
    r = (-6, 5, -4, 7)[i % 4]
    side = [('lemon', 'right:-80px;top:560px;width:240px'), ('tomato', 'left:-80px;top:600px;width:220px'), ('cucumber', 'right:-70px;top:600px;width:220px'), ('bellpepper', 'left:-90px;top:560px;width:240px')][i % 4]
    return page("<div class='disc' style='width:900px;height:900px;left:90px;top:480px;background:#f1f5ee'></div>" + deco(*side)
                + deco('rosemary', 'right:-95px;top:-80px;width:210px;transform:rotate(24deg)')
                + f"<div class='safe'><div style='font-size:36px;font-weight:700;color:var(--sub);margin-bottom:14px'>ჩვენი მენიუდან / Из нашего меню</div><h1 style='font-size:{88 if len(ka) < 21 else 66}px;white-space:nowrap'>{ka}</h1><h2 style='margin-top:12px'>{ru}</h2></div>"
                f"<div style='position:absolute;z-index:2;left:150px;top:600px;width:780px;height:640px;display:grid;place-items:center'>{tray(key, f'width:760px;transform:rotate({r}deg)')}</div>"
                f"<div style='position:absolute;z-index:4;right:80px;top:1130px;width:230px;height:230px;border-radius:50%;background:var(--pepper);display:grid;place-content:center;text-align:center'><div class='num' style='font-size:92px;line-height:.95'>{k}</div><div style='font-size:28px;font-weight:700'>კკალ / ккал</div></div>"
                f"<div style='position:absolute;z-index:3;left:84px;right:84px;top:1385px;display:flex;gap:18px'>{macro}</div>" + SITE.replace("class='site'", "class='site' style='bottom:250px'"))


def pair(x, y):
    def half(key, no, top):
        ka, ru, k, p, *_ = D[key]
        t = f"<div style='flex:none;width:500px'>{tray(key, f'width:500px;transform:rotate({(-5, 5)[no - 1]}deg)')}</div>"
        txt = (f"<div style='flex:1'><span class='num' style='width:96px;height:96px;border-radius:50%;background:var(--pepper);color:var(--ink);display:grid;place-items:center;font-size:60px'>{no}</span>"
               f"<div style='font-size:42px;font-weight:700;line-height:1.2;margin-top:20px;color:{'var(--laurel)' if no == 1 else '#fff'}'>{ka}</div><div style='font-size:34px;line-height:1.25;margin-top:8px;color:{'var(--sub)' if no == 1 else '#a9bdb0'}'>{ru}</div>"
               f"<div style='font-size:32px;font-weight:700;margin-top:14px;color:{'var(--laurel)' if no == 1 else 'var(--pepper)'}'>{k} კკალ, {p} გ ცილა</div></div>")
        return f"<div style='position:absolute;left:60px;right:60px;top:{top}px;height:440px;display:flex;align-items:center;gap:44px;z-index:3'>{t + txt if no == 1 else txt + t}</div>"
    return page("<div style='position:absolute;left:0;right:0;top:1010px;bottom:0;background:var(--laurel)'></div>" + deco('rosemary', 'right:-95px;top:-80px;width:210px;transform:rotate(24deg)')
                + "<div class='safe' style='bottom:auto'><h1>რომელს აირჩევ?</h1><h2 style='margin-top:10px'>Что выберете?</h2></div>" + half(x, 1, 520) + half(y, 2, 1060)
                + "<div style='position:absolute;z-index:3;left:84px;right:84px;top:1535px;font-size:36px;font-weight:700;color:#fff;line-height:1.3'>გვიპასუხე: 1 თუ 2<div style='font-weight:500;color:#a9bdb0;font-size:33px'>Ответьте на сторис: 1 или 2</div></div>")


def fact(key, i):
    ka, ru, k, p, *_ = D[key]
    return page(f"<div class='safe'><div class='num' style='font-size:330px;line-height:.86;color:var(--pepper)'>{p} <span style='font-size:150px'>გ</span></div><h1 style='margin-top:26px'>ცილა ერთ კერძში</h1><h2 style='color:#a9bdb0;margin-top:10px'>белка в одном блюде</h2></div>"
                f"<div style='position:absolute;z-index:2;left:140px;top:860px;width:800px;height:480px;display:grid;place-items:center'>{tray(key, f'width:{640 if key in HI else 760}px;transform:rotate({(-5, 4)[i % 2]}deg);filter:drop-shadow(0 30px 30px rgba(0,0,0,.5))')}</div>"
                f"<div style='position:absolute;z-index:3;left:84px;right:84px;top:1400px;display:flex;align-items:center;justify-content:space-between;gap:30px'><div><div style='font-size:44px;font-weight:700;color:#fff;line-height:1.2'>{ka}</div><div style='font-size:36px;color:#a9bdb0;margin-top:6px'>{ru}</div></div><span class='chip' style='font-size:38px'>{k} კკალ / ккал</span></div>" + SITE, 'dark')


HI = {'omelet-tomato', 'bowl-bbq-chicken', 'bowl-shrimp', 'turkey-hedgehogs', 'crepes-banana', 'fish-veg-crust-buckwheat', 'bowl-trout', 'mushroom-cream-soup', 'chicken-cutlets-puree', 'chicken-meatballs-spaghetti'}
PAGES = {f'dish/{i + 1:02d}-{k}': (lambda k=k, i=i: dish(k, i)) for i, k in enumerate(DISH_ORDER)}
PAGES |= {f'ask/pair-{i + 1:02d}': (lambda x=x: pair(*x)) for i, x in enumerate(PAIRS)}
PAGES |= {f'ask/fact-{i + 1:02d}': (lambda k=k, i=i: fact(k, i)) for i, k in enumerate(FACTS)}
PAGES['ask/new-year'] = lambda: page(
    "<div class='safe' style='align-items:center;text-align:center;justify-content:center'><span class='crest' style='width:190px;height:232px;color:var(--pepper);margin-bottom:60px'></span><h1 style='font-size:110px'>გილოცავთ ახალ წელს!</h1><h2 style='font-size:76px'>С Новым годом!</h2></div>"
    + deco('rosemary', 'left:-40px;top:120px;width:300px;transform:rotate(-40deg)') + deco('rosemary', 'right:-40px;top:120px;width:300px;transform:rotate(40deg)')
    + deco('tomato', 'left:120px;top:1480px;width:170px') + deco('lemon', 'right:110px;top:1460px;width:200px') + deco('bellpepper', 'left:440px;top:1520px;width:190px'), 'dark')

if __name__ == '__main__':
    want = sys.argv[1] if len(sys.argv) > 1 else ''
    for name, fn in PAGES.items():
        if want in name:
            b.render(name, fn())

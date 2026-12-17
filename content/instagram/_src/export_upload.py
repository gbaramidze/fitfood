"""Upload copies for Business Suite: pictures as JPEG, videos under 9 MB. Goes to content/instagram/upload (same names)."""
import json, pathlib, subprocess
from PIL import Image
IG = pathlib.Path(__file__).resolve().parents[1]; UP = IG / 'upload'
days = json.loads((IG / 'calendar.json').read_text(encoding='utf-8'))
files = {s[1] for d in days for s in d['stories']} | {d['post']['file'] for d in days if d['post']} | {p.relative_to(IG).as_posix() for p in (IG / 'highlights').glob('*/*.png')} | {'facebook-cover.png'}
for f in sorted(files):
    src, dst = IG / f, (UP / f).with_suffix('.mp4' if f.endswith('mp4') else '.jpg')
    dst.parent.mkdir(parents=True, exist_ok=True)
    if f.endswith('png'):
        Image.open(src).convert('RGB').save(dst, 'JPEG', quality=93, subsampling=0)
    else:
        d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(src)], capture_output=True, text=True).stdout)
        if src.stat().st_size < 9e6:
            dst.write_bytes(src.read_bytes()); continue
        rate = int(8.6e6 * 8 / d - 130e3)
        for n in (1, 2):
            subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), '-c:v', 'libx264', '-preset', 'slow', '-b:v', str(rate), '-maxrate', str(rate * 2), '-bufsize', str(rate * 3), '-pass', str(n), '-passlogfile', str(UP / 'pass'), '-pix_fmt', 'yuv420p',
                            *(['-an', '-f', 'null', '-'] if n == 1 else ['-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', str(dst)])], check=True)
        r = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(dst), '-i', str(src), '-lavfi', 'ssim', '-f', 'null', '-'], capture_output=True, text=True).stderr
        print(f, round(src.stat().st_size / 1e6, 1), '->', round(dst.stat().st_size / 1e6, 1), 'MB', r.split('All:')[-1][:6])
[p.unlink() for p in UP.glob('pass*')]
print(len(files), 'files,', max(p.stat().st_size for p in UP.rglob('*.*')) / 1e6, 'MB max')

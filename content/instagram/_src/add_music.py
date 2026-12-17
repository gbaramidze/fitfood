"""Puts the licensed music bed under the reels that had none. The picture is copied untouched; results go to content/instagram/reels.
Bed: 12 dB under the voice, fades in and out, whole mix at -14 LUFS."""
import pathlib, re, subprocess, shutil
HERE = pathlib.Path(__file__).resolve().parent
SRC, OUT, MUSIC = HERE.parents[1], HERE.parent / 'reels', HERE / 'music/lofi-sunny-cafe.mp3'
OUT.mkdir(exist_ok=True)
NEED = {'gyms-victoria': 0, 'day-1800-sergey': 12, 'no-fish-victoria': 24, 'calculator-fuad': 36, 'evening-stanislav': 48, 'eat-less-victoria': 60, '1000-vs-3000-nikolay': 72, '80-percent-artem': 84, 'day-two-meme': 20}
READY = ['pay-at-gym', '2-days-vs-month']

def lufs(args):
    r = subprocess.run(['ffmpeg', '-hide_banner', *args, '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8').stderr
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', r)[-1])

for n, at in NEED.items():
    src = SRC / f'fitfood-{n}.mp4'
    d = float(subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(src)], capture_output=True, text=True).stdout)
    m_in = ['-ss', str(at), '-t', str(d), '-i', str(MUSIC)]
    music, meme = lufs([*m_in, '-af', 'ebur128']), n.endswith('meme')
    voice = None if meme else lufs(['-i', str(src), '-af', 'ebur128', '-vn'])
    bed = f"[1:a]volume={(-14 if meme else voice - 12) - music:.2f}dB,afade=t=in:d=0.4,afade=t=out:st={d - 1.2:.2f}:d=1.2,aresample=48000[b]"
    mix = bed + (';[b]anull[m]' if meme else ';[0:a]aresample=48000,apad[v];[v][b]amix=inputs=2:normalize=0:duration=shortest[m]')
    g = -14 - lufs(['-i', str(src), *m_in, '-filter_complex', mix + ';[m]ebur128[o]', '-map', '[o]'])
    out = OUT / src.name
    subprocess.run(['ffmpeg', '-v', 'error', '-y', '-i', str(src), *m_in, '-filter_complex', f'{mix};[m]volume={g:.2f}dB,alimiter=limit=0.84:level=false[o]', '-map', '0:v', '-map', '[o]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '192k', '-t', str(d), '-movflags', '+faststart', str(out)], check=True)
    gaps = subprocess.run(['ffmpeg', '-hide_banner', '-i', str(out), '-af', 'silencedetect=noise=-42dB:d=0.2', '-f', 'null', '-'], capture_output=True, text=True, encoding='utf-8').stderr
    print(n, f'voice {voice} final {lufs(["-i", str(out), "-af", "ebur128", "-vn"])}', 'gaps', re.findall(r'silence_start: ([\d.-]+)', gaps), 'dur', round(d, 1))
for n in READY:
    shutil.copy2(SRC / f'fitfood-{n}.mp4', OUT)

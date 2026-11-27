"""Awakenz audio from the ElevenLabs API (SFX + boss voice).

Reads ELEVENLABS_API_KEY from %USERPROFILE%/.elevenlabs/key.env at run time; never prints it.
Raw takes go to a scratch dir outside the repo; finals go to assets/audio/ (needs ffmpeg with libvorbis).

  python audio_eleven.py probe                      # models + plan tier
  python audio_eleven.py sfx <scratch> [cue ...]    # generate SFX takes (skips takes already on disk)
  python audio_eleven.py design <scratch> <round>   # voice design previews
  python audio_eleven.py save-voice <generated_voice_id> <description>
  TAKE=n SPEED=x python audio_eleven.py vo <scratch> <voice_id> [id ...]
  python audio_eleven.py master <in> <out> <sfx|vo> [trim_s]  # trim, fade, gain + limiter, mono ogg
  python audio_eleven.py check <file ...>           # LUFS, true peak, lead silence, length, size
vo_rise.ogg: take 1 with the mid pause cut by hand (ffmpeg command in docs/assets.md, "Boss voice").
"""
import base64
import json
import os
import re
import subprocess
import sys
import urllib.error
import urllib.request
from pathlib import Path

API = 'https://api.elevenlabs.io'
REPO = Path(__file__).resolve().parents[2]
AUDIO = REPO / 'assets' / 'audio'

SFX_MODEL = 'eleven_text_to_sound_v3'
TTS_MODEL = 'eleven_v4'
DESIGN_MODEL = 'eleven_ttv_v3'
TAKES = int(os.environ.get('TAKES', '3'))  # budget: at most 4 takes per SFX cue

# cue: (seconds, prompt). Physical description: material, size, distance, envelope.
SFX = {
    'sfx_hit': (1.0, 'A heavy steel slab slams into a thick iron plate at close range: one hard blunt impact, low thud with a short metallic ring that decays within a second, no music.'),
    'sfx_boss_hit': (1.4, 'A sledgehammer-sized steel strike crunches into a cracked glass and metal power core, close: deep crunching impact followed by a crackling electrical discharge that fizzles out, no music.'),
    # take 4 tried 'a clean tonal electric hum that starts quiet and low and rises steadily ...': came back near silent
    'sfx_charge': (2.0, 'A large electrical capacitor bank charging up: a low steady electric hum that rises smoothly in pitch and intensity over two seconds, ending at a bright tense whine, no impact, no music.'),
    'sfx_shield_break': (1.6, 'A large dome of crackling electrical energy shatters: a sharp crack, a burst of tinkling glassy fragments and a falling electric zap, then a low boom fading out, no music.'),
    'sfx_steam_warn': (0.7, 'High-pressure steam building up inside a thick metal pipe: a short hiss that rises quickly in pitch and pressure, cut off at its peak, no music.'),
    'sfx_steam': (2.0, 'A big industrial steam valve blasts open at close range: loud roaring high-pressure white-noise hiss for two seconds that tapers off at the end, no music.'),
    'sfx_rumble': (1.5, 'A giant steel machine several storeys tall shudders: deep low rumble with heavy metal plates rattling and groaning, swelling then settling, no music.'),
    'sfx_arm_sweep': (1.2, 'A huge steel arm the size of a bus swings past at speed: a deep heavy air whoosh passing left to right with a faint metal creak, no impact, no music.'),
    'sfx_vent_break': (1.4, 'A thick steel vent grille bursts outward under pressure: violent metal snap, bolts popping, steel shrapnel scattering and clattering on a metal floor, a short burst of steam, no music.'),
    'sfx_victory': (3.0, 'A colossal steel machine powering down: electric hum and servos winding down in pitch, slowing to silence, then one final very heavy deep metal clang that rings out, no music.'),
    'sfx_transform': (5.0, 'A giant steel robot slowly rises to one knee: heavy hydraulic servos whirring, deep metal groaning and creaking under strain, large plates shifting and locking into place with heavy clunks, no music.'),
    'sfx_arc_fire': (0.5, 'A compact energy gauntlet fires one bolt of electricity, close: a sharp bright electric snap with a short rising zap and a quick crackling tail, punchy, no music.'),
    'sfx_arc_hit': (0.6, 'A bolt of electricity strikes a thick armored glass power core: a crisp sizzling impact with a short glassy crackle and a small electric pop, no music.'),
    'sfx_step_metal': (0.6, 'One heavy boot footstep on a thick steel deck plate, close: a dull solid thud with a faint low metallic ring, no music.'),
}

VOICE_DESC = ('An ancient colossal machine speaking: a very deep, slow, calm and resonant male-register voice with a '
              'slight metallic grain, measured and fatalistic, never shouting, studio quality.')
DESIGN_TEXT = ('You woke me. It was always coming. You found the seam, so did the others. '
               'Everything climbs before it falls. So the count ends. Well done.')

LINES = {
    'intro': 'You woke me. It was always coming.',
    'shield': 'You found the seam. So did the others.',
    'hit_1': 'Noted.',
    'hit_2': 'It changes nothing.',
    'rise': 'Then climb. Everything climbs before it falls.',
    'death_1': 'Down again.',
    'death_2': 'The floor keeps everyone.',
    'death_3': 'Rest. I can wait.',
    'shoulder': 'Closer. As if closer matters.',
    'final': 'Go on. I counted to this.',
    'defeat': 'So the count ends. Well done.',
}


def key() -> str:
    path = Path(os.environ['USERPROFILE']) / '.elevenlabs' / 'key.env'
    for line in path.read_text(encoding='utf-8').splitlines():
        if line.strip().startswith('ELEVENLABS_API_KEY='):
            return line.split('=', 1)[1].strip().strip('"\'')
    sys.exit('ELEVENLABS_API_KEY line not found in key file')


def call(method: str, path: str, body=None, raw=False):
    data = json.dumps(body).encode() if body is not None else None
    req = urllib.request.Request(API + path, data=data, method=method,
                                 headers={'xi-api-key': key(), 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=180) as r:
            out = r.read()
            return out if raw else json.loads(out)
    except urllib.error.HTTPError as e:
        # body only (never request headers): ElevenLabs error bodies carry a status message, not the key
        sys.exit(f'HTTP {e.code} on {method} {path}: {e.read()[:400].decode(errors="replace")}')


def probe():
    for m in call('GET', '/v1/models'):
        print(m['model_id'], '|', m.get('name'), '| tts' if m.get('can_do_text_to_speech') else '')
    s = call('GET', '/v1/user/subscription')
    print('tier:', s.get('tier'), '| used', s.get('character_count'), 'of', s.get('character_limit'))


def sfx(scratch: Path, cues):
    scratch.mkdir(parents=True, exist_ok=True)
    for cue in cues or SFX:
        dur, prompt = SFX[cue]
        for i in range(1, TAKES + 1):
            out = scratch / f'{cue}_t{i}.mp3'
            if out.exists():
                continue
            print('gen', out.name)
            audio = call('POST', '/v1/sound-generation?output_format=mp3_44100_192',
                         {'text': prompt, 'duration_seconds': dur, 'prompt_influence': 0.5, 'model_id': SFX_MODEL}, raw=True)
            out.write_bytes(audio)


def design(scratch: Path, rnd: str):
    scratch.mkdir(parents=True, exist_ok=True)
    r = call('POST', '/v1/text-to-voice/design?output_format=mp3_44100_192',
             {'voice_description': VOICE_DESC, 'model_id': DESIGN_MODEL, 'text': DESIGN_TEXT})
    for i, p in enumerate(r['previews'], 1):
        f = scratch / f'design_r{rnd}_{i}.mp3'
        f.write_bytes(base64.b64decode(p['audio_base_64']))
        print(f.name, p['generated_voice_id'])


def save_voice(gid: str, desc: str):
    r = call('POST', '/v1/text-to-voice', {'voice_name': 'Awakenz Titan', 'voice_description': desc, 'generated_voice_id': gid})
    print('voice_id', r['voice_id'])


def vo(scratch: Path, voice: str, ids, take: int = 1, speed: float = 1.0):
    scratch.mkdir(parents=True, exist_ok=True)
    for lid in ids or LINES:
        out = scratch / f'vo_{lid}_t{take}.mp3'
        if out.exists():
            continue
        print('gen', out.name)
        body = {'text': LINES[lid], 'model_id': TTS_MODEL,
                'voice_settings': {'stability': 0.5, 'similarity_boost': 0.75, 'speed': speed}}
        out.write_bytes(call('POST', f'/v1/text-to-speech/{voice}?output_format=mp3_44100_128', body, raw=True))


def ff(*args) -> str:
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *args], capture_output=True, text=True).stderr


def lead_ms(path: Path, thresh_db=-40, af='anull') -> float:
    # time to first sample above thresh (dBFS); af='areverse' gives the trailing silence
    raw = subprocess.run(['ffmpeg', '-v', 'error', '-i', str(path), '-af', af, '-ac', '1', '-ar', '44100', '-f', 's16le', '-'],
                         capture_output=True).stdout
    lim = 32768 * 10 ** (thresh_db / 20)
    for i in range(0, len(raw) // 2):
        if abs(int.from_bytes(raw[2 * i:2 * i + 2], 'little', signed=True)) > lim:
            return i / 44.1
    return -1


def duration(path: Path) -> float:
    h, m, s = re.search(r'Duration: (\d+):(\d+):([\d.]+)', ff('-i', str(path))).groups()
    return int(h) * 3600 + int(m) * 60 + float(s)


def master(src: Path, dst: Path, kind: str, trim: float = 0.0):
    lufs = -17 if kind == 'sfx' else -16
    start = max(0.0, lead_ms(src) / 1000 + trim - 0.003)
    dur = duration(src) - start
    if kind == 'vo':  # drop trailing silence, keep 120 ms of room for the echo tail
        dur -= max(0.0, lead_ms(src, af='areverse') / 1000 - 0.12)
    fade = min(0.25, dur * 0.2)
    chain = [f'atrim=start={start:.4f}', 'asetpts=PTS-STARTPTS', 'afade=t=in:d=0.003',
             f'afade=t=out:st={dur - fade:.3f}:d={fade:.3f}']
    if kind == 'vo':
        # low shelf for weight, short metallic slapback for the machine grain; words stay dry-dominant
        chain += ['lowshelf=f=140:g=3', 'aecho=0.9:0.5:11|23:0.18|0.10', 'highpass=f=45']
    pre = ','.join(chain)
    # gain to target, brickwall limiter, then re-measure the encoded ogg (Vorbis overshoots peaks) and correct
    gain, limit = lufs - loud(src, pre)[0], -3.0
    for _ in range(12):
        ff('-y', '-i', str(src), '-af', f'{pre},volume={gain:.2f}dB,alimiter=limit={10 ** (limit / 20):.4f}:attack=1:release=60:level=false',
           '-ar', '44100', '-ac', '1', '-c:a', 'libvorbis', '-q:a', '3' if kind == 'sfx' else '2', str(dst))
        i, tp = loud(dst)
        if tp > -1.2:
            limit -= tp + 1.3
        elif abs(i - lufs) > 0.5:
            gain += lufs - i
        else:
            break


def loud(path: Path, af: str = 'anull'):
    out = ff('-i', str(path), '-af', f'{af},ebur128=peak=true', '-f', 'null', '-')
    return float(re.findall(r'I:\s+(-?[\d.]+) LUFS', out)[-1]), float(re.findall(r'Peak:\s+(-?[\d.]+) dBFS', out)[-1])


def check(files):
    print('| file | length s | LUFS | true peak dBTP | lead ms | size KB |')
    for f in map(Path, files):
        i, tp = loud(f)
        print(f'| {f.name} | {duration(f):.2f} | {i} | {tp} | {lead_ms(f):.1f} | {f.stat().st_size / 1024:.0f} |')


if __name__ == '__main__':
    a = sys.argv[1:]
    cmd = a[0]
    if cmd == 'probe':
        probe()
    elif cmd == 'sfx':
        sfx(Path(a[1]), a[2:])
    elif cmd == 'design':
        design(Path(a[1]), a[2])
    elif cmd == 'save-voice':
        save_voice(a[1], a[2])
    elif cmd == 'vo':
        vo(Path(a[1]), a[2], a[3:], int(os.environ.get('TAKE', '1')), float(os.environ.get('SPEED', '1.0')))
    elif cmd == 'master':
        master(Path(a[1]), Path(a[2]), a[3], float(a[4]) if len(a) > 4 else 0.0)
    elif cmd == 'check':
        check(a[1:])

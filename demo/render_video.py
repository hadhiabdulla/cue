#!/usr/bin/env python3
"""Cue demo video renderer: live-app screenshots plus drawn title/problem/closing cards.

Rebuilds /downloads/cue-demo.mp4 (2:05, 1280x720, 24fps, silent).
Screenshots in SHOTS are captured from https://hadhiabdulla.cv/cue/ first.
"""
import subprocess
from PIL import Image, ImageDraw, ImageFont

W, H, FPS = 1280, 720, 24
DURATION = 125.0
NFRAMES = int(DURATION * FPS)
OUT = "/downloads/cue-demo.mp4"

FD = "/usr/share/fonts/truetype/dejavu/"
MONO = FD + "DejaVuSansMono.ttf"
SANS = FD + "DejaVuSans.ttf"
SANS_B = FD + "DejaVuSans-Bold.ttf"

BG = (11, 15, 20); TEXT = (232, 238, 245); DIM = (139, 155, 171)
ACCENT = (110, 231, 168); ACCENT2 = (124, 196, 255); WARN = (242, 181, 68)

F_SUB = ImageFont.truetype(SANS, 30)
F_H = ImageFont.truetype(SANS_B, 40)
F_BODY = ImageFont.truetype(SANS, 28)
F_MONO = ImageFont.truetype(MONO, 22)
F_MONO_S = ImageFont.truetype(MONO, 18)
F_CAP = ImageFont.truetype(SANS, 22)

SHOTS = {
    "empty": "/downloads/cloud-browser-20261217-042142.png",
    "deck": "/downloads/cloud-browser-20261217-042144.png",
    "forecast": "/downloads/cloud-browser-20261217-042146.png",
    "question": "/downloads/cloud-browser-20261217-042148.png",
    "revealed": "/downloads/cloud-browser-20261217-042149.png",
    "graded": "/downloads/cloud-browser-20261217-042151.png",
}
_cache = {}

def shot(name):
    if name not in _cache:
        _cache[name] = Image.open(SHOTS[name]).convert("RGB")
    return _cache[name]

def center_text(d, y, s, f, fill):
    w = d.textlength(s, font=f)
    d.text(((W - w) / 2, y), s, font=f, fill=fill)

def ken_burns(name, t, span, focus, zoom=0.06):
    img = shot(name)
    p = 0.0 if span <= 0 else max(0.0, min(1.0, t / span))
    p = p * p * (3 - 2 * p)
    x0, y0, x1, y1 = focus
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    w0, h0 = x1 - x0, y1 - y0
    scale = 1.0 - zoom * p
    w1, h1 = w0 * scale, h0 * scale
    box = (int(cx - w1 / 2), int(cy - h1 / 2), int(cx + w1 / 2), int(cy + h1 / 2))
    box = (max(0, box[0]), max(0, box[1]), min(img.width, box[2]), min(img.height, box[3]))
    return img.crop(box).resize((W, H), Image.LANCZOS)

def caption_bar(img, text, alpha=190):
    d = ImageDraw.Draw(img, "RGBA")
    h = 62
    d.rectangle([0, H - h, W, H], fill=(6, 9, 13, alpha))
    d.line([(0, H - h), (W, H - h)], fill=(36, 48, 64, 255), width=1)
    d.text((44, H - h + 19), text, font=F_CAP, fill=(226, 233, 240, 255))
    return img

def scene_title(t):
    img = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(img)
    center_text(d, 250, "CUE", ImageFont.truetype(SANS_B, 112), TEXT)
    center_text(d, 380, "your notes, as cue cards", F_SUB, DIM)
    d.line([(W / 2 - 150, 448), (W / 2 + 150, 448)], fill=(36, 48, 64), width=2)
    center_text(d, 480, "Ryze Hacks 2026  \u00b7  demo", F_MONO, ACCENT2)
    return img

def scene_problem(t):
    img = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(img)
    center_text(d, 120, "the problem", F_H, TEXT)
    for s, c, y in [
        ("You read the chapter, highlight it, close the book.", TEXT, 240),
        ("A week later the details are gone.", TEXT, 294),
        ("Re-reading feels productive. Recalling is what sticks.", WARN, 402),
        ("But nobody schedules the recall.", DIM, 456),
        ("Cue turns your notes into cards that come back on time.", ACCENT, 564),
    ]:
        center_text(d, y, s, F_BODY, c)
    return img

def scene_shot(name, focus, text, span, zoom=0.05):
    def render(t):
        return caption_bar(ken_burns(name, t, span, focus, zoom=zoom), text)
    return render

def scene_how(t):
    img = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(img)
    center_text(d, 96, "how it works", F_H, TEXT)
    y = 220
    for left, right in [
        ("TF-IDF keyphrases", "ranks the concepts in your own notes"),
        ("rule-based cloze", "blanks the concept, keeps the sentence"),
        ("SM-2 scheduling", "again / hard / good / easy, ease per card"),
        ("43 tests", "extraction, cards, scheduling, stats"),
        ("offline", "no account, no server, no API key"),
    ]:
        d.text((180, y), left, font=ImageFont.truetype(SANS_B, 28), fill=ACCENT)
        d.text((520, y + 3), right, font=F_BODY, fill=TEXT)
        y += 78
    return img

def scene_final(t):
    img = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(img)
    center_text(d, 170, "Cue", ImageFont.truetype(SANS_B, 76), TEXT)
    center_text(d, 268, "paste your notes, get cue cards, review them on schedule", F_SUB, DIM)
    y = 356
    for s, c in [("7 cards from one paragraph", ACCENT),
                 ("each one comes back when it is about to fade", ACCENT2),
                 ("works offline on a phone", WARN)]:
        center_text(d, y, s, F_BODY, c); y += 52
    d.line([(W / 2 - 200, y + 14), (W / 2 + 200, y + 14)], fill=(36, 48, 64), width=2)
    center_text(d, y + 44, "hadhiabdulla.cv/cue", F_MONO, ACCENT2)
    center_text(d, y + 84, "built with AI development assistance, disclosed", F_MONO_S, DIM)
    return img

SCENES = [
    (0.0, 4.5, scene_title),
    (4.5, 11.0, scene_problem),
    (11.0, 25.0, scene_shot("empty", (40, 70, 500, 640),
                            "paste a lecture, a chapter summary, or your own notes", 14.0, 0.04)),
    (25.0, 41.0, scene_shot("deck", (480, 70, 1220, 640),
                            "Cue picks the sentences worth remembering - one card each", 16.0, 0.05)),
    (41.0, 56.0, scene_shot("forecast", (480, 40, 1220, 700),
                            "the concept is blanked out; answers and distractors come from your notes", 15.0, 0.05)),
    (56.0, 70.0, scene_shot("question", (500, 150, 1220, 560),
                            "study one card at a time - no scrolling, no feed", 14.0, 0.04)),
    (70.0, 85.0, scene_shot("revealed", (500, 150, 1220, 580),
                            "reveal, then grade honestly: again, hard, good, easy", 15.0, 0.04)),
    (85.0, 97.0, scene_shot("graded", (480, 380, 1220, 700),
                            "grading moves each card to the day it should come back", 12.0, 0.06)),
    (97.0, 110.0, scene_how),
    (110.0, DURATION, scene_final),
]
FADE = 0.45

def frame_at(tm):
    idx = len(SCENES) - 1
    for i, (a, b, _) in enumerate(SCENES):
        if a <= tm < b:
            idx = i
            break
    a, b, fn = SCENES[idx]
    img = fn(tm - a)
    if idx > 0 and tm - a < FADE:
        prev_fn = SCENES[idx - 1][2]
        prev = prev_fn(tm - a + (SCENES[idx - 1][1] - SCENES[idx - 1][0]) - FADE)
        img = Image.blend(prev, img, (tm - a) / FADE)
    return img

def main():
    import sys
    if len(sys.argv) > 1 and sys.argv[1] == "--frames":
        for x in sys.argv[2:]:
            tm = float(x)
            frame_at(tm).save("/tmp/cf_%05.1f.png" % tm)
            print("wrote", tm)
        return
    cmd = ["ffmpeg", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24",
           "-s", "%dx%d" % (W, H), "-r", str(FPS), "-i", "-",
           "-c:v", "libx264", "-preset", "medium", "-crf", "21",
           "-pix_fmt", "yuv420p", "-movflags", "+faststart", OUT]
    proc = subprocess.Popen(cmd, stdin=subprocess.PIPE, stderr=subprocess.DEVNULL)
    for n in range(NFRAMES):
        proc.stdin.write(frame_at(n / FPS).tobytes())
        if n % 480 == 0:
            print("frame %d/%d" % (n, NFRAMES), flush=True)
    proc.stdin.close()
    proc.wait()
    print("done ->", OUT)

if __name__ == "__main__":
    main()

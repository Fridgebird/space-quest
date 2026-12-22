"""Writes the ending music as MIDI files, which MuseScore turns into the MP3s the game plays.
fanfare: 3 bars as the ship comes out of warp (exactly 7 seconds, up to the start of the crawl)
theme:   32 bars under the scrolling story; the game repeats it every THEME seconds if needed
finale:  "Joy to the World" (traditional, out of copyright) for the welcome-home screen
Usage: python make-music.py OUTFOLDER"""
import re, struct, sys, pathlib
OUT = pathlib.Path(sys.argv[1]); TPQ = 480
SEMI = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def num(n):
    m = re.match(r"([A-G])([#b]?)(\d)$", n)
    return SEMI[m[1]] + (m[2] == "#") - (m[2] == "b") + 12 * (int(m[3]) + 1)
TRI = {"D": "D F# A", "Bm": "B D F#", "G": "G B D", "A": "A C# E", "Em": "E G B", "F#m": "F# A C#",
       "Bb": "Bb D F", "C": "C E G", "A7": "A C# E G"}
def near(ch, low):                       # the chord's notes, each in the first octave at or above `low`
    out = []
    for p in TRI[ch].split():
        v = num(p + "0")
        while v < low: v += 12
        out.append(v)
    return sorted(out)
INST = dict(trumpet=(0, 56), horn=(1, 60), trombone=(2, 57), tuba=(3, 58), violins=(4, 48), strings=(5, 48),
            timpani=(6, 47), glock=(7, 9), flute=(8, 73), choir=(10, 52), drums=(9, 0))
VOL = dict(trumpet=100, horn=104, trombone=92, tuba=92, violins=100, strings=84, timpani=104, glock=80, flute=92, choir=80, drums=92)

class Score:
    def __init__(self): self.n = {k: [] for k in INST}; self.tempo = []
    def note(self, i, t, d, p, v): self.n[i].append((t, d * .96, p if isinstance(p, int) else num(p), v))
    def line(self, i, t, text, v, up=0):   # "F#4:1.5 G4:.5 r:1": note:beats
        for tok in text.split():
            n, d = tok.split(":"); d = float(d)
            if n != "r": self.note(i, t, d, num(n) + up, v)
            t += d
    def chord(self, i, t, d, ch, low, v):
        for p in near(ch, low): self.note(i, t, d, p, v)
    def roll(self, t, d, p, v1, v2):
        k = int(d * 4)
        for j in range(k): self.note("timpani", t + j / 4, .25, p, int(v1 + (v2 - v1) * j / max(1, k - 1)))
    def save(self, name):
        def vlq(x):
            b = [x & 127]
            while x > 127: x >>= 7; b.append(x & 127 | 128)
            return bytes(reversed(b))
        def track(ev):
            ev.sort(key=lambda e: (e[0], e[1])); out, last = b"", 0
            for t, _, data in ev: out += vlq(t - last) + data; last = t
            out += b"\0\xff\x2f\0"; return b"MTrk" + struct.pack(">I", len(out)) + out
        tr = [track([(int(b * TPQ), 0, b"\xff\x51\x03" + int(6e7 / q).to_bytes(3, "big")) for b, q in self.tempo] + [(0, 0, b"\xff\x58\x04\x04\x02\x18\x08")])]
        for k, notes in self.n.items():
            if not notes: continue
            ch, prog = INST[k]; ev = [(0, 0, b"\xff\x03" + vlq(len(k)) + k.encode()), (0, 0, bytes([0xC0 | ch, prog])), (0, 0, bytes([0xB0 | ch, 7, VOL[k]]))]
            for t, d, p, v in notes:
                ev += [(int(t * TPQ), 2, bytes([0x90 | ch, p, min(127, v)])), (int((t + d) * TPQ), 1, bytes([0x80 | ch, p, 0]))]
            tr.append(track(ev))
        (OUT / (name + ".mid")).write_bytes(b"MThd" + struct.pack(">IHHH", 6, 1, len(tr), TPQ) + b"".join(tr))

CRASH, SNARE, BASS, BELL = 49, 38, 36, 83
BPM = 60 * 12 / 7                         # 12 beats in 7 seconds

# ----- Fanfare -----
s = Score(); s.tempo = [(0, BPM)]
for i, up, v in (("trumpet", 0, 112), ("horn", -12, 108), ("violins", 0, 96)):
    s.line(i, 0, "A4:1.5 D5:.5 F#5:2 F5:1.5 D5:.5 G5:2 A5:4", v, up)
for t, d, ch in ((0, 4, "D"), (4, 2, "Bb"), (6, 2, "C"), (8, 4, "D")):
    root = near(ch, 0)[0]; root = num(TRI[ch].split()[0] + "2")
    s.chord("trombone", t, d, ch, num("A2"), 100); s.chord("strings", t, d, ch, num("D4"), 92); s.chord("choir", t, d, ch, num("A3"), 84)
    s.note("tuba", t, d, root - (12 if root > num("A2") else 0), 104)
for t in (0, 4, 6, 8): s.note("drums", t, 1, BASS, 112)
for t in (0, 8): s.note("drums", t, 2, CRASH, 104)
s.note("timpani", 0, 1, "D2", 116); s.note("timpani", 4, 1, "Bb2", 104); s.note("timpani", 6, 1, "C3", 104); s.roll(8, 3.5, num("D2"), 116, 70)
for j in range(8): s.note("drums", 6 + j / 4, .25, SNARE, 50 + j * 7)
s.save("fanfare")

# ----- Theme: A A' B A'' -----
s = Score(); s.tempo = [(0, BPM)]
A = "F#4:1.5 G4:.5 A4:2 B4:1.5 A4:.5 F#4:2 G4:1 A4:1 B4:1.5 C#5:.5 A4:3 A4:1 D5:1.5 C#5:.5 D5:1 A4:1 B4:1.5 C#5:.5 D5:2 E5:1 D5:1 C#5:1.5 B4:.5 D5:3 r:1"
B = "D5:2 F#5:2 E5:1.5 D5:.5 C#5:2 B4:1 C#5:1 D5:1 E5:1 F#5:3 A5:1 G5:1.5 F#5:.5 E5:2 F#5:1.5 E5:.5 D5:2 E5:1 D5:1 E5:1 G5:1 A5:2 G5:1 E5:1"
CA = [("D", 4), ("Bm", 4), ("G", 4), ("A", 4), ("D", 4), ("G", 4), ("Em", 2), ("A7", 2), ("D", 4)]
CB = [("Bm", 4), ("F#m", 4), ("G", 4), ("D", 4), ("Em", 4), ("Bm", 4), ("C", 4), ("A", 4)]
COUNTER = "D5:2 E5:2 F#5:2 D5:2 D5:2 G5:2 E5:4 F#5:2 A5:2 G5:2 F#5:2 G5:2 E5:2 F#5:3 r:1"
def section(t0, chords, level):           # accompaniment; level 0 is gentle, 1 marching, 2 everyone
    t = t0
    for ch, d in chords:
        root = num(TRI[ch].split()[0] + "2"); low = root - (12 if root > num("A2") else 0)
        s.chord("strings", t, d, ch, num("D3"), 66 + 12 * level)
        s.note("tuba", t, d, low, 66 + 16 * level)
        if level: s.chord("trombone", t, d, ch, num("A2"), 62 + 14 * level)
        if level == 2: s.chord("choir", t, d, ch, num("D4"), 84)
        if ch in ("D", "A", "A7", "G"): s.note("timpani", t, 1, {"D": "D2", "G": "G2"}.get(ch, "A2"), 62 + 20 * level)
        t += d
    if level:
        for bar in range(8):
            for b, v in ((0, 60), (1, 42), (1.5, 42), (2, 54), (3, 42), (3.25, 36), (3.5, 42), (3.75, 46)):
                s.note("drums", t0 + bar * 4 + b, .25, SNARE, v - 4 + 8 * level)
            s.note("drums", t0 + bar * 4, 1, BASS, 70 + 14 * level)
        s.note("drums", t0, 2, CRASH, 78 + 12 * level)
section(0, CA, 0); s.line("horn", 0, A, 100); s.line("flute", 0, COUNTER, 60)
section(32, CA, 1); s.line("trumpet", 32, A, 100); s.line("horn", 32, A, 92); s.line("violins", 32, COUNTER, 84)
section(64, CB, 0); s.line("violins", 64, B, 104); s.line("flute", 64, B, 80); s.line("horn", 64, "F#4:4 E4:4 D4:4 A4:4 G4:4 F#4:4 G4:4 A4:4", 74)
s.roll(92, 4, num("A2"), 40, 112)
for j in range(16): s.note("drums", 92 + j / 4, .25, SNARE, 24 + j * 5)
section(96, CA, 2); s.line("trumpet", 96, A, 114); s.line("horn", 96, A, 106); s.line("violins", 96, A, 104, 12); s.line("glock", 96, A, 70, 12)
for b in range(64): s.note("drums", 96 + b / 2, .25, BELL, 84 if b % 2 == 0 else 58)
s.save("theme")

# ----- Finale: the first and last lines of Joy to the World -----
s = Score(); s.tempo = [(0, 104), (18, 90), (19, 76), (20, 104)]
JOY = ("D5:1 C#5:.75 B4:.25 A4:1.5 G4:.5 F#4:1 E4:1 D4:1.5 A4:.5 B4:1.5 B4:.5 C#5:1.5 C#5:.5 D5:1.5 D4:.5 "
       "D5:1.5 B4:.5 A4:.75 G4:.25 F#4:.75 G4:.25 F#4:1 E4:1 D4:6")
for i, up, v in (("trumpet", 0, 116), ("violins", 12, 104), ("horn", 0, 108), ("choir", 0, 108), ("glock", 12, 84)): s.line(i, 0, JOY, v, up)
t = 0
for ch, d in (("D", 1), ("A", 1), ("D", 3), ("A7", 1), ("D", 2), ("G", 2), ("A7", 2), ("D", 3.5), ("G", .5), ("D", 3), ("A7", 1), ("D", 6)):
    root = num(TRI[ch].split()[0] + "2"); low = root - (12 if root > num("A2") else 0)
    s.chord("trombone", t, d, ch, num("A2"), 104); s.chord("strings", t, d, ch, num("D3"), 92); s.note("tuba", t, d, low, 108); t += d
for b in range(20):
    s.note("timpani", b, .5, "D2" if b not in (5, 10, 11, 19) else "A2", 104 if b % 2 == 0 else 78)
    for h in (0, .5): s.note("drums", b + h, .25, BELL, 88 if h == 0 else 62)
for b in (0, 8, 14, 20): s.note("drums", b, 2, CRASH, 108); s.note("drums", b, 1, BASS, 112)
s.line("trumpet", 20, "r:.5 F#4:.5 A4:.5 D5:.5 F#5:4", 104); s.roll(20, 5.5, num("D2"), 92, 122)
s.note("drums", 20, .5, SNARE, 90)
s.save("finale")

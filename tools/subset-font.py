#!/usr/bin/env python3
"""Build compact body font (requires fonttools and brotli)."""
from collections import Counter
from pathlib import Path
from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = Path(__file__).resolve().parents[1]
FULL = ROOT / "assets/fonts/zhuque-fangsong.woff2"
OUT = ROOT / "assets/fonts/zhuque-fangsong-subset.woff2"
LIMIT = 2800
CORE = ("index.html", "js/ui.js", "js/panel-guides.js", "js/game.js",
        "js/romance-talk.js", "js/storage.js", "js/trial.js")
PUNCT = "，。、；：？！“”‘’（）《》〈〉【】—…·「」『』～％＃＠￥＆×÷＋－＝│｜"

def han(cp):
    return 0x4E00 <= cp <= 0x9FFF

def common(cp):
    try:
        code = chr(cp).encode("gb2312")
        return len(code) == 2 and code[0] < 0xD8
    except UnicodeEncodeError:
        return False

def main():
    font = TTFont(FULL)
    available = set(font.getBestCmap())
    freq = Counter()
    for path in [ROOT / "index.html", *sorted((ROOT / "js").rglob("*.js"))]:
        weight = 8 if path.relative_to(ROOT).as_posix() in CORE else 2
        for ch in path.read_text(encoding="utf-8", errors="ignore"):
            cp = ord(ch)
            if han(cp) and cp in available:
                freq[cp] += weight
    candidates = sorted((cp for cp in available if han(cp)),
                        key=lambda cp: (-freq[cp], -int(common(cp)), cp))
    chosen = set(candidates[:LIMIT])
    chosen |= (set(range(0x20, 0x7F)) | set(map(ord, PUNCT))) & available
    opts = subset.Options()
    opts.flavor = "woff2"
    opts.desubroutinize = True
    sub = subset.Subsetter(options=opts)
    sub.populate(unicodes=chosen)
    sub.subset(font)
    font.save(OUT)
    result = set(TTFont(OUT).getBestCmap())
    assert sum(map(han, result)) == LIMIT
    assert chosen <= result
    cover = sum(freq[cp] for cp in result) / sum(freq.values())
    print(f"{OUT.name}: {OUT.stat().st_size} bytes; {LIMIT} Han characters; weighted project character coverage {cover:.2%}")

if __name__ == "__main__":
    main()

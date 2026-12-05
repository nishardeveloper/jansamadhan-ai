"""
Deterministic Hindi/English detection using the Unicode Devanagari block
(U+0900-U+097F). No external API, network call or model needed — this makes
language detection reliable in offline/fallback mode and is good enough for
routing complaint drafting between Hindi and English templates. It does not
attempt dialect or script-mixing nuance beyond a simple ratio.
"""

DEVANAGARI_START = 0x0900
DEVANAGARI_END = 0x097F


def detect_language(text: str) -> str:
    if not text:
        return "en"
    devanagari_chars = sum(1 for ch in text if DEVANAGARI_START <= ord(ch) <= DEVANAGARI_END)
    letters = sum(1 for ch in text if ch.isalpha())
    if letters == 0:
        return "en"
    ratio = devanagari_chars / letters
    if ratio > 0.6:
        return "hi"
    if ratio > 0.05:
        return "mixed"
    return "en"

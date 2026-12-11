"""
Devanagari -> Hinglish (Latin) transliteration.

Kyun: voice Hindi (Devanagari) bolti hai aur captions Hinglish (Latin) me chahiye.
Pehle `cap` (writer ka Hinglish) ko audio par *index se* map karte the — wording
ya word-count thoda bhi alag hone par captions audio se aage-peeche ho jati thin.

Ab captions **jo bola ja raha hai** usi se bante hain: edge-tts ke per-word
boundary ka Devanagari shabd transliterate hota hai. Timing audio ki hai, text
bhi audio ka — isliye drift zero.

English/technical shabd (M87, NASA, galaxy) script me Latin me ho to waise hi
pass ho jate hain.
"""

import re
import unicodedata

# nukta wale akshar (precomposed nahi hote, NFC bhi compose nahi karta)
NUKTA_COMBOS = {
    "\u0915": "\u0958", "\u0916": "\u0959", "\u0917": "\u095a",
    "\u091c": "\u095b", "\u0921": "\u095c", "\u0922": "\u095d", "\u092b": "\u095e",
}

CONS = {
    "क": "k", "ख": "kh", "ग": "g", "घ": "gh", "ङ": "n",
    "च": "ch", "छ": "chh", "ज": "j", "झ": "jh", "ञ": "n",
    "ट": "t", "ठ": "th", "ड": "d", "ढ": "dh", "ण": "n",
    "त": "t", "थ": "th", "द": "d", "ध": "dh", "न": "n",
    "प": "p", "फ": "ph", "ब": "b", "भ": "bh", "म": "m",
    "य": "y", "र": "r", "ल": "l", "व": "v", "श": "sh",
    "ष": "sh", "स": "s", "ह": "h",
    "\u0958": "q", "\u0959": "kh", "\u095a": "g", "\u095b": "z",
    "\u095c": "r", "\u095d": "rh", "\u095e": "f", "\u095f": "y",
    "क": "k", "ज": "j",
}

VOWEL_IND = {
    "अ": "a", "आ": "aa", "इ": "i", "ई": "i", "उ": "u", "ऊ": "u",
    "ऋ": "ri", "ए": "e", "ऐ": "ai", "ओ": "o", "औ": "au", "ऑ": "o",
}

MATRA = {
    "ा": "aa", "ि": "i", "ी": "i", "ु": "u", "ू": "oo", "ृ": "ri",
    "े": "e", "ै": "ai", "ो": "o", "ौ": "au", "ॉ": "o", "ॅ": "e",
}

VIRAMA = "्"
NASAL = {"ं": "n", "ँ": "n", "ः": "h", "ऽ": "", "॒": "", "॑": ""}

# English/technical shabd agar Devanagari me likhe gaye hon
LEX = {
    "ब्लैक": "black", "होल": "hole", "होल्स": "holes", "व्हाइट": "white",
    "गैलेक्सी": "galaxy", "गैलेक्सियों": "galaxies", "गैलेक्सीज़": "galaxies",
    "टेलीस्कोप": "telescope", "नासा": "NASA", "इवेंट": "event",
    "होराइज़न": "horizon", "होराइजन": "horizon", "सिंगुलैरिटी": "singularity",
    "स्पेस": "space", "स्पेसटाइम": "spacetime", "एनर्जी": "energy",
    "सुपरमैसिव": "supermassive", "इमेज": "image", "डेटा": "data",
    "साइंस": "science", "फिजिक्स": "physics", "डिस्क": "disk",
    "जेट": "jet", "प्लाज़्मा": "plasma", "रेडिएशन": "radiation",
    "मिल्की": "Milky", "सैजिटेरियस": "Sagittarius", "मेशियर": "Messier",
    "रेडियो": "radio", "इन्फ्रारेड": "infrared", "स्पेक्ट्रम": "spectrum",
}

# roz-marra ke shabd — inka generic transliteration ("sakati", "hamane",
# "pahali") padhne me bhadda lagta hai, isliye seedha Hinglish spelling.
COMMON = {
    "है": "hai", "हैं": "hain", "था": "tha", "थी": "thi", "थे": "the",
    "नहीं": "nahi", "ही": "hi", "भी": "bhi", "ही": "hi", "सिर्फ": "sirf",
    "का": "ka", "की": "ki", "के": "ke", "को": "ko", "से": "se", "में": "mein",
    "पर": "par", "और": "aur", "या": "ya", "ने": "ne", "तक": "tak",
    "एक": "ek", "दो": "do", "तीन": "teen", "सौ": "sau", "हज़ार": "hazaar",
    "करोड़": "karor", "लाख": "lakh", "साल": "saal", "बार": "baar",
    "यह": "yeh", "ये": "ye", "वह": "woh", "वो": "wo", "जो": "jo",
    "हम": "hum", "हमने": "humne", "हमें": "humein", "हमारी": "hamari",
    "हमारे": "hamare", "हमारा": "hamara", "आप": "aap", "तुम": "tum",
    "उसकी": "uski", "उसके": "uske", "उसका": "uska", "इसका": "iska",
    "उनका": "unka", "इनका": "inka", "कोई": "koi", "कुछ": "kuch",
    "सब": "sab", "सबसे": "sabse", "हर": "har", "बहुत": "bahut",
    "इतना": "itna", "जितना": "jitna", "कितना": "kitna", "थोड़ा": "thoda",
    "अब": "ab", "अभी": "abhi", "फिर": "phir", "लेकिन": "lekin",
    "क्योंकि": "kyunki", "इसलिए": "isliye", "जब": "jab", "तब": "tab",
    "कभी": "kabhi", "कहाँ": "kahan", "जहाँ": "jahan", "वहाँ": "wahan",
    "यहाँ": "yahan", "आज": "aaj", "कल": "kal", "पहले": "pehle",
    "पहली": "pehli", "पहला": "pehla", "बाद": "baad", "सकता": "sakta",
    "सकती": "sakti", "सकते": "sakte", "सको": "sako", "रहा": "raha",
    "रही": "rahi", "रहे": "rahe", "गया": "gaya", "गई": "gayi", "गए": "gaye",
    "हुआ": "hua", "हुई": "hui", "हुए": "hue", "कर": "kar", "करने": "karne",
    "किया": "kiya", "दिया": "diya", "लिया": "liya", "हो": "ho", "होता": "hota",
    "होती": "hoti", "होते": "hote", "दूर": "door", "पास": "paas",
    "ऊपर": "upar", "नीचे": "neeche", "अंदर": "andar", "बाहर": "bahar",
    "बीच": "beech", "चारों": "charon", "ओर": "aur", "रोशनी": "roshni",
    "तस्वीर": "tasveer", "दुनिया": "duniya", "सवाल": "sawaal",
    "जवाब": "jawaab", "बात": "baat", "चीज़": "cheez", "जगह": "jagah",
    "तेज़": "tez", "बड़ा": "bada", "छोटा": "chhota", "नया": "naya",
    "बन": "ban", "मतलब": "matlab", "वजह": "wajah", "सच": "sach",
    "कैसे": "kaise", "क्या": "kya", "क्यों": "kyun", "कौन": "kaun",
    "चमकता": "chamakta", "दिखता": "dikhta", "देखा": "dekha",
    "गैस": "gas", "डस्ट": "dust", "गोल": "gol", "घूमती": "ghoomti",
    "डिग्री": "degree", "तापमान": "temperature", "किलोमीटर": "kilometer",
    "वर्ष": "varsh", "ग्रह": "grah", "तारा": "tara", "तारे": "tare",
    "पृथ्वी": "Earth", "सूर्य": "Surya", "चांद": "chaand", "आकाशगंगा": "galaxy",
    "घूमता": "ghoomta", "घूमते": "ghoomte", "बनती fade": "", "चलती": "chalti",
    "सोचिए": "sochiye", "उन्नीस": "unnees", "सोचो": "socho",
}

LEX.update(COMMON)


def _schwa(s: str) -> str:
    """Word ke beech ka extra 'a' hata do jab agla akshar vyanjan ho.

    pehle do position chhod kar (warna 'jagah' -> 'jgah', 'saal' -> 'sl' jaisa
    toot jata hai), aur 'h' se pehle bhi nahi ('raha', 'nahi', 'bahut').
    """
    vowels = "aeiou"
    out, i = [], 0
    while i < len(s):
        ch = s[i]
        if (
            ch == "a"
            and i >= 2
            and s[i - 1] not in vowels
            and i + 1 < len(s)
            and s[i + 1] not in vowels
            and s[i + 1] != "h"
        ):
            i += 1
            continue
        out.append(ch)
        i += 1
    return "".join(out)


def word_to_hinglish(w: str) -> str:
    if not w:
        return w
    if not re.search(r"[\u0900-\u097F]", w):
        return w  # pehle se Latin/number

    t = unicodedata.normalize("NFC", w)
    t = re.sub(r"([कखगजडढफ])\u093c", lambda m: NUKTA_COMBOS[m.group(1)], t)
    core = re.sub(r"[^\u0900-\u097F]", "", t)
    core = re.sub(r"[।॥]", "", core)
    if core in LEX:
        return LEX[core]

    out, i, n = [], 0, len(core)
    while i < n:
        ch = core[i]
        if ch in CONS:
            out.append(CONS[ch])
            nxt = core[i + 1] if i + 1 < n else ""
            if nxt in MATRA:
                out.append(MATRA[nxt])
                i += 2
                continue
            if nxt == VIRAMA:
                i += 2
                continue
            if nxt in ("",):
                i += 1  # aakhri schwa hata do
                continue
            out.append("a")
            i += 1
            continue
        if ch in VOWEL_IND:
            out.append(VOWEL_IND[ch])
        elif ch in MATRA:
            out.append(MATRA[ch])
        elif ch in NASAL:
            out.append(NASAL[ch])
        elif ch != VIRAMA:
            out.append(ch)
        i += 1

    word = "".join(out)
    if word.endswith("aa"):
        word = word[:-1]  # "itnaa" -> "itna"
    if core not in LEX:
        word = _final_schwa(word)
    return word


def _final_schwa(s: str) -> str:
    """...V C a C V$ jaisa aakhri syllable: 'ghoomati' -> 'ghoomti', 'usaki' -> 'uski'.
    Sirf un shabdon par jo dictionary me nahi hain."""
    m = re.match(r"^(.*[aeiou])([^aeiouh])a([^aeiou])([aiueo])$", s)
    if m and len(s) >= 5:
        return m.group(1) + m.group(2) + m.group(3) + m.group(4)
    return s


def to_hinglish(text: str) -> str:
    """poore vaakya ka transliteration, word spacing preserve karte hue"""
    parts = re.split(r"(\s+)", text or "")
    return "".join(p if not p.strip() else word_to_hinglish(p) for p in parts)

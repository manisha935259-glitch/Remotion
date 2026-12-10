"""Error-handling ka test — fake providers se saare failure modes simulate karta hai.

  python3 scripts/test_resilience.py

Koi network call nahi hoti. Sab pass ho to matlab: 429, 5xx, kharab JSON, missing key,
sab cases me pipeline apne aap sahi raste par jata hai.
"""

import json
import os
import sys
import tempfile
from pathlib import Path

sys.path.insert(0, "scripts")

TMP = tempfile.mkdtemp()
os.environ["LLM_CACHE_DIR"] = TMP
os.environ["GEMINI_KEY"] = "dummy-gemini"
os.environ["GROQ_KEY"] = "dummy-groq"
os.environ["LLM_TRIES"] = "2"
os.environ["LLM_BUDGET_SEC"] = "6"

import llm  # noqa: E402
import writer  # noqa: E402

GOOD = json.dumps({"beats": [
    {"scene": "SHOTS", "tag": "Hook", "tts": "सोचिए ज़रा।", "cap": "Sochiye zara.", "pause": 0.5},
    {"scene": "SHOTS", "tag": "Fact", "tts": "उनचास साल।", "cap": "Unchaas saal.", "pause": 0.5},
    {"scene": "LAYERS", "tag": "Turn", "tts": "और ये सफ़र।", "cap": "Aur ye safar.", "pause": 0.5},
    {"scene": "LAYERS", "tag": "Turn", "tts": "दूरी बढ़ती है।", "cap": "Doori badhti hai.", "pause": 0.5},
    {"scene": "SHOTS", "tag": "End", "tts": "एक चिट्ठी।", "cap": "Ek chitthi.", "pause": 0.5},
    {"scene": "SHOTS", "tag": "End", "tts": "आज भी रास्ते में।", "cap": "Aaj bhi raaste mein.", "pause": 0.5},
]})

results = []


def check(name, cond, extra=""):
    results.append((name, bool(cond), extra))
    print(("PASS  " if cond else "FAIL  ") + name + (f"   [{extra}]" if extra else ""))


def fake(behaviour):
    """behaviour: list of exceptions/strings — har call par ek step."""
    state = {"i": 0}

    def caller(prompt, images, model):
        i = state["i"]
        state["i"] += 1
        step = behaviour[min(i, len(behaviour) - 1)]
        if isinstance(step, Exception):
            raise step
        return step

    return caller, state


# 1) 429 -> retry -> success (gemini)
caller, st = fake([llm._Retry(0.2), GOOD])
llm.CALLERS["gemini"] = caller
d = llm.ask_json("x", tag="t1")
check("429 ke baad retry se script mil gayi", llm.LAST["provider"] == "gemini" and len(d["beats"]) == 6,
      f"tries={llm.LAST['tries']}")

# 2) gemini dead (auth) -> groq se
g, _ = fake([llm._SkipProvider("401 auth")])
q, qs = fake([llm._Retry(0.2), GOOD])
llm.CALLERS["gemini"] = g
llm.CALLERS["groq"] = q
d = llm.ask_json("x", tag="t2")
check("gemini auth fail -> groq par chala", llm.LAST["provider"] == "groq" and len(d["beats"]) == 6)

# 3) kharab JSON -> repair -> valid
r, _ = fake(["ye json nahi hai", GOOD])
llm.CALLERS["gemini"] = r
llm.CALLERS["groq"] = g
d = llm.ask_json("x", tag="t3")
check("kharab JSON -> repair attempt se theek", llm.LAST["provider"] == "gemini"
      and any("repair" in e for e in llm.LAST["errors"]))

# 4) sab fail -> Unavailable (aur pipeline nahi rukti: offline writer)
bad, _ = fake([llm._SkipProvider("500 down")])
llm.CALLERS["gemini"] = bad
llm.CALLERS["groq"] = bad
try:
    llm.ask_json("x", tag="t4")
    check("sab fail -> Unavailable raise", False)
except llm.Unavailable:
    check("sab fail -> Unavailable raise", True)

facts = Path(TMP) / "facts.json"
facts.write_text(json.dumps({"topic": "Voyager 1", "angle": "ek chitthi",
                             "facts": [{"label": "Launch", "value": "5 September 1977"},
                                       {"label": "Doori", "value": "24 arab kilometer"}]}), encoding="utf-8")
beats, meta = writer.write_script(str(facts), str(Path(TMP) / "script.gen.json"), count=10)
check("offline writer ne script bana di (pipeline nahi ruki)", meta["fallback"] is not None
      and len(beats) >= 6, f"fallback={meta['fallback']}")
try:
    writer.validate_script({"beats": beats})
    check("offline script schema valid hai", True)
except ValueError as e:
    check("offline script schema valid hai", False, str(e))
check("output list hai (director ko yahi chahiye)", isinstance(beats, list))

# 5) cache: dobara wahi prompt -> provider call nahi
call_count = {"n": 0}


def counter(prompt, images, model):
    call_count["n"] += 1
    return GOOD


llm.CALLERS["gemini"] = counter
llm.CALLERS["groq"] = bad
llm.ask_json("cache-test", tag="t5")
first = call_count["n"]
llm.ask_json("cache-test", tag="t5")
check("cache hit par dobara API call nahi", call_count["n"] == first and llm.LAST["provider"] == "cache",
      f"calls={call_count['n']}")

# 6) koi key nahi -> providers khaali, offline
os.environ.pop("GEMINI_KEY", None)
os.environ.pop("GROQ_KEY", None)
check("bina key -> koi provider nahi (offline path)", llm.providers() == [])

ok = sum(1 for _, c, _ in results if c)
print(f"\n{ok}/{len(results)} pass")
sys.exit(0 if ok == len(results) else 1)

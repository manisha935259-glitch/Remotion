"""Free-tier LLM chain — har error khud handle karta hai.

Chain: GEMINI (free) -> GROQ (free) -> caller ka offline fallback (writer_offline).

Smart handling:
  * 429 / rate limit  -> Retry-After respect, chhota wait, warna agla provider
  * 5xx / timeout / network -> exponential backoff + jitter, 3 tries
  * 401/403 / bad key -> us provider ko circuit-breaker me daal ke turant aage
  * 404 / model band   -> us provider ke next model par (Gemini model list)
  * JSON kharab / schema fail -> ek "repair" attempt (error wapas bhej ke)
  * success -> disk cache (quota dobara khatam na ho)
  * sab fail -> Unavailable raise (caller offline writer chalata hai)

Koi paid API nahi, koi extra dependency nahi — sirf urllib.
Report ke liye `LAST` dict me last call ka meta rehta hai.
"""

import hashlib
import json
import os
import random
import re
import socket
import time
import urllib.error
import urllib.request
from pathlib import Path

CACHE_DIR = Path(os.environ.get("LLM_CACHE_DIR", ".llm-cache"))
CACHE_TTL = float(os.environ.get("LLM_CACHE_TTL", str(14 * 24 * 3600)))
BUDGET = float(os.environ.get("LLM_BUDGET_SEC", "420"))
TIMEOUT = float(os.environ.get("LLM_TIMEOUT_SEC", "75"))
MAX_TRIES = int(os.environ.get("LLM_TRIES", "3"))

LAST = {"provider": None, "model": None, "cached": False, "tries": 0, "errors": [], "ms": 0}


class Unavailable(RuntimeError):
    """Saare free providers fail — caller ko fallback chalana chahiye."""


class _SkipProvider(Exception):
    """Ye provider abhi kaam ka nahi (bad key / quota / sab models band)."""


class _Retry(Exception):
    def __init__(self, after: float):
        super().__init__(f"retry after {after:.1f}s")
        self.after = after


class _BadJSON(Exception):
    pass


def _key(*names: str) -> str:
    for n in names:
        v = (os.environ.get(n) or "").strip()
        if v:
            return v
    return ""


def _models(provider: str):
    if provider == "gemini":
        # probe (CI) me 3.6-flash live mila — isliye wahi default, baaki fallback
        first = os.environ.get("GEMINI_MODEL") or "gemini-3.6-flash"
        return [first, "gemini-3.8-flash", "gemini-3.5-flash-lite", "gemini-2.0-flash"]
    first = os.environ.get("GROQ_MODEL") or "llama-3.3-70b-versatile"
    return [first, "qwen/qwen3-32b", "llama-3.1-8b-instant"]


def providers():
    """Jo providers configured hain (key maujood hai), priority order me."""
    out = []
    if _key("GEMINI_KEY", "GOOGLE_API_KEY", "GOOGLE_AI_KEY"):
        out.append("gemini")
    if _key("GROQ_KEY", "GROQ_API_KEY"):
        out.append("groq")
    return out


# ---------------------------------------------------------------- transport
def _post(url: str, payload: dict, headers: dict) -> dict:
    body = json.dumps(payload).encode()
    req = urllib.request.Request(url, data=body, headers={"Content-Type": "application/json", **headers})
    try:
        with urllib.request.urlopen(req, timeout=TIMEOUT) as r:
            return json.loads(r.read().decode() or "{}")
    except urllib.error.HTTPError as e:
        raw = ""
        try:
            raw = e.read().decode()[:400]
        except Exception:
            pass
        after = 0.0
        hdr = e.headers.get("Retry-After") if e.headers else None
        if hdr:
            try:
                after = float(hdr)
            except Exception:
                after = 0.0
        if not after:
            m = re.search(r'"retry(?:Delay)?"\s*:\s*"?(\d+(?:\.\d+)?)s?"?', raw)
            if m:
                after = float(m.group(1))
        code = e.code
        if code == 429:
            raise _Retry(min(60.0, after or 12.0))
        if code in (401, 403):
            raise _SkipProvider(f"{code} auth/quota")
        if code in (400, 404):
            raise _SkipProvider(f"{code} bad request/model")
        if code >= 500:
            raise _Retry(min(40.0, after or 6.0))
        raise _SkipProvider(f"http {code}")
    except (socket.timeout, TimeoutError):
        raise _Retry(4.0)
    except urllib.error.URLError as e:
        raise _Retry(5.0 if "timed out" in str(e).lower() else 8.0)
    except json.JSONDecodeError:
        raise _Retry(3.0)


def _gemini(prompt: str, images, model: str) -> str:
    key = _key("GEMINI_KEY", "GOOGLE_API_KEY", "GOOGLE_AI_KEY")
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent?key={key}"
    parts = [{"text": prompt}]
    for im in images or []:
        parts.append({"inline_data": {"mime_type": im.get("mime", "image/jpeg"), "data": im["b64"]}})
    data = _post(url, {
        "contents": [{"role": "user", "parts": parts}],
        "generationConfig": {"temperature": 0.95, "responseMimeType": "application/json", "maxOutputTokens": 16384},
    }, {})
    try:
        return data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError):
        # safety block / khaali candidate
        raise _Retry(3.0)


def _groq(prompt: str, images, model: str) -> str:
    if images:
        raise _SkipProvider("groq text-only")
    key = _key("GROQ_KEY", "GROQ_API_KEY")
    data = _post("https://api.groq.com/openai/v1/chat/completions", {
        "model": model,
        "temperature": 0.95,
        "response_format": {"type": "json_object"},
        "messages": [{"role": "user", "content": prompt}],
    }, {"Authorization": f"Bearer {key}"})
    try:
        return data["choices"][0]["message"]["content"]
    except (KeyError, IndexError):
        raise _Retry(3.0)


CALLERS = {"gemini": _gemini, "groq": _groq}


# ---------------------------------------------------------------- json handling
def parse_json(text: str) -> dict:
    """LLM ke output se JSON nikaalo — fences, extra text, trailing comma sab jhelta hai."""
    t = (text or "").strip()
    t = re.sub(r"^```(?:json)?|```$", "", t, flags=re.M).strip()
    try:
        return json.loads(t)
    except json.JSONDecodeError:
        pass
    i, j = t.find("{"), t.rfind("}")
    if i < 0 or j <= i:
        raise _BadJSON("koi JSON object nahi mila")
    chunk = t[i:j + 1]
    for attempt in (chunk, re.sub(r",\s*([}\]])", r"\1", chunk)):
        try:
            return json.loads(attempt)
        except json.JSONDecodeError as e:
            err = e
    raise _BadJSON(str(err))


def _cache_path(key: str) -> Path:
    CACHE_DIR.mkdir(parents=True, exist_ok=True)
    return CACHE_DIR / f"{key}.json"


def _cache_get(key: str):
    p = _cache_path(key)
    if not p.exists():
        return None
    try:
        d = json.loads(p.read_text(encoding="utf-8"))
    except Exception:
        return None
    if CACHE_TTL and time.time() - d.get("ts", 0) > CACHE_TTL:
        return None
    return d.get("data")


def _cache_put(key: str, data: dict):
    try:
        _cache_path(key).write_text(json.dumps({"ts": time.time(), "data": data}, ensure_ascii=False),
                                   encoding="utf-8")
    except Exception:
        pass


# ---------------------------------------------------------------- main entry
def ask_json(prompt: str, *, images=None, tag: str = "", validate=None, use_cache: bool = True) -> dict:
    """JSON maango — jo bhi ho jaye, ya valid JSON milega ya Unavailable.

    validate(dict) -> None | raise ValueError (schema galat hone par repair + next provider)
    """
    t0 = time.time()
    LAST.update({"provider": None, "model": None, "cached": False, "tries": 0, "errors": [], "ms": 0})

    sig = hashlib.sha256(
        (tag + "\x00" + prompt + "\x00" + ",".join((im.get("sha") or im.get("b64", "")[:32]) for im in images or []))
        .encode()
    ).hexdigest()[:32]
    if use_cache:
        hit = _cache_get(sig)
        if hit is not None:
            LAST.update({"provider": "cache", "cached": True, "ms": int((time.time() - t0) * 1000)})
            return hit

    chain = providers()
    if not chain:
        LAST["errors"].append("koi LLM key configured nahi (GEMINI_KEY / GROQ_KEY)")
        raise Unavailable("koi LLM key nahi")

    deadline = t0 + BUDGET
    for provider in chain:
        caller = CALLERS[provider]
        prompt_now = prompt
        repaired = False
        for model in _models(provider):
            attempt = 0
            while attempt < MAX_TRIES:
                attempt += 1
                LAST["tries"] += 1
                try:
                    text = caller(prompt_now, images, model)
                    try:
                        data = parse_json(text)
                        if validate:
                            validate(data)
                    except (_BadJSON, ValueError) as e:
                        if not repaired:
                            repaired = True
                            LAST["errors"].append(f"{provider}: json/schema ({str(e)[:80]}) -> repair")
                            prompt_now = (prompt + "\n\nTumhara pichla output valid nahi tha: " + str(e)[:200] +
                                          "\nAb sirf saaf valid JSON do, koi text/fence nahi.")
                            continue
                        raise _SkipProvider(f"json galat ({str(e)[:60]})")
                    LAST.update({"provider": provider, "model": model,
                                 "ms": int((time.time() - t0) * 1000)})
                    _cache_put(sig, data)
                    return data
                except _Retry as e:
                    if time.time() + e.after > deadline:
                        LAST["errors"].append(f"{provider}/{model}: budget khatam")
                        raise _SkipProvider("budget khatam")
                    LAST["errors"].append(f"{provider}/{model}: {e} ")
                    time.sleep(min(e.after, 20) + random.uniform(0, 1.2))
                except _SkipProvider as e:
                    LAST["errors"].append(f"{provider}/{model}: {e}")
                    break
                except Exception as e:  # koi bhi anokhi error — pipeline na ruke
                    LAST["errors"].append(f"{provider}/{model}: {type(e).__name__} {str(e)[:60]}")
                    time.sleep(2)

    raise Unavailable("; ".join(LAST["errors"])[:500])


def probe() -> list:
    """Doctor ke liye: har configured provider par ek chhota live call (model list bhi try)."""
    out = []
    for p in providers():
        t0 = time.time()
        ok_model, err = None, None
        for m in _models(p):
            try:
                CALLERS[p]('Return JSON only: {"ok": true}', None, m)
                ok_model = m
                break
            except Exception as e:
                err = f"{type(e).__name__}: {str(e)[:110]}"
        out.append({"provider": p, "ok": bool(ok_model), "model": ok_model,
                    "ms": int((time.time() - t0) * 1000), "error": None if ok_model else err})
    return out


def stats() -> dict:
    files = list(CACHE_DIR.glob("*.json")) if CACHE_DIR.exists() else []
    return {"cache_files": len(files), "cache_dir": str(CACHE_DIR), "configured": providers()}

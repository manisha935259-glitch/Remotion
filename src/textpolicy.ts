/**
 * Screen text policy — caption ke alawa screen par sirf **naam, doori, saal,
 * specific word**. Koi Hinglish sentence, tagline ya "hook" type text nahi.
 *
 * Ye module ek hi jagah decide karta hai ki koi label/card dikhega ya nahi,
 * taaki writer ne galti se bhi koi sentence label me daal diya ho to woh
 * screen par na aaye.
 */

/** Hinglish ke common filler — inme se koi bhi shabd ho to label reject. */
const FILLER = new Set([
  "ka", "ki", "ke", "ko", "se", "me", "mein", "par", "pe",
  "hai", "hain", "ho", "tha", "thi", "the", "ye", "yeh", "wo", "woh", "jo",
  "kya", "kyun", "kyunki", "kaise", "kaisa", "kaisi", "kab", "kahan",
  "aur", "ya", "bhi", "nahi", "na", "sirf", "bahut", "thoda", "zyada",
  "raha", "rahi", "rahe", "gaya", "gayi", "gaye", "jata", "jati", "kar", "karta",
  "wala", "wali", "wale", "hum", "humne", "humara", "hamara", "hamare", "humari",
  "apna", "apni", "aap", "tum", "tumhara", "mera", "meri",
  "abhi", "phir", "fir", "aaj", "kal", "yahan", "wahan", "andar", "bahar",
  "kareeb", "paas", "aage", "peeche", "upar", "neeche", "saath", "beech",
  "dikh", "dikhta", "dikhti", "dekha", "dekho", "dekh", "dikhaya",
  "hook", "intro", "outro", "scene", "shot", "part", "baat", "kissa", "kahani",
  "sach", "asli", "pehla", "pehli", "doosra", "aakhri", "shuru", "ant",
]);

/** jahan number ya unit ho — wahan Hinglish filler allowed (naam/doori/saal) */
const UNIT = /\b(light[\s-]?year|light[\s-]?years|saal|sal|km|crore|lakh|million|billion|trillion|au|kelvin|percent|%|bar|degree)\b/i;

const strip = (s: string) =>
  s
    .replace(/[·•]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export type LabelKind = "name" | "num" | "word";

/**
 * Kya ye text screen par dikh sakta hai?
 * - number/saal/doori ho → haan (jaise "6.5 BILLION SUNS", "1977", "55 MILLION LIGHT-YEARS")
 * - Hinglish filler ho → nahi (jaise "PEHLI TASVEER KA HOOK")
 * - 4 shabd se lamba ho → nahi
 * - warna proper noun maano (jaise "SAGITTARIUS A*", "EVENT HORIZON")
 */
export const allowLabel = (text?: string | null): boolean => {
  const t = strip(String(text ?? ""));
  if (!t) return false;
  if (/\d/.test(t)) return true;
  if (UNIT.test(t)) return true;
  const words = t.toLowerCase().split(/[^\p{L}\p{N}*+\-]+/u).filter(Boolean);
  if (!words.length) return false;
  if (words.length > 4) return false;
  if (words.some((w) => FILLER.has(w))) return false;
  return true;
};

/** label ka type — analytics/logs ke liye */
export const labelKind = (text?: string | null): LabelKind => {
  const t = strip(String(text ?? ""));
  if (/\d/.test(t) || UNIT.test(t)) return "num";
  if (t.split(/\s+/).length <= 1) return "word";
  return "name";
};

/**
 * Label aur caption ek hi baat keh rahe hain? (jaise label "8 TELESCOPES" aur
 * caption "8 radio telescopes") — aisa ho to label hata do, warna screen par
 * ek hi cheez do baar dikhti hai.
 */
export const sameIdea = (label: string, text: string): boolean => {
  const norm = (x: string) => x.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const lw = norm(label);
  if (!lw.length) return false;
  const tw = new Set(norm(text));
  if (!tw.size) return false;
  const hit = lw.filter((w) => tw.has(w) || (w.length > 3 && [...tw].some((t) => t.includes(w)))).length;
  return hit / lw.length >= 0.5;
};

/** card ke liye: sirf naam/number rakho, baaki kuch nahi */
export const cardText = (text?: string | null): string => {
  const t = strip(String(text ?? ""));
  return allowLabel(t) ? t : "";
};

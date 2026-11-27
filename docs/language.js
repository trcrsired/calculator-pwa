// First-run language selection.  Chinese locales pick 中文; every other
// recognised locale — and anything unrecognised or missing — picks English.

export function detectLanguage(candidates) {
  for (const candidate of Array.isArray(candidates) ? candidates : []) {
    const code = String(candidate ?? "").toLowerCase();
    if (code.startsWith("zh")) return "zh";
    if (/^[a-z]/.test(code)) return "en";
  }
  return "en";
}

export function browserLanguages() {
  try {
    return (navigator.languages && navigator.languages.length)
      ? navigator.languages : [navigator.language];
  } catch {
    return [];
  }
}

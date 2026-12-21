import i18n from 'i18next';
import vi from '@/locales/vi.json';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.5-flash'];
const CACHE_PREFIX = 'stu_i18n_cache_';

interface CachedBundle {
  version: string;
  data: Record<string, unknown>;
}

/** Deterministic fast hash of vi.json so cache invalidates automatically when source text changes. */
export function getSourceVersion(): string {
  const str = JSON.stringify(vi);
  let hash = 5381;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) + hash) ^ str.charCodeAt(i);
  }
  return (hash >>> 0).toString(36);
}

export function getCachedBundle(targetLangCode: string): Record<string, unknown> | null {
  if (targetLangCode === 'vi') return vi;
  try {
    const raw = localStorage.getItem(`${CACHE_PREFIX}${targetLangCode}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedBundle;
    if (parsed && parsed.version === getSourceVersion() && parsed.data && typeof parsed.data === 'object') {
      return parsed.data;
    }
  } catch {
    // Ignore corrupted cache
  }
  return null;
}

function saveCachedBundle(targetLangCode: string, data: Record<string, unknown>): void {
  try {
    const payload: CachedBundle = {
      version: getSourceVersion(),
      data,
    };
    localStorage.setItem(`${CACHE_PREFIX}${targetLangCode}`, JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }
}

export function applyLanguageBundle(targetLangCode: string, bundle: Record<string, unknown>): void {
  i18n.addResourceBundle(targetLangCode, 'translation', bundle, true, true);
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function translateWithGemini(
  targetLangCode: string,
  targetLangName: string
): Promise<void> {
  if (targetLangCode === 'vi') {
    await i18n.changeLanguage('vi');
    return;
  }

  // 1. Check localStorage cache first
  const cached = getCachedBundle(targetLangCode);
  if (cached) {
    applyLanguageBundle(targetLangCode, cached);
    await i18n.changeLanguage(targetLangCode);
    return;
  }

  // 2. Call Gemini API dynamically
  const apiKey = (import.meta.env.VITE_GEMINI_API_KEY as string | undefined)?.trim();
  if (!apiKey) {
    throw new Error('Thiếu biến môi trường VITE_GEMINI_API_KEY trong file .env.');
  }

  const prompt = [
    `You are a professional UI localization engineer for a university second-hand student marketplace web app ("STU Marketplace").`,
    `Translate every string VALUE in the following JSON from Vietnamese (vi) to ${targetLangName} (${targetLangCode}).`,
    `STRICT RULES:`,
    `1. Keep EVERY JSON key and nested structure IDENTICAL. Do NOT add, remove, or rename any key.`,
    `2. Preserve ALL interpolation placeholders verbatim, such as {{count}}, {{name}}, {{keyword}}, {{page}}, {{total}}, {{percent}}, {{index}}, {{title}}.`,
    `3. Preserve brand/product names like "STU", "STU Marketplace", "VNPay", "Chat", "Admin", "Moderator".`,
    `4. Keep UI strings concise, natural, and idiomatic for ${targetLangName}.`,
    `5. Return ONLY valid JSON.`,
    ``,
    JSON.stringify(vi, null, 2),
  ].join('\n');

  let lastError: Error | null = null;
  for (const model of MODELS) {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    for (let attempt = 1; attempt <= 2; attempt++) {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: 'application/json',
          },
        }),
      });

      if (response.ok) {
        const result = (await response.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = result.candidates?.[0]?.content?.parts?.[0]?.text;
        if (!rawText) {
          throw new Error(`Gemini API (${model}) trả về nội dung rỗng.`);
        }
        const translatedJson = JSON.parse(rawText) as Record<string, unknown>;
        saveCachedBundle(targetLangCode, translatedJson);
        applyLanguageBundle(targetLangCode, translatedJson);
        await i18n.changeLanguage(targetLangCode);
        return;
      }

      const errText = await response.text();
      lastError = new Error(`Gemini API (${model}) lỗi HTTP ${response.status}: ${errText}`);

      if (response.status === 503 || response.status === 429) {
        await sleep(1200 * attempt);
        continue;
      }
      break;
    }
  }

  throw lastError || new Error('Không thể kết nối tới Gemini API để dịch ngôn ngữ.');
}

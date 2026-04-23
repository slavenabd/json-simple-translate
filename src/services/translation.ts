export type TranslationProvider = 'openai' | 'deepl' | 'mymemory';

export interface TranslationConfig {
  provider: TranslationProvider;
  openaiKey?: string;
  deeplKey?: string;
  myMemoryEmail?: string;
}

const LANG_CODES: Record<string, string> = {
  english: 'en', croatian: 'hr', german: 'de', french: 'fr', spanish: 'es',
  italian: 'it', portuguese: 'pt', dutch: 'nl', polish: 'pl', russian: 'ru',
  japanese: 'ja', chinese: 'zh', korean: 'ko', arabic: 'ar', turkish: 'tr',
  swedish: 'sv', norwegian: 'no', danish: 'da', finnish: 'fi', czech: 'cs',
  slovak: 'sk', hungarian: 'hu', romanian: 'ro', bulgarian: 'bg', greek: 'el',
  ukrainian: 'uk', hebrew: 'he', thai: 'th', vietnamese: 'vi', indonesian: 'id',
};

function getLangCode(name: string): string {
  return LANG_CODES[name.toLowerCase().trim()] ?? name.slice(0, 2).toLowerCase();
}

async function translateWithOpenAI(
  apiKey: string,
  texts: Record<string, string>,
  targetLang: string
): Promise<Record<string, string>> {
  const prompt = `You are a professional localization expert. Translate the values of the following JSON object into ${targetLang}.
DO NOT change the keys. Keep formatting, newlines, and placeholders exactly the same.
Return ONLY valid JSON. Nothing else.

JSON to translate:
${JSON.stringify(texts, null, 2)}`;

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      response_format: { type: 'json_object' },
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`OpenAI error: ${response.statusText} — ${body}`);
  }

  const data = await response.json();
  try {
    return JSON.parse(data.choices[0].message.content);
  } catch {
    throw new Error('Failed to parse OpenAI response as JSON');
  }
}

async function translateWithDeepL(
  apiKey: string,
  texts: Record<string, string>,
  sourceLang: string,
  targetLang: string
): Promise<Record<string, string>> {
  const keys = Object.keys(texts);

  const response = await fetch('https://api-free.deepl.com/v2/translate', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `DeepL-Auth-Key ${apiKey}`,
    },
    body: JSON.stringify({
      text: keys.map(k => texts[k]),
      source_lang: getLangCode(sourceLang).toUpperCase(),
      target_lang: getLangCode(targetLang).toUpperCase(),
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`DeepL error: ${response.statusText} — ${body}`);
  }

  const data = await response.json();
  const result: Record<string, string> = {};
  keys.forEach((k, i) => { result[k] = data.translations[i].text; });
  return result;
}

async function translateOneWithMyMemory(
  text: string,
  sourceLang: string,
  targetLang: string,
  email?: string
): Promise<string> {
  const params = new URLSearchParams({
    q: text,
    langpair: `${getLangCode(sourceLang)}|${getLangCode(targetLang)}`,
  });
  if (email) params.set('de', email);

  const response = await fetch(`https://api.mymemory.translated.net/get?${params}`);
  if (!response.ok) throw new Error(`MyMemory error: ${response.statusText}`);

  const data = await response.json();
  if (data.responseStatus !== 200) throw new Error(`MyMemory: ${data.responseDetails}`);
  return data.responseData.translatedText as string;
}

export async function processTranslationWithBatches(
  config: TranslationConfig,
  textsToTranslate: Record<string, string>,
  sourceLang: string,
  targetLang: string,
  onProgress: (done: number) => void
): Promise<Record<string, string>> {
  const entries = Object.entries(textsToTranslate);
  const total = entries.length;
  let translatedMap: Record<string, string> = {};

  if (config.provider === 'mymemory') {
    for (let i = 0; i < total; i++) {
      const [key, value] = entries[i];
      let attempts = 0;
      while (attempts < 3) {
        try {
          translatedMap[key] = await translateOneWithMyMemory(value, sourceLang, targetLang, config.myMemoryEmail);
          break;
        } catch (err) {
          attempts++;
          if (attempts >= 3) console.error(`MyMemory failed for key "${key}":`, err);
        }
      }
      onProgress(i + 1);
      if (i < total - 1) await new Promise(r => setTimeout(r, 150));
    }
    return translatedMap;
  }

  const BATCH_SIZE = 40;
  for (let i = 0; i < total; i += BATCH_SIZE) {
    const batchObj = Object.fromEntries(entries.slice(i, i + BATCH_SIZE));
    let attempts = 0;
    while (attempts < 3) {
      try {
        const batchResult =
          config.provider === 'openai'
            ? await translateWithOpenAI(config.openaiKey ?? '', batchObj, targetLang)
            : await translateWithDeepL(config.deeplKey ?? '', batchObj, sourceLang, targetLang);
        translatedMap = { ...translatedMap, ...batchResult };
        break;
      } catch (err) {
        attempts++;
        if (attempts >= 3) {
          console.error('Failed chunk:', err);
          alert('Translation failed on a chunk. Please try again to continue.');
        }
      }
    }
    onProgress(Math.min(i + BATCH_SIZE, total));
  }

  return translatedMap;
}

import { createWorker } from 'tesseract.js';
import type { RunSurface } from '../types';
import { todayIso } from './metrics';

export interface ParsedRunDraft {
  title: string;
  date: string; // YYYY-MM-DD
  distanceKm: number;
  durationSec: number;
  avgHeartRate?: number;
  maxHeartRate?: number;
  cadenceSpm?: number;
  strideLengthCm?: number;
  surface: RunSurface;
  isRace: boolean;
  engine: 'gemini' | 'ocr';
  warning?: string;
  rawSnippet?: string;
}

// Resize & gently crop tall scrolling Mi Fitness screenshots so Safari/iOS uploads stay lightweight (~120 KB) and crisp
function prepareImageForGemini(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const isLongScreenshot = img.height > img.width * 3.5;
      const cropHeight = isLongScreenshot
        ? Math.min(img.height, Math.round(img.width * 3.8))
        : img.height;
      const maxWidth = 900;
      const scale = img.width > maxWidth ? maxWidth / img.width : 1;

      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(cropHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas no disponible'));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, img.width, cropHeight, 0, 0, canvas.width, canvas.height);

      const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
      const [, base64] = dataUrl.split(',');
      resolve({ base64: base64 || '', mimeType: 'image/jpeg' });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        const [header, base64] = result.split(',');
        const mimeMatch = header.match(/data:(.*?);base64/);
        resolve({
          base64: base64 || '',
          mimeType: mimeMatch?.[1] || file.type || 'image/jpeg',
        });
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    };
    img.src = url;
  });
}

// Crop top summary card of long Mi Fitness scrolling screenshots and upscale for crisp local OCR fallback
function preprocessForOcr(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const isLongScreenshot = img.height > img.width * 2.5;
      const cropHeight = isLongScreenshot
        ? Math.min(img.height, Math.round(img.width * 2.7))
        : img.height;
      const scale = Math.min(3, Math.max(1.5, 900 / img.width));
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(cropHeight * scale);
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        reject(new Error('Canvas no disponible'));
        return;
      }
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(img, 0, 0, img.width, cropHeight, 0, 0, canvas.width, canvas.height);

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      let darkPixels = 0;
      for (let i = 0; i < d.length; i += 16) {
        const lum = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (lum < 90) darkPixels += 1;
      }
      const isDarkBg = darkPixels > d.length / 32;
      for (let i = 0; i < d.length; i += 4) {
        let gray = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
        if (isDarkBg) gray = 255 - gray;
        gray = Math.max(0, Math.min(255, (gray - 128) * 1.45 + 128));
        d[i] = d[i + 1] = d[i + 2] = gray;
      }
      ctx.putImageData(imgData, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

async function callGeminiModel(
  model: string,
  apiKey: string,
  prompt: string,
  base64: string,
  mimeType: string
): Promise<Response> {
  const cleanModel = model.replace(/^models\//, '');
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
    cleanModel
  )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
  const body = JSON.stringify({
    contents: [
      {
        parts: [{ text: prompt }, { inlineData: { mimeType, data: base64 } }],
      },
    ],
    generationConfig: {
      temperature: 0.1,
      responseMimeType: 'application/json',
    },
  });

  // Use CORS-safelisted text/plain first so Safari/iOS skips the failing OPTIONS preflight!
  try {
    const simpleRes = await fetch(endpoint, {
      method: 'POST',
      mode: 'cors',
      credentials: 'omit',
      headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
      body,
    });
    if (simpleRes.status !== 415) {
      return simpleRes;
    }
  } catch {
    // Fall through to standard application/json request below
  }

  return fetch(endpoint, {
    method: 'POST',
    mode: 'cors',
    credentials: 'omit',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

async function discoverAvailableGeminiModels(apiKey: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey.trim())}`,
      { mode: 'cors', credentials: 'omit' }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const candidates = (json.models || [])
      .filter((m) => (m.supportedGenerationMethods || []).includes('generateContent'))
      .map((m) => (m.name || '').replace(/^models\//, ''))
      .filter(
        (name) =>
          name.startsWith('gemini-') &&
          !name.includes('embedding') &&
          !name.includes('tts') &&
          !name.includes('image') &&
          !name.includes('live') &&
          !name.includes('audio')
      );

    candidates.sort((a, b) => {
      const score = (n: string) =>
        n.includes('flash-lite')
          ? 0
          : n.includes('flash')
            ? 1
            : n.includes('helium') || n.includes('hydrogen')
              ? 2
              : 3;
      return score(a) - score(b);
    });
    return candidates.slice(0, 4);
  } catch {
    return [];
  }
}

async function parseWithGemini(file: File, apiKey: string): Promise<ParsedRunDraft> {
  const { base64, mimeType } = await prepareImageForGemini(file);
  const today = todayIso();

  const prompt = `Eres un lector experto de capturas de pantalla de entrenos de running (especialmente Mi Fitness de Xiaomi en español/catalán, Apple Salud, Garmin o relojes deportivos).
Hoy es ${today}. Analiza la imagen y devuelve SOLO un JSON válido (sin texto extra ni markdown) con este esquema exacto:
{
  "title": "string corto en español (ej: Correr al aire libre, Correr en cinta, o el nombre si aparece)",
  "date": "YYYY-MM-DD",
  "distanceKm": 5.02,
  "durationSec": 2424,
  "avgHeartRate": 144,
  "maxHeartRate": 158,
  "cadenceSpm": 156,
  "strideLengthCm": 92,
  "surface": "outdoor" | "treadmill"
}
Reglas estrictas:
- Si aparece "Correr en cinta", "cinta" o "treadmill", surface="treadmill"; en otro caso "outdoor".
- Convierte comas decimales europeas a punto (ej. "5,48 km" -> 5.48).
- Convierte la duración total (ej. "00:36:14" o "36:14") a segundos totales enteros (durationSec = 2174). Si solo aparece ritmo medio y km, calcula durationSec = round(ritmoSegPorKm * distanceKm).
- Lee la fecha exacta de la captura (ej. "2026/12/29", "29/12/2026", "29 dic"). Si no aparece año, usa el año más reciente coherente con hoy (${today}). Si no se ve ninguna fecha, usa "${today}".
- Lee la frecuencia cardíaca media (LPM/ppm/bpm) en avgHeartRate y la máxima en maxHeartRate; si no aparecen, pon null.
- Lee la cadencia media en pasos/min (pasos/min, spm, "Cadencia media", "Cadencia") como número entero en cadenceSpm; si no aparece, pon null.
- Lee la longitud media de zancada ("Zancada media", "Longitud de zancada", "Zancada") en centímetros enteros en strideLengthCm (si aparece en metros, ej. "0,92 m" o "1,05 m", multiplícalo por 100 para devolver 92 o 105); si no aparece, pon null.`;

  const preferredModels = [
    'gemini-3.5-flash-lite',
    'gemini-helium',
    'gemini-3.8-flash',
    'gemini-3.6-flash',
    'gemini-3.1-flash-lite',
    'gemini-flash-latest',
    'gemini-4-hydrogen',
  ];

  let lastStatus = 0;
  let lastErrMsg = '';
  let data: unknown = null;
  const tried = new Set<string>();

  const tryModels = async (list: string[]) => {
    for (const model of list) {
      if (tried.has(model)) continue;
      tried.add(model);
      try {
        const res = await callGeminiModel(model, apiKey, prompt, base64, mimeType);
        if (res.ok) {
          data = await res.json();
          return;
        }
        lastStatus = res.status;
        try {
          const errJson = await res.json();
          lastErrMsg = errJson?.error?.message || '';
        } catch {
          lastErrMsg = '';
        }
        if (res.status === 401 || res.status === 403) {
          return;
        }
      } catch (netErr) {
        lastErrMsg = netErr instanceof Error ? netErr.message : 'network error';
      }
    }
  };

  await tryModels(preferredModels);

  // If preferred IDs weren't found/available, dynamically discover active models for this API key
  if (!data && lastStatus !== 401 && lastStatus !== 403) {
    const discovered = await discoverAvailableGeminiModels(apiKey);
    if (discovered.length > 0) {
      await tryModels(discovered);
    }
  }

  if (!data) {
    if (lastStatus === 401 || lastStatus === 403) {
      throw new Error(`INVALID_KEY:${lastErrMsg}`);
    }
    if (lastStatus === 400 && /api.?key/i.test(lastErrMsg)) {
      throw new Error(`INVALID_KEY:${lastErrMsg}`);
    }
    if (lastStatus === 429) {
      throw new Error('QUOTA_LIMIT');
    }
    throw new Error(`GEMINI_ERR:${lastStatus}:${lastErrMsg}`);
  }

  const parts =
    (
      data as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string; thought?: boolean }> };
        }>;
      }
    )?.candidates?.[0]?.content?.parts || [];
  const text = parts
    .filter((p) => !p.thought && typeof p.text === 'string')
    .map((p) => p.text)
    .join('\n');

  const jsonMatch = text.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('PARSE_EMPTY');
  }
  const parsed = JSON.parse(jsonMatch[0]);

  const surface: RunSurface = parsed.surface === 'treadmill' ? 'treadmill' : 'outdoor';
  const distanceKm = Number(Number(parsed.distanceKm || 0).toFixed(2));
  const durationSec = Math.round(Number(parsed.durationSec || 0));
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.date || ''))
    ? String(parsed.date)
    : today;

  const rawCadence = Number(parsed.cadenceSpm);
  const cadenceSpm =
    parsed.cadenceSpm !== null &&
    parsed.cadenceSpm !== undefined &&
    Number.isFinite(rawCadence) &&
    rawCadence >= 60 &&
    rawCadence <= 260
      ? Math.round(rawCadence)
      : undefined;

  const rawStride = Number(parsed.strideLengthCm);
  const normalizedStride =
    parsed.strideLengthCm !== null &&
    parsed.strideLengthCm !== undefined &&
    Number.isFinite(rawStride)
      ? rawStride >= 0.3 && rawStride <= 2.5
        ? Math.round(rawStride * 100)
        : Math.round(rawStride)
      : NaN;
  const strideLengthCm =
    Number.isFinite(normalizedStride) && normalizedStride >= 30 && normalizedStride <= 250
      ? normalizedStride
      : undefined;

  return {
    title: String(
      parsed.title || (surface === 'treadmill' ? 'Correr en cinta' : 'Correr al aire libre')
    ).slice(0, 140),
    date,
    distanceKm: distanceKm > 0 ? distanceKm : 5,
    durationSec: durationSec > 0 ? durationSec : 1800,
    avgHeartRate:
      parsed.avgHeartRate && Number(parsed.avgHeartRate) >= 40
        ? Math.round(Number(parsed.avgHeartRate))
        : undefined,
    maxHeartRate:
      parsed.maxHeartRate && Number(parsed.maxHeartRate) >= 40
        ? Math.round(Number(parsed.maxHeartRate))
        : undefined,
    cadenceSpm,
    strideLengthCm,
    surface,
    isRace: false,
    engine: 'gemini',
  };
}

function parseOcrText(rawText: string, fileName: string, warning?: string): ParsedRunDraft {
  const text = rawText.replace(/\r/g, '\n');
  const lower = `${text} ${fileName}`.toLowerCase();

  const surface: RunSurface =
    lower.includes('cinta') || lower.includes('treadmill') ? 'treadmill' : 'outdoor';

  let date = todayIso();
  const ymd = text.match(/\b(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\b/);
  const dmy = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (ymd) {
    date = `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  } else if (dmy) {
    date = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  let distanceKm = 0;
  const distMatches = [...text.matchAll(/\b(\d{1,2}(?:[.,]\d{1,2})?)\s*km\b/gi)];
  for (const m of distMatches) {
    const val = parseFloat(m[1].replace(',', '.'));
    if (Number.isFinite(val) && val >= 0.3 && val <= 100) {
      distanceKm = Number(val.toFixed(2));
      break;
    }
  }

  let durationSec = 0;
  const hms = text.match(/\b(\d{1,2}):([0-5]\d):([0-5]\d)\b/);
  if (hms) {
    durationSec = Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  } else {
    const paceMatch = text.match(/\b(\d{1,2})['’](\d{2})["”]?/);
    if (paceMatch && distanceKm > 0) {
      const paceSec = Number(paceMatch[1]) * 60 + Number(paceMatch[2]);
      durationSec = Math.round(paceSec * distanceKm);
    }
  }

  let avgHeartRate: number | undefined;
  const hrMatch = text.match(/\b(1\d{2}|[89]\d)\s*(?:lpm|bpm|ppm)\b/i);
  if (hrMatch) {
    const hr = Number(hrMatch[1]);
    if (hr >= 70 && hr <= 220) avgHeartRate = hr;
  }

  let cadenceSpm: number | undefined;
  const cadMatch =
    text.match(/\b(1\d{2}|2[0-3]\d|[89]\d)\s*(?:pasos\/min|spm)\b/i) ||
    text.match(/cadencia[^\d]{0,18}(\d{2,3})\b/i);
  if (cadMatch) {
    const c = Number(cadMatch[1]);
    if (c >= 60 && c <= 260) cadenceSpm = Math.round(c);
  }

  let strideLengthCm: number | undefined;
  const strideCmMatch =
    text.match(/zancada[^\d]{0,18}(\d{2,3})\s*cm\b/i) ||
    text.match(/\b([5-9]\d|1\d{2})\s*cm\b/i);
  const strideMMatch = text.match(/zancada[^\d]{0,18}(\d[.,]\d{1,2})\s*m\b/i);
  if (strideCmMatch) {
    const s = Number(strideCmMatch[1]);
    if (s >= 30 && s <= 250) strideLengthCm = Math.round(s);
  } else if (strideMMatch) {
    const s = Math.round(parseFloat(strideMMatch[1].replace(',', '.')) * 100);
    if (s >= 30 && s <= 250) strideLengthCm = s;
  }

  return {
    title: surface === 'treadmill' ? 'Correr en cinta' : 'Correr al aire libre',
    date,
    distanceKm: distanceKm > 0 ? distanceKm : 5.0,
    durationSec: durationSec > 0 ? durationSec : 2100,
    avgHeartRate,
    cadenceSpm,
    strideLengthCm,
    surface,
    isRace: false,
    engine: 'ocr',
    warning,
    rawSnippet: text.trim().slice(0, 180),
  };
}

export async function parseRunningScreenshot(
  file: File,
  geminiApiKey?: string
): Promise<ParsedRunDraft> {
  let geminiWarning: string | undefined;

  if (geminiApiKey && geminiApiKey.trim().length > 10) {
    try {
      return await parseWithGemini(file, geminiApiKey);
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      if (msg.startsWith('INVALID_KEY')) {
        geminiWarning =
          'La clave de IA Gemini fue rechazada. Comprueba que está bien copiada desde AI Studio (sin espacios) y vuelve a guardarla.';
      } else if (msg === 'QUOTA_LIMIT') {
        geminiWarning =
          'Límite momentáneo de la clave gratuita de IA; espera unos segundos o reintenta.';
      } else {
        const shortDetail = msg.replace(/^GEMINI_ERR:/, 'HTTP ').slice(0, 90);
        geminiWarning = `No se pudo leer con IA Gemini (${shortDetail || 'red/modelo'}); se usó OCR local.`;
      }
    }
  }

  const processedDataUrl = await preprocessForOcr(file);
  const worker = await createWorker('spa');
  try {
    const { data } = await worker.recognize(processedDataUrl);
    return parseOcrText(data.text || '', file.name, geminiWarning);
  } finally {
    await worker.terminate();
  }
}

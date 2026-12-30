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
  surface: RunSurface;
  isRace: boolean;
  engine: 'gemini' | 'ocr';
  rawSnippet?: string;
}

function fileToBase64(file: File): Promise<{ base64: string; mimeType: string }> {
  return new Promise((resolve, reject) => {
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
  });
}

// Crop top summary card of long Mi Fitness scrolling screenshots and upscale for crisp OCR
function preprocessForOcr(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const isLongScreenshot = img.height > img.width * 2.5;
      const cropHeight = isLongScreenshot ? Math.min(img.height, Math.round(img.width * 2.7)) : img.height;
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

      // Boost contrast and invert dark Mi Fitness background so Tesseract reads white text cleanly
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
        // Gentle contrast stretch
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

async function parseWithGemini(file: File, apiKey: string): Promise<ParsedRunDraft> {
  const { base64, mimeType } = await fileToBase64(file);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(
    apiKey.trim()
  )}`;

  const prompt = `Lee esta captura de pantalla de un entreno de running (Mi Fitness / Strava / Apple Salud).
Devuelve SOLO un JSON válido sin texto extra ni bloques markdown con este formato exacto:
{
  "title": "string corto en español (ej: Aire libre o Correr en cinta)",
  "date": "YYYY-MM-DD",
  "distanceKm": 5.02,
  "durationSec": 2424,
  "avgHeartRate": 144,
  "maxHeartRate": 158,
  "surface": "outdoor" | "treadmill"
}
Reglas:
- Si pone "Correr en cinta" o "cinta", surface="treadmill", si no "outdoor".
- Convierte comas decimales (ej. 5,48 km -> 5.48).
- Convierte duración HH:MM:SS o MM:SS a segundos totales (durationSec).
- Si no aparece FC media o máx, pon null.`;

  const res = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [
        {
          parts: [
            { text: prompt },
            { inline_data: { mime_type: mimeType, data: base64 } },
          ],
        },
      ],
      generationConfig: {
        temperature: 0.1,
        responseMimeType: 'application/json',
      },
    }),
  });

  if (!res.ok) {
    throw new Error(`Gemini (${res.status})`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  const jsonMatch = text.match(/\{[\s\S]*\}/);
  const parsed = JSON.parse(jsonMatch ? jsonMatch[0] : text);

  const surface: RunSurface = parsed.surface === 'treadmill' ? 'treadmill' : 'outdoor';
  const distanceKm = Number(Number(parsed.distanceKm || 0).toFixed(2));
  const durationSec = Math.round(Number(parsed.durationSec || 0));
  const date = /^\d{4}-\d{2}-\d{2}$/.test(String(parsed.date || ''))
    ? String(parsed.date)
    : todayIso();

  return {
    title:
      String(parsed.title || (surface === 'treadmill' ? 'Correr en cinta' : 'Correr al aire libre')).slice(
        0,
        140
      ),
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
    surface,
    isRace: false,
    engine: 'gemini',
  };
}

function parseOcrText(rawText: string, fileName: string): ParsedRunDraft {
  const text = rawText.replace(/\r/g, '\n');
  const lower = `${text} ${fileName}`.toLowerCase();

  const surface: RunSurface = lower.includes('cinta') || lower.includes('treadmill')
    ? 'treadmill'
    : 'outdoor';

  // Date: YYYY/MM/DD or YYYY-MM-DD or DD/MM/YYYY
  let date = todayIso();
  const ymd = text.match(/\b(20\d{2})[/-](\d{1,2})[/-](\d{1,2})\b/);
  const dmy = text.match(/\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/);
  if (ymd) {
    date = `${ymd[1]}-${ymd[2].padStart(2, '0')}-${ymd[3].padStart(2, '0')}`;
  } else if (dmy) {
    date = `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }

  // Distance: e.g. "5,48 km" or "8,01km" or "2,5 km"
  let distanceKm = 0;
  const distMatches = [...text.matchAll(/\b(\d{1,2}(?:[.,]\d{1,2})?)\s*km\b/gi)];
  for (const m of distMatches) {
    const val = parseFloat(m[1].replace(',', '.'));
    if (Number.isFinite(val) && val >= 0.3 && val <= 100) {
      distanceKm = Number(val.toFixed(2));
      break;
    }
  }

  // Duration: HH:MM:SS (e.g. 00:47:11)
  let durationSec = 0;
  const hms = text.match(/\b(\d{1,2}):([0-5]\d):([0-5]\d)\b/);
  if (hms) {
    durationSec = Number(hms[1]) * 3600 + Number(hms[2]) * 60 + Number(hms[3]);
  } else {
    // Fallback pace M'SS" * distanceKm
    const paceMatch = text.match(/\b(\d{1,2})['’](\d{2})["”]?/);
    if (paceMatch && distanceKm > 0) {
      const paceSec = Number(paceMatch[1]) * 60 + Number(paceMatch[2]);
      durationSec = Math.round(paceSec * distanceKm);
    }
  }

  // Heart rate: e.g. "145 LPM" or "145 bpm"
  let avgHeartRate: number | undefined;
  const hrMatch = text.match(/\b(1\d{2}|[89]\d)\s*(?:lpm|bpm)\b/i);
  if (hrMatch) {
    const hr = Number(hrMatch[1]);
    if (hr >= 70 && hr <= 220) avgHeartRate = hr;
  }

  return {
    title: surface === 'treadmill' ? 'Correr en cinta' : 'Correr al aire libre',
    date,
    distanceKm: distanceKm > 0 ? distanceKm : 5.0,
    durationSec: durationSec > 0 ? durationSec : 2100,
    avgHeartRate,
    surface,
    isRace: false,
    engine: 'ocr',
    rawSnippet: text.trim().slice(0, 180),
  };
}

export async function parseRunningScreenshot(
  file: File,
  geminiApiKey?: string
): Promise<ParsedRunDraft> {
  if (geminiApiKey && geminiApiKey.trim().length > 10) {
    try {
      return await parseWithGemini(file, geminiApiKey);
    } catch {
      // Fall back transparently to local browser OCR
    }
  }

  const processedDataUrl = await preprocessForOcr(file);
  const worker = await createWorker('spa');
  try {
    const { data } = await worker.recognize(processedDataUrl);
    return parseOcrText(data.text || '', file.name);
  } finally {
    await worker.terminate();
  }
}

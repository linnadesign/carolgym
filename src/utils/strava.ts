import type { Run, StravaConfig } from '../types';

export interface StravaTokenResponse {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  athlete?: {
    firstname?: string;
    lastname?: string;
  };
}

export interface StravaActivityRaw {
  id: number;
  name: string;
  sport_type?: string;
  type?: string;
  start_date_local: string;
  distance: number; // meters
  moving_time: number; // seconds
  elapsed_time: number;
  total_elevation_gain?: number;
  average_heartrate?: number;
  max_heartrate?: number;
}

export function getStravaRedirectUri(): string {
  const url = new URL(window.location.href);
  url.search = '';
  url.hash = '';
  return url.toString();
}

export function buildStravaAuthUrl(clientId: string): string {
  const redirectUri = getStravaRedirectUri();
  const params = new URLSearchParams({
    client_id: clientId.trim(),
    redirect_uri: redirectUri,
    response_type: 'code',
    approval_prompt: 'auto',
    scope: 'read,activity:read_all',
  });
  return `https://www.strava.com/oauth/authorize?${params.toString()}`;
}

export async function exchangeStravaCode(
  clientId: string,
  clientSecret: string,
  code: string
): Promise<StravaTokenResponse> {
  const res = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId.trim(),
      client_secret: clientSecret.trim(),
      code: code.trim(),
      grant_type: 'authorization_code',
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`Error al conectar con Strava (${res.status}): ${txt.slice(0, 160)}`);
  }
  return res.json();
}

export async function refreshStravaToken(
  clientId: string,
  clientSecret: string,
  refreshToken: string
): Promise<StravaTokenResponse> {
  const res = await fetch('https://www.strava.com/oauth/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_id: clientId.trim(),
      client_secret: clientSecret.trim(),
      refresh_token: refreshToken.trim(),
      grant_type: 'refresh_token',
    }),
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(`No se pudo renovar el token de Strava (${res.status}): ${txt.slice(0, 160)}`);
  }
  return res.json();
}

const RUN_TYPES = new Set(['Run', 'TrailRun', 'VirtualRun', 'Treadmill']);

export async function fetchStravaRuns(
  config: StravaConfig
): Promise<{
  runs: Omit<Run, 'id' | 'ownerId' | 'createdAt'>[];
  updatedTokens?: Partial<StravaConfig>;
}> {
  let accessToken = config.accessToken || '';
  let updatedTokens: Partial<StravaConfig> | undefined;

  const nowSec = Math.floor(Date.now() / 1000);
  const needsRefresh = !accessToken || (config.expiresAt && config.expiresAt < nowSec + 300);

  if (needsRefresh) {
    if (config.clientId && config.clientSecret && config.refreshToken) {
      const refreshed = await refreshStravaToken(
        config.clientId,
        config.clientSecret,
        config.refreshToken
      );
      accessToken = refreshed.access_token;
      updatedTokens = {
        accessToken: refreshed.access_token,
        refreshToken: refreshed.refresh_token,
        expiresAt: refreshed.expires_at,
      };
    } else if (!accessToken) {
      throw new Error('Falta conectar Strava o pegar un Access Token válido.');
    }
  }

  const endpoints = [
    'https://www.strava.com/api/v3/athlete/activities?per_page=100&page=1',
    'https://api-v3.strava.com/athlete/activities?per_page=100&page=1',
  ];

  let activities: StravaActivityRaw[] | null = null;
  let lastErr: Error | null = null;

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, {
        headers: { Authorization: `Bearer ${accessToken}` },
      });
      if (!res.ok) {
        const body = await res.text();
        lastErr = new Error(`Strava API (${res.status}): ${body.slice(0, 160)}`);
        continue;
      }
      activities = await res.json();
      break;
    } catch (err) {
      lastErr = err instanceof Error ? err : new Error(String(err));
    }
  }

  if (!activities) {
    throw lastErr || new Error('No se pudieron obtener las actividades de Strava.');
  }

  const runs = activities
    .filter((a) => RUN_TYPES.has(a.sport_type || a.type || ''))
    .filter((a) => a.distance > 100 && a.moving_time > 30)
    .map((a) => {
      const distanceKm = Number((a.distance / 1000).toFixed(2));
      const durationSec = Math.round(a.moving_time);
      const paceSecPerKm = Math.round(durationSec / Math.max(0.1, distanceKm));
      const date = (a.start_date_local || '').slice(0, 10);
      return {
        title: (a.name || 'Carrera Strava').slice(0, 140),
        date,
        distanceKm,
        durationSec,
        paceSecPerKm,
        elevationGainM: a.total_elevation_gain ? Math.round(a.total_elevation_gain) : undefined,
        avgHeartRate: a.average_heartrate ? Math.round(a.average_heartrate) : undefined,
        maxHeartRate: a.max_heartrate ? Math.round(a.max_heartrate) : undefined,
        source: 'strava' as const,
        stravaId: String(a.id),
      };
    });

  return { runs, updatedTokens };
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function parseImportedRunsFile(
  fileName: string,
  text: string
): Omit<Run, 'id' | 'ownerId' | 'createdAt'>[] {
  const lower = fileName.toLowerCase();

  // 1. JSON (Strava API JSON export)
  if (lower.endsWith('.json')) {
    const parsed = JSON.parse(text);
    const arr = Array.isArray(parsed) ? parsed : [parsed];
    const result: Omit<Run, 'id' | 'ownerId' | 'createdAt'>[] = [];
    for (const item of arr) {
      const distM = Number(item.distance || 0);
      const distKm = item.distanceKm
        ? Number(item.distanceKm)
        : distM > 200
          ? Number((distM / 1000).toFixed(2))
          : Number(distM.toFixed(2));
      const durSec = Math.round(Number(item.moving_time || item.durationSec || item.elapsed_time || 0));
      const rawDate = String(item.start_date_local || item.date || '').slice(0, 10);
      if (distKm > 0 && durSec > 0 && /^\d{4}-\d{2}-\d{2}$/.test(rawDate)) {
        result.push({
          title: String(item.name || item.title || 'Carrera importada').slice(0, 140),
          date: rawDate,
          distanceKm: distKm,
          durationSec: durSec,
          paceSecPerKm: Math.round(durSec / distKm),
          elevationGainM: item.total_elevation_gain
            ? Math.round(Number(item.total_elevation_gain))
            : undefined,
          avgHeartRate: item.average_heartrate ? Math.round(Number(item.average_heartrate)) : undefined,
          source: 'import',
          stravaId: item.id ? String(item.id) : undefined,
        });
      }
    }
    return result;
  }

  // 2. GPX file (single run)
  if (lower.endsWith('.gpx')) {
    const parser = new DOMParser();
    const xml = parser.parseFromString(text, 'application/xml');
    const nameEl = xml.querySelector('trk > name, metadata > name');
    const trkpts = Array.from(xml.querySelectorAll('trkpt'));
    if (trkpts.length < 2) return [];

    let distKm = 0;
    let elevGain = 0;
    let prevLat = 0;
    let prevLon = 0;
    let prevEle: number | null = null;
    let firstTime: Date | null = null;
    let lastTime: Date | null = null;

    trkpts.forEach((pt, idx) => {
      const lat = parseFloat(pt.getAttribute('lat') || '0');
      const lon = parseFloat(pt.getAttribute('lon') || '0');
      const eleEl = pt.querySelector('ele');
      const ele = eleEl ? parseFloat(eleEl.textContent || '0') : null;
      const timeEl = pt.querySelector('time');
      const t = timeEl?.textContent ? new Date(timeEl.textContent) : null;

      if (t && !Number.isNaN(t.getTime())) {
        if (!firstTime) firstTime = t;
        lastTime = t;
      }

      if (idx > 0) {
        distKm += haversineKm(prevLat, prevLon, lat, lon);
        if (ele !== null && prevEle !== null && ele - prevEle > 0.5) {
          elevGain += ele - prevEle;
        }
      }
      prevLat = lat;
      prevLon = lon;
      prevEle = ele;
    });

    const durationSec =
      firstTime && lastTime
        ? Math.max(60, Math.round(((lastTime as Date).getTime() - (firstTime as Date).getTime()) / 1000))
        : Math.round(distKm * 360);
    const dateIso = firstTime
      ? (firstTime as Date).toISOString().slice(0, 10)
      : new Date().toISOString().slice(0, 10);

    if (distKm < 0.2) return [];
    const roundedKm = Number(distKm.toFixed(2));
    return [
      {
        title: (nameEl?.textContent?.trim() || fileName.replace(/\.gpx$/i, '')).slice(0, 140),
        date: dateIso,
        distanceKm: roundedKm,
        durationSec,
        paceSecPerKm: Math.round(durationSec / roundedKm),
        elevationGainM: elevGain > 0 ? Math.round(elevGain) : undefined,
        source: 'import',
      },
    ];
  }

  // 3. Strava activities.csv export
  if (lower.endsWith('.csv')) {
    const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
    if (lines.length < 2) return [];
    const headers = lines[0].split(',').map((h) => h.replace(/^"|"$/g, '').trim().toLowerCase());
    const idxName = headers.findIndex((h) => h.includes('activity name') || h === 'name' || h === 'title');
    const idxType = headers.findIndex((h) => h.includes('activity type') || h === 'type');
    const idxDate = headers.findIndex((h) => h.includes('activity date') || h === 'date');
    const idxDist = headers.findIndex((h) => h === 'distance');
    const idxTime = headers.findIndex((h) => h.includes('moving time') || h.includes('elapsed time'));
    const idxElev = headers.findIndex((h) => h.includes('elevation gain'));
    const idxHr = headers.findIndex((h) => h.includes('average heart rate'));

    const runs: Omit<Run, 'id' | 'ownerId' | 'createdAt'>[] = [];
    for (let i = 1; i < lines.length; i++) {
      const cols = lines[i].match(/(".*?"|[^",\s]+)(?=\s*,|\s*$)/g)?.map((c) => c.replace(/^"|"$/g, '')) ||
        lines[i].split(',');
      const typeVal = idxType >= 0 ? (cols[idxType] || '').toLowerCase() : 'run';
      if (!typeVal.includes('run') && !typeVal.includes('carrer')) continue;

      const rawDist = parseFloat(cols[idxDist] || '0');
      const distanceKm = rawDist > 100 ? Number((rawDist / 1000).toFixed(2)) : Number(rawDist.toFixed(2));
      const durationSec = Math.round(parseFloat(cols[idxTime] || '0'));
      const parsedDate = new Date(cols[idxDate] || '');
      const dateIso = !Number.isNaN(parsedDate.getTime())
        ? parsedDate.toISOString().slice(0, 10)
        : '';

      if (distanceKm > 0 && durationSec > 0 && /^\d{4}-\d{2}-\d{2}$/.test(dateIso)) {
        runs.push({
          title: (cols[idxName] || 'Carrera Strava').slice(0, 140),
          date: dateIso,
          distanceKm,
          durationSec,
          paceSecPerKm: Math.round(durationSec / distanceKm),
          elevationGainM: idxElev >= 0 && cols[idxElev] ? Math.round(parseFloat(cols[idxElev])) : undefined,
          avgHeartRate: idxHr >= 0 && cols[idxHr] ? Math.round(parseFloat(cols[idxHr])) : undefined,
          source: 'import',
        });
      }
    }
    return runs;
  }

  return [];
}

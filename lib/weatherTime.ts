import type { WeatherData } from "./weather";

interface ParsedWeatherTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
  millisecond: number;
  wallTimeMs: number;
  explicitOffsetSeconds: number | null;
}

function parseWeatherTime(value: string | null | undefined): ParsedWeatherTime | null {
  if (!value) return null;

  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(Z|[+-]\d{2}:?\d{2})?$/i
  );
  if (!match) return null;

  const [, yearText, monthText, dayText, hourText, minuteText, secondText = "0", fraction = "", offsetText] = match;
  const parts = {
    year: Number(yearText),
    month: Number(monthText),
    day: Number(dayText),
    hour: Number(hourText),
    minute: Number(minuteText),
    second: Number(secondText),
    millisecond: Number((fraction + "000").slice(0, 3)),
  };

  if (
    parts.month < 1 || parts.month > 12 ||
    parts.day < 1 || parts.day > 31 ||
    parts.hour > 23 || parts.minute > 59 || parts.second > 59
  ) {
    return null;
  }

  const wallTime = new Date(0);
  wallTime.setUTCFullYear(parts.year, parts.month - 1, parts.day);
  wallTime.setUTCHours(parts.hour, parts.minute, parts.second, parts.millisecond);
  if (
    wallTime.getUTCFullYear() !== parts.year ||
    wallTime.getUTCMonth() !== parts.month - 1 ||
    wallTime.getUTCDate() !== parts.day
  ) {
    return null;
  }

  let explicitOffsetSeconds: number | null = null;
  if (offsetText) {
    if (offsetText.toUpperCase() === "Z") {
      explicitOffsetSeconds = 0;
    } else {
      const offsetMatch = offsetText.match(/^([+-])(\d{2}):?(\d{2})$/);
      if (!offsetMatch) return null;
      const offsetHours = Number(offsetMatch[2]);
      const offsetMinutes = Number(offsetMatch[3]);
      if (offsetHours > 23 || offsetMinutes > 59) return null;
      const magnitude = offsetHours * 3600 + offsetMinutes * 60;
      explicitOffsetSeconds = offsetMatch[1] === "+" ? magnitude : -magnitude;
    }
  }

  return {
    ...parts,
    wallTimeMs: wallTime.getTime(),
    explicitOffsetSeconds,
  };
}

function isValidTimeZone(value: string | null | undefined): value is string {
  if (!value) return false;
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function getOffsetSeconds(value: number | null | undefined): number | null {
  return typeof value === "number" && Number.isFinite(value) && Math.abs(value) <= 24 * 60 * 60
    ? value
    : null;
}

function getPartsAtTimeZone(date: Date, timeZone: string): ParsedWeatherTime | null {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hourCycle: "h23",
    }).formatToParts(date);
    const read = (type: Intl.DateTimeFormatPartTypes) =>
      Number(parts.find((part) => part.type === type)?.value);
    const year = read("year");
    const month = read("month");
    const day = read("day");
    const hour = read("hour");
    const minute = read("minute");
    const second = read("second");
    if ([year, month, day, hour, minute, second].some((part) => !Number.isFinite(part))) return null;

    return {
      year,
      month,
      day,
      hour,
      minute,
      second,
      millisecond: 0,
      wallTimeMs: Date.UTC(year, month - 1, day, hour, minute, second),
      explicitOffsetSeconds: null,
    };
  } catch {
    return null;
  }
}

function getTimeZoneOffsetSeconds(epochMs: number, timeZone: string): number | null {
  const roundedEpochMs = Math.floor(epochMs / 1000) * 1000;
  const localParts = getPartsAtTimeZone(new Date(roundedEpochMs), timeZone);
  if (!localParts) return null;
  return (localParts.wallTimeMs - roundedEpochMs) / 1000;
}

function localTimeToEpochMs(parts: ParsedWeatherTime, timeZone: string): number | null {
  let epochMs = parts.wallTimeMs;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const offsetSeconds = getTimeZoneOffsetSeconds(epochMs, timeZone);
    if (offsetSeconds === null) return null;
    const adjustedEpochMs = parts.wallTimeMs - offsetSeconds * 1000;
    if (adjustedEpochMs === epochMs) break;
    epochMs = adjustedEpochMs;
  }

  const check = getPartsAtTimeZone(new Date(epochMs), timeZone);
  if (
    !check || check.year !== parts.year || check.month !== parts.month || check.day !== parts.day ||
    check.hour !== parts.hour || check.minute !== parts.minute || check.second !== parts.second
  ) {
    return null;
  }
  return epochMs;
}

function getWeatherTimeEpochMs(weather: WeatherData, parts: ParsedWeatherTime): number | null {
  if (parts.explicitOffsetSeconds !== null) {
    return parts.wallTimeMs - parts.explicitOffsetSeconds * 1000;
  }

  const offsetSeconds = getOffsetSeconds(weather.utcOffsetSeconds);
  if (offsetSeconds !== null) return parts.wallTimeMs - offsetSeconds * 1000;

  if (isValidTimeZone(weather.timezone)) {
    return localTimeToEpochMs(parts, weather.timezone);
  }
  return null;
}

function formatWithTimeZone(date: Date, timeZone: string): string | null {
  try {
    return new Intl.DateTimeFormat(undefined, {
      timeZone,
      month: "short",
      day: "numeric",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short",
    }).format(date);
  } catch {
    return null;
  }
}

function formatUtcWallTime(epochMs: number): string {
  return new Intl.DateTimeFormat(undefined, {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(epochMs));
}

function formatOffset(offsetSeconds: number): string {
  const sign = offsetSeconds >= 0 ? "+" : "-";
  const totalMinutes = Math.floor(Math.abs(offsetSeconds) / 60);
  const hours = String(Math.floor(totalMinutes / 60)).padStart(2, "0");
  const minutes = String(totalMinutes % 60).padStart(2, "0");
  return `UTC${sign}${hours}:${minutes}`;
}

/** Formats Open-Meteo's valid time without interpreting it in the browser timezone. */
export function formatWeatherUpdatedAt(weather: WeatherData): string | null {
  const parts = parseWeatherTime(weather.currentTime);
  if (!parts) return null;

  const epochMs = getWeatherTimeEpochMs(weather, parts);
  if (epochMs !== null && isValidTimeZone(weather.timezone)) {
    return formatWithTimeZone(new Date(epochMs), weather.timezone);
  }

  const offsetSeconds = parts.explicitOffsetSeconds ?? getOffsetSeconds(weather.utcOffsetSeconds);
  if (epochMs !== null && offsetSeconds !== null) {
    return `${formatUtcWallTime(epochMs + offsetSeconds * 1000)} ${formatOffset(offsetSeconds)}`;
  }

  // Open-Meteo formats current.time in the requested timezone. If timezone
  // metadata is missing, preserve those wall-clock fields without using the
  // browser's timezone or inventing an offset.
  return formatUtcWallTime(parts.wallTimeMs);
}

/** Returns the hour at the weather location for recommendation day/night rules. */
export function getWeatherLocationHour(weather: WeatherData | null): number | null {
  if (!weather) return null;

  const parts = parseWeatherTime(weather.currentTime);
  if (!parts) return null;

  const epochMs = getWeatherTimeEpochMs(weather, parts);
  if (epochMs !== null && isValidTimeZone(weather.timezone)) {
    try {
      const hour = Number(
        new Intl.DateTimeFormat("en-US", {
          timeZone: weather.timezone,
          hour: "2-digit",
          hourCycle: "h23",
        }).format(new Date(epochMs))
      );
      return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
    } catch {
      return parts.hour;
    }
  }

  const offsetSeconds = parts.explicitOffsetSeconds ?? getOffsetSeconds(weather.utcOffsetSeconds);
  if (epochMs !== null && offsetSeconds !== null) {
    return new Date(epochMs + offsetSeconds * 1000).getUTCHours();
  }

  // timezone=auto makes the timestamp's wall-clock hour location-local; use
  // it as a deterministic fallback when timezone metadata is malformed.
  return parts.hour;
}

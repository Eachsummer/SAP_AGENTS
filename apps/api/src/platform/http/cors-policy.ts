const localCorsOrigins = ["http://localhost:3000", "http://127.0.0.1:3000"];

type CorsOriginOptions = {
  allowPrivateNetwork?: boolean;
  webPort?: string;
};

export function getAllowedCorsOrigins(value = process.env.CORS_ALLOWED_ORIGINS): string[] {
  if (!value?.trim()) return localCorsOrigins;
  return [...new Set(value.split(",").map((origin) => origin.trim()).filter(Boolean))];
}

export function isCorsOriginAllowed(
  origin: string | undefined,
  allowedOrigins: readonly string[],
  options: CorsOriginOptions = {}
) {
  if (origin === undefined || allowedOrigins.includes(origin)) return true;
  if (!options.allowPrivateNetwork) return false;
  return isPrivateNetworkWebOrigin(origin, options.webPort ?? "3000");
}

function isPrivateNetworkWebOrigin(origin: string, webPort: string) {
  try {
    const url = new URL(origin);
    if (!["http:", "https:"].includes(url.protocol) || url.port !== webPort) return false;
    const octets = url.hostname.split(".").map(Number);
    if (octets.length !== 4 || octets.some((octet) => !Number.isInteger(octet) || octet < 0 || octet > 255)) return false;
    return octets[0] === 10
      || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31)
      || (octets[0] === 192 && octets[1] === 168);
  } catch {
    return false;
  }
}

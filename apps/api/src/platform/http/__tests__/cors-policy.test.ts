import { describe, expect, it } from "vitest";
import { getAllowedCorsOrigins, isCorsOriginAllowed } from "../cors-policy.js";

describe("API CORS policy", () => {
  it("allows local web defaults and rejects arbitrary origins", () => {
    const origins = getAllowedCorsOrigins(undefined);
    expect(isCorsOriginAllowed("http://localhost:3000", origins)).toBe(true);
    expect(isCorsOriginAllowed("https://attacker.example", origins)).toBe(false);
    expect(isCorsOriginAllowed(undefined, origins)).toBe(true);
  });

  it("allows the local private-network portal only when LAN access is enabled", () => {
    const origins = getAllowedCorsOrigins(undefined);
    expect(isCorsOriginAllowed("http://10.33.163.138:3000", origins, { allowPrivateNetwork: true })).toBe(true);
    expect(isCorsOriginAllowed("http://10.33.163.138:3100", origins, { allowPrivateNetwork: true })).toBe(false);
    expect(isCorsOriginAllowed("https://attacker.example", origins, { allowPrivateNetwork: true })).toBe(false);
    expect(isCorsOriginAllowed("http://10.33.163.138:3000", origins, { allowPrivateNetwork: false })).toBe(false);
  });

  it("uses the configured comma-separated allowlist", () => {
    const origins = getAllowedCorsOrigins("https://portal.example, https://admin.example");
    expect(origins).toEqual(["https://portal.example", "https://admin.example"]);
    expect(isCorsOriginAllowed("http://localhost:3000", origins)).toBe(false);
  });
});

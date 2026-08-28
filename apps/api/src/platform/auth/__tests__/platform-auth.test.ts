import "reflect-metadata";
import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { PlatformCapabilitiesController } from "../../capabilities/platform-capabilities.controller.js";
import { PlatformCapabilitiesService } from "../../capabilities/platform-capabilities.service.js";
import { PlatformConfigController } from "../../config/platform-config.controller.js";
import { PlatformConfigService } from "../../config/platform-config.service.js";
import { PlatformAuthController } from "../platform-auth.controller.js";
import { PlatformAuthService } from "../platform-auth.service.js";

describe("Platform auth and role policy", () => {
  it("logs in the two mock platform users without returning secrets", () => {
    const service = new PlatformAuthService();

    const admin = service.login({ userId: "admin" });
    const user = service.login({ userId: "user" });

    expect(admin.user).toMatchObject({ role: "admin", domainAccount: "corp\\platform.admin" });
    expect(user.user).toMatchObject({ role: "user", domainAccount: "corp\\procure.user" });
    expect(Date.parse(admin.expiresAt)).toBeGreaterThan(Date.parse(admin.issuedAt));
    expect(Date.parse(admin.expiresAt) - Date.parse(admin.issuedAt)).toBe(12 * 60 * 60 * 1000);
    expect(JSON.stringify({ admin, user })).not.toMatch(/password|apiKey|token|Authorization/i);
  });

  it("rejects unknown mock users", () => {
    const service = new PlatformAuthService();

    expect(() => service.login({ userId: "unknown" })).toThrow(UnauthorizedException);
  });

  it("exposes auth routes under platform-auth", () => {
    expect(Reflect.getMetadata("path", PlatformAuthController)).toBe("platform-auth");
  });

  it("allows only administrators to use platform configuration APIs", () => {
    const controller = new PlatformConfigController(new PlatformConfigService());

    expect(controller.getSummary("admin").sapSystem.systemKey).toBe("s4-dev-300");
    expect(() => controller.getSummary("user")).toThrow(ForbiddenException);
    expect(() => controller.activateSapSystem("s4-test-600", "user")).toThrow(ForbiddenException);
  });

  it("allows only administrators to view platform capability governance APIs", () => {
    const controller = new PlatformCapabilitiesController(new PlatformCapabilitiesService());

    expect(controller.getSummary("admin").agents[0]?.agentKey).toBe("procure-flow");
    expect(() => controller.getSummary("user")).toThrow(ForbiddenException);
    expect(() => controller.getSkills("user")).toThrow(ForbiddenException);
  });
});

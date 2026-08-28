import { ForbiddenException } from "@nestjs/common";
import type { PlatformUserRole } from "@sap-agents/shared";

export function assertAdminRole(role?: string): asserts role is PlatformUserRole {
  if (role !== "admin") {
    throw new ForbiddenException("Administrator role is required for platform governance and system configuration APIs.");
  }
}

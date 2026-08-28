import { Injectable, UnauthorizedException } from "@nestjs/common";
import { mockPlatformUsers, type PlatformSession } from "@sap-agents/shared";

const internalPilotSessionTtlMs = 12 * 60 * 60 * 1000;

@Injectable()
export class PlatformAuthService {
  listUsers() {
    return mockPlatformUsers;
  }

  login(input: { userId?: string }): PlatformSession {
    const user = mockPlatformUsers.find((item) => item.id === input.userId);
    if (!user) {
      throw new UnauthorizedException("Unknown platform mock user.");
    }
    const issuedAt = new Date();
    return {
      user,
      issuedAt: issuedAt.toISOString(),
      expiresAt: new Date(issuedAt.getTime() + internalPilotSessionTtlMs).toISOString()
    };
  }
}

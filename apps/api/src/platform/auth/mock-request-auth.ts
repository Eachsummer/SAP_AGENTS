import { ForbiddenException, UnauthorizedException } from "@nestjs/common";
import { mockPlatformUsers, type PlatformUser } from "@sap-agents/shared";

export function authenticateMockRequest(role?: string, account?: string): PlatformUser {
  // Header-backed mock identity for the internal pilot only; replace with company SSO before production.
  if (!role || !account) {
    throw new UnauthorizedException("Mock platform authentication headers are required.");
  }

  const user = mockPlatformUsers.find((candidate) => candidate.domainAccount === account);
  if (!user || user.role !== role) {
    throw new UnauthorizedException("Unknown or mismatched mock platform identity.");
  }
  return user;
}

export function assertMockActor(actor: string | undefined, user: PlatformUser) {
  if (actor && actor !== user.domainAccount) {
    throw new ForbiddenException("Request actor must match the authenticated mock account.");
  }
}

import type { SapSystemConfigSummary, ToolContext } from "@sap-agents/shared";
import { SapRfcClient } from "./sap-rfc.client.js";

type SapCredential = {
  username: string;
  password: string;
};

type SapExecutorFactoryOptions = {
  fetchImpl?: typeof fetch;
  resolveCredential?: (credentialRef: string) => SapCredential | undefined;
};

export function createSapExecutorFromSystem(
  sapSystem: SapSystemConfigSummary,
  options: SapExecutorFactoryOptions = {}
): ToolContext["sapExecutor"] | undefined {
  if (sapSystem.useMockTools) return undefined;
  if (!isRealSapEndpointConfigured(sapSystem) || !isRealSapCredentialReference(sapSystem.credentialRef)) return undefined;

  const credential = (options.resolveCredential ?? resolveCredentialFromEnv)(sapSystem.credentialRef);
  if (!credential) return undefined;

  const client = new SapRfcClient({
    endpoint: `${sapSystem.baseUrl}${sapSystem.soapRfcPath}`,
    client: sapSystem.client,
    username: credential.username,
    password: credential.password,
    fetchImpl: options.fetchImpl
  });

  return {
    call: (params) => client.call(params)
  };
}

export function isRealSapEndpointConfigured(sapSystem: Pick<SapSystemConfigSummary, "baseUrl" | "soapRfcPath" | "client">) {
  if (!sapSystem.baseUrl || !sapSystem.soapRfcPath || !sapSystem.client) return false;
  try {
    const url = new URL(sapSystem.baseUrl);
    if (!/^https?:$/.test(url.protocol)) return false;
    if (/(^|[.-])example([.-]|$)/i.test(url.hostname)) return false;
    return sapSystem.soapRfcPath.startsWith("/");
  } catch {
    return false;
  }
}

export function isRealSapCredentialReference(credentialRef: string) {
  return Boolean(credentialRef) && !/^(mock(?:-secret)?|placeholder|example):/i.test(credentialRef);
}

export function getSapCredentialEnvKeys(credentialRef: string) {
  const key = credentialRef
    .replace(/^[^:]+:/, "")
    .replace(/[^a-zA-Z0-9]+/g, "_")
    .toUpperCase();
  return {
    usernameKey: `SAP_CREDENTIAL_${key}_USERNAME`,
    passwordKey: `SAP_CREDENTIAL_${key}_PASSWORD`
  };
}

function resolveCredentialFromEnv(credentialRef: string): SapCredential | undefined {
  const { usernameKey, passwordKey } = getSapCredentialEnvKeys(credentialRef);
  const username = process.env[usernameKey];
  const password = process.env[passwordKey];
  if (!username || !password) return undefined;
  return { username, password };
}

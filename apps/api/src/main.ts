import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { loadLocalEnv } from "./platform/config/load-local-env.js";
import { getAllowedCorsOrigins, isCorsOriginAllowed } from "./platform/http/cors-policy.js";

loadLocalEnv();
const port = Number(process.env.PORT ?? 4000);
const app = await NestFactory.create(AppModule);
const allowedCorsOrigins = getAllowedCorsOrigins();
const allowPrivateNetworkCors = process.env.SAP_AGENT_ENV !== "prod"
  && !process.env.CORS_ALLOWED_ORIGINS?.trim()
  && process.env.CORS_ALLOW_PRIVATE_NETWORK !== "false";
app.enableCors({
  origin(origin: string | undefined, callback: (error: Error | null, allow?: boolean) => void) {
    if (isCorsOriginAllowed(origin, allowedCorsOrigins, { allowPrivateNetwork: allowPrivateNetworkCors })) callback(null, true);
    else callback(new Error("Origin is not allowed by SAP Agent API CORS policy"), false);
  }
});
await app.listen(port, "0.0.0.0");
console.log(`SAP Agents API listening on http://0.0.0.0:${port}`);

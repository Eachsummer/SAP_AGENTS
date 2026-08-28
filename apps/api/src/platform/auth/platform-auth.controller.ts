import { Body, Controller, Get, Inject, Post } from "@nestjs/common";
import { PlatformAuthService } from "./platform-auth.service.js";

@Controller("platform-auth")
export class PlatformAuthController {
  constructor(@Inject(PlatformAuthService) private readonly auth: PlatformAuthService) {}

  @Get("users")
  listUsers() {
    return this.auth.listUsers();
  }

  @Post("login")
  login(@Body() body: { userId?: string }) {
    return this.auth.login(body);
  }
}

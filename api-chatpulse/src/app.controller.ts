import { Controller, Get } from "@nestjs/common";
import { SkipThrottle } from "@nestjs/throttler";

@Controller()
export class AppController {
  @Get()
  getServiceInfo() {
    return { service: "chatpulse-api", status: "ok" };
  }

  @SkipThrottle()
  @Get("health")
  getHealth() {
    return {
      status: "ok",
      timestamp: new Date().toISOString(),
    };
  }
}

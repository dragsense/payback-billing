import { Module, OnModuleInit } from "@nestjs/common";
import { APP_INTERCEPTOR } from "@nestjs/core";
import { TypeOrmModule } from "@nestjs/typeorm";
import { RolesModule } from "../roles";
import { ActivityLogEntity } from "./entities";
import { ActivityLogsService } from "./activity-logs.service";
import { ActivityLogsController } from "./activity-logs.controller";
import { ActivityLogInterceptor } from "./interceptors/activity-log.interceptor";
import { ActivityLogRegistry } from "./activity-log.registry";

@Module({
  imports: [TypeOrmModule.forFeature([ActivityLogEntity]), RolesModule],
  controllers: [ActivityLogsController],
  providers: [
    ActivityLogsService,
    {
      provide: APP_INTERCEPTOR,
      useClass: ActivityLogInterceptor,
    },
  ],
  exports: [ActivityLogsService],
})
export class ActivityLogsModule implements OnModuleInit {
  constructor(private readonly activityLogs: ActivityLogsService) {}

  async onModuleInit() {
    await this.activityLogs.onModuleInit();
    ActivityLogRegistry.register({
      module: "activity-logs",
      endpoints: ["/activity-logs"],
      methods: ["DELETE", "POST", "PUT", "PATCH"],
    });
  }
}

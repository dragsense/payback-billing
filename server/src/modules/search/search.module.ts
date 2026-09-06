import { Module } from "@nestjs/common";
import { RolesModule } from "../../common/roles";
import { BusinessModule } from "../business";
import { ClientsModule } from "../clients";
import { StaffModule } from "../staff";
import { SubscriptionsModule } from "../subscriptions";
import { BillingsModule } from "../billings";
import { ClientSubscriptionsModule } from "../client-subscriptions";
import { SearchController } from "./search.controller";
import { SearchService } from "./search.service";

@Module({
  imports: [
    RolesModule,
    BusinessModule,
    ClientsModule,
    StaffModule,
    SubscriptionsModule,
    BillingsModule,
    ClientSubscriptionsModule,
  ],
  controllers: [SearchController],
  providers: [SearchService],
})
export class SearchModule {}

import { Module } from "@nestjs/common";
import { MongooseModule } from "@nestjs/mongoose";
import { FriendsService } from "./friends.service";
import { FriendsController } from "./friends.controller";
import {
  FriendRequest,
  FriendRequestSchema,
} from "./schemas/friend-request.schema";
import { UsersModule } from "../users/users.module";
import { NotificationsModule } from "../notifications/notifications.module";
import { FriendsRealtimeService } from "./friends-realtime.service";

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: FriendRequest.name, schema: FriendRequestSchema },
    ]),
    UsersModule,
    NotificationsModule,
  ],
  controllers: [FriendsController],
  providers: [FriendsService, FriendsRealtimeService],
  exports: [FriendsService, FriendsRealtimeService],
})
export class FriendsModule {}

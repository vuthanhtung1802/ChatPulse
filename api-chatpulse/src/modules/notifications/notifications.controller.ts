import {
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import { NotificationsService } from "./notifications.service";
import { CurrentUser, JwtAuthGuard } from "../../shared/shared.module";
import { AuthUser } from "../../shared/interfaces/auth-user.interface";
import { PaginationDto } from "../../shared/dto/pagination.dto";

@Controller("notifications")
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
  ) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 30;
    return this.notificationsService.findForUser(
      user._id.toString(),
      page,
      limit,
    );
  }

  @Patch("read-all")
  async markAllAsRead(@CurrentUser() user: AuthUser) {
    const updatedCount = await this.notificationsService.markAllAsRead(
      user._id.toString(),
    );
    return { success: true, updatedCount };
  }

  @Patch(":id/read")
  async markAsRead(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
  ) {
    const notification = await this.notificationsService.markAsRead(
      id,
      user._id.toString(),
    );
    return { notification };
  }

  @Delete(":id")
  async remove(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    await this.notificationsService.remove(id, user._id.toString());
    return { success: true };
  }

  @Delete()
  async clearAll(@CurrentUser() user: AuthUser) {
    const deletedCount = await this.notificationsService.clearAll(
      user._id.toString(),
    );
    return { success: true, deletedCount };
  }
}

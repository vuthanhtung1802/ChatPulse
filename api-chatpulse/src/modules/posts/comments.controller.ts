import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  BadRequestException,
} from "@nestjs/common";
import { CommentsService } from "./comments.service";
import { PostsService } from "./posts.service";
import { NotificationsService } from "../notifications/notifications.service";
import { ChatGateway } from "../chat/chat.gateway";
import { CurrentUser, JwtAuthGuard } from "../../shared/shared.module";
import { AuthUser } from "../../shared/interfaces/auth-user.interface";
import { PaginationDto } from "../../shared/dto/pagination.dto";

@Controller("posts")
@UseGuards(JwtAuthGuard)
export class CommentsController {
  constructor(
    private readonly commentsService: CommentsService,
    private readonly postsService: PostsService,
    private readonly notificationsService: NotificationsService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Post(":id/comments")
  async create(
    @Param("id") postId: string,
    @Body("content") content: string,
    @Body("parentCommentId") parentCommentId: string | undefined,
    @CurrentUser() user: AuthUser,
  ) {
    if (!content || !content.trim()) {
      throw new BadRequestException("Content is required");
    }
    const userId = user._id.toString();
    const comment = await this.commentsService.create(
      postId,
      userId,
      content,
      parentCommentId,
    );

    try {
      const post = await this.postsService.findById(postId);
      const authorId =
        (post.author as unknown as { _id?: { toString(): string } })?._id?.toString() ??
        String(post.author);
      if (authorId && authorId !== userId) {
        const trimmed = content.trim();
        const notification = await this.notificationsService.create({
          recipientId: authorId,
          actorId: userId,
          type: "comment",
          title: `${user.name} commented on your post`,
          description:
            trimmed.length > 90 ? `${trimmed.slice(0, 90)}…` : trimmed,
          postId,
        });
        if (notification) {
          this.chatGateway.notifyNotification(authorId, notification);
        }
      }
    } catch {
      // Do not fail comment creation if notification lookup fails
    }

    return { comment };
  }

  @Get(":id/comments")
  async findByPost(@Param("id") postId: string, @Query() query: PaginationDto) {
    const pageNum = query.page ?? 1;
    const limitNum = query.limit ?? 20;
    const result = await this.commentsService.findByPost(
      postId,
      pageNum,
      limitNum,
    );
    return {
      comments: result.comments.map((c) => ({
        ...c.toObject(),
        author: c.author,
      })),
      total: result.total,
    };
  }

  @Patch(":postId/comments/:commentId")
  async update(
    @Param("commentId") commentId: string,
    @Body("content") content: string,
    @CurrentUser() user: AuthUser,
  ) {
    const comment = await this.commentsService.update(
      commentId,
      user._id.toString(),
      content,
    );
    return { comment };
  }

  @Delete(":postId/comments/:commentId")
  async delete(
    @Param("commentId") commentId: string,
    @CurrentUser() user: AuthUser,
  ) {
    await this.commentsService.delete(
      commentId,
      user._id.toString(),
      user.role,
    );
    return { success: true };
  }
}

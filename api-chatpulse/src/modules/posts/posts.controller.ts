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
  UseInterceptors,
  UploadedFile,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { PostsService } from "./posts.service";
import { CreatePostDto } from "./dto/create-post.dto";
import { UpdatePostDto } from "./dto/update-post.dto";
import { CurrentUser, JwtAuthGuard } from "../../shared/shared.module";
import { AuthUser } from "../../shared/interfaces/auth-user.interface";
import { PaginationDto } from "../../shared/dto/pagination.dto";
import type { Express } from "express";
import { FriendsService } from "../friends/friends.service";
import { ChatGateway } from "../chat/chat.gateway";
import { NotificationsService } from "../notifications/notifications.service";

@Controller("posts")
@UseGuards(JwtAuthGuard)
export class PostsController {
  constructor(
    private readonly postsService: PostsService,
    private readonly friendsService: FriendsService,
    private readonly chatGateway: ChatGateway,
    private readonly notificationsService: NotificationsService,
  ) {}

  @Post()
  async create(
    @CurrentUser() user: AuthUser,
    @Body() createPostDto: CreatePostDto,
  ) {
    const post = await this.postsService.create(
      user._id.toString(),
      createPostDto,
    );
    const friends = await this.friendsService.getFriends(user._id.toString());
    const friendIds = friends.map((friend) => friend._id.toString());
    this.chatGateway.notifyFriendsOfPost(friendIds, post);

    const trimmed = post.content?.trim();
    const description = trimmed
      ? trimmed.length > 90
        ? `${trimmed.slice(0, 90)}…`
        : trimmed
      : post.images?.length
        ? `Shared ${post.images.length} new photo${post.images.length > 1 ? "s" : ""}.`
        : "Shared a new post.";

    const created = await this.notificationsService.createMany(
      friendIds.map((friendId) => ({
        recipientId: friendId,
        actorId: user._id.toString(),
        type: "post" as const,
        title: `${user.name} shared a new post`,
        description,
        postId: post._id.toString(),
      })),
    );
    for (const notification of created) {
      this.chatGateway.notifyNotification(
        notification.recipient.toString(),
        notification,
      );
    }

    return { post };
  }

  @Get()
  async findAll(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
    @Query("q") keyword?: string,
  ) {
    const pageNum = query.page ?? 1;
    const limitNum = query.limit ?? 10;
    const userId = user._id.toString();

    const result = await this.postsService.findAll(
      pageNum,
      limitNum,
      userId,
      keyword,
    );

    const postsWithMeta = result.posts.map((post) =>
      this.postsService.toPostView(post, userId),
    );

    await this.postsService.attachCommentsCount(postsWithMeta);

    return {
      posts: postsWithMeta,
      total: result.total,
      page: result.page,
      limit: result.limit,
    };
  }

  @Get("saved")
  async findSaved(
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
  ) {
    const pageNum = query.page ?? 1;
    const limitNum = query.limit ?? 10;
    const userId = user._id.toString();

    const result = await this.postsService.findSavedPosts(
      userId,
      pageNum,
      limitNum,
    );

    const postsWithMeta = result.posts.map((post) =>
      this.postsService.toPostView(post, userId, true),
    );

    await this.postsService.attachCommentsCount(postsWithMeta);

    return { posts: postsWithMeta, total: result.total };
  }

  @Get(":id")
  async findOne(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    const post = await this.postsService.findById(id);
    const postView = this.postsService.toPostView(post, user._id.toString());
    await this.postsService.attachCommentsCount([postView]);
    return { post: postView };
  }

  @Get("user/:userId")
  async findByUser(
    @Param("userId") userId: string,
    @CurrentUser() user: AuthUser,
    @Query() query: PaginationDto,
  ) {
    const pageNum = query.page ?? 1;
    const limitNum = query.limit ?? 10;
    const currentUserId = user._id.toString();

    const result = await this.postsService.findByUser(
      userId,
      pageNum,
      limitNum,
      currentUserId,
    );

    const postsWithMeta = result.posts.map((post) =>
      this.postsService.toPostView(post, currentUserId),
    );

    await this.postsService.attachCommentsCount(postsWithMeta);

    return { posts: postsWithMeta, total: result.total };
  }

  @Post(":id/like")
  async toggleLike(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    const userId = user._id.toString();
    const post = await this.postsService.toggleLike(id, userId);
    const postView = this.postsService.toPostView(post, userId);
    await this.postsService.attachCommentsCount([postView]);

    if (postView.likedByMe) {
      const authorId =
        (post.author as unknown as { _id?: { toString(): string } })?._id?.toString() ??
        String(post.author);
      if (authorId && authorId !== userId) {
        const notification = await this.notificationsService.create({
          recipientId: authorId,
          actorId: userId,
          type: "like",
          title: `${user.name} liked your post`,
          description: post.content?.trim()
            ? post.content.trim().slice(0, 90)
            : "Liked your post.",
          postId: post._id.toString(),
        });
        if (notification) {
          this.chatGateway.notifyNotification(authorId, notification);
        }
      }
    }

    return { post: postView };
  }

  @Post(":id/save")
  async toggleSave(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    const post = await this.postsService.toggleSave(id, user._id.toString());
    const userId = user._id.toString();
    const postView = this.postsService.toPostView(post, userId);
    await this.postsService.attachCommentsCount([postView]);
    return { post: postView };
  }

  @Patch(":id")
  async update(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
    @Body() updatePostDto: UpdatePostDto,
  ) {
    const userId = user._id.toString();
    const post = await this.postsService.update(id, userId, updatePostDto);
    const postView = this.postsService.toPostView(post, userId);
    await this.postsService.attachCommentsCount([postView]);
    return { post: postView };
  }

  @Delete(":id")
  async delete(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    const result = await this.postsService.delete(
      id,
      user._id.toString(),
      user.role,
    );
    return { success: true, deleted: result.deleted };
  }

  @Post("upload")
  @UseInterceptors(FileInterceptor("file"))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException("File is required");
    }
    const url = await this.postsService.uploadFile(file);
    return { url };
  }
}

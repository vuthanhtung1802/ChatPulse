import {
  Controller,
  Get,
  Post,
  Put,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
  HttpCode,
  HttpStatus,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  BadRequestException,
} from "@nestjs/common";
import { FileInterceptor, FilesInterceptor } from "@nestjs/platform-express";
import { UsersService } from "./users.service";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { UpdateStatusDto } from "./dto/update-status.dto";
import { CurrentUser, JwtAuthGuard } from "../../shared/shared.module";
import { AuthUser } from "../../shared/interfaces/auth-user.interface";
import type { Express } from "express";

@Controller("users")
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly usersService: UsersService) {}

  @Get()
  async findAll(@CurrentUser() user: AuthUser) {
    // Exclude logged in user from list
    return this.usersService.findAll(user._id.toString());
  }

  @Get("search")
  async searchUsers(
    @Query("q") keyword: string,
    @CurrentUser() user: AuthUser,
  ) {
    const users = await this.usersService.searchUsers(
      keyword || "",
      user._id.toString(),
    );
    return { users };
  }

  @Get(":id/gallery")
  async getGallery(@Param("id") id: string) {
    const photos = await this.usersService.getGallery(id);
    return { photos };
  }

  @Post(":id/gallery")
  @UseInterceptors(FilesInterceptor("files"))
  async uploadGallery(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
    @UploadedFiles() files: Express.Multer.File[],
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException("At least one image file is required");
    }

    const gallery = await this.usersService.addGalleryPhotos(id, files, user);

    return {
      photos: gallery,
    };
  }

  @Delete(":id/gallery")
  async deleteGalleryPhoto(
    @Param("id") id: string,
    @Body("url") url: string,
    @CurrentUser() user: AuthUser,
  ) {
    const photos = await this.usersService.removeGalleryPhoto(id, url, user);
    return { photos };
  }

  @Post("password/set")
  @HttpCode(HttpStatus.OK)
  async setInitialPassword(
    @CurrentUser() user: AuthUser,
    @Body("newPassword") newPassword: string,
  ) {
    await this.usersService.setInitialPassword(
      user._id.toString(),
      newPassword,
    );
    return { message: "Local password set successfully" };
  }

  @Post("upload")
  @UseInterceptors(FileInterceptor("file"))
  async uploadFile(@UploadedFile() file: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException("File is required");
    }
    return this.usersService.uploadFile(file);
  }

  @Get("blocked")
  async getBlockedUsers(@CurrentUser() user: AuthUser) {
    const users = await this.usersService.getBlockedUsers(user._id.toString());
    return { users };
  }

  @Post(":id/block")
  @HttpCode(HttpStatus.OK)
  async blockUser(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    await this.usersService.blockUser(user._id.toString(), id);
    return { success: true };
  }

  @Delete(":id/block")
  @HttpCode(HttpStatus.OK)
  async unblockUser(@Param("id") id: string, @CurrentUser() user: AuthUser) {
    await this.usersService.unblockUser(user._id.toString(), id);
    return { success: true };
  }

  @Get(":id")
  async findOne(@Param("id") id: string) {
    const user = await this.usersService.findById(id);
    return { user: this.usersService.toPublicUser(user) };
  }

  @Put("profile")
  async updateProfile(
    @CurrentUser() user: AuthUser,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    const updatedUser = await this.usersService.updateProfile(
      user._id.toString(),
      updateProfileDto,
    );
    return {
      message: "Profile updated successfully",
      user: this.usersService.toPublicUser(updatedUser),
    };
  }

  @Put(":id")
  async updateUser(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
    @Body() updateProfileDto: UpdateProfileDto,
  ) {
    const updatedUser = await this.usersService.updateUserProfile(
      id,
      updateProfileDto,
      user,
    );
    return {
      user: this.usersService.toPublicUser(updatedUser),
    };
  }

  @Put(":id/avatar")
  @UseInterceptors(FileInterceptor("file"))
  async uploadAvatar(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
    @UploadedFile() file: Express.Multer.File,
  ) {
    if (!file) {
      throw new BadRequestException("Avatar file is required");
    }

    const avatarUrl = await this.usersService.uploadAvatar(id, file, user);

    return {
      avatarUrl,
    };
  }

  @Put(":id/status")
  async updateStatus(
    @Param("id") id: string,
    @CurrentUser() user: AuthUser,
    @Body() updateStatusDto: UpdateStatusDto,
  ) {
    await this.usersService.updateUserStatus(id, updateStatusDto.status, user);

    return {
      success: true,
    };
  }

  @Put("password")
  @HttpCode(HttpStatus.OK)
  async changePassword(
    @CurrentUser() user: AuthUser,
    @Body() changePasswordDto: ChangePasswordDto,
  ) {
    await this.usersService.changePassword(
      user._id.toString(),
      changePasswordDto,
    );
    return {
      message: "Password changed successfully",
    };
  }
}

import {
  Injectable,
  NotFoundException,
  BadRequestException,
  ForbiddenException,
} from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, QueryFilter, Types } from "mongoose";
import * as bcrypt from "bcrypt";
import { User, UserDocument } from "./schemas/user.schema";
import { UpdateProfileDto } from "./dto/update-profile.dto";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { CloudinaryService } from "../cloudinary/cloudinary.service";
import { AuthUser } from "../../shared/interfaces/auth-user.interface";
import type { Express } from "express";

@Injectable()
export class UsersService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private readonly cloudinaryService: CloudinaryService,
  ) {}

  async create(createUserData: Partial<User>): Promise<UserDocument> {
    const createdUser = new this.userModel(createUserData);
    return createdUser.save();
  }

  async findByEmail(email: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ email }).exec();
  }

  async findByGoogleId(googleId: string): Promise<UserDocument | null> {
    return this.userModel.findOne({ googleId }).exec();
  }

  async findByEmailInsensitive(email: string): Promise<UserDocument | null> {
    const escapedEmail = email.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    return this.userModel
      .findOne({ email: { $regex: new RegExp(`^${escapedEmail}$`, "i") } })
      .exec();
  }

  async linkGoogleIdentity(
    userId: string,
    googleId: string,
    avatar?: string,
  ): Promise<UserDocument> {
    const update: Record<string, unknown> = {
      googleId,
      authProvider: "both",
    };
    if (avatar) update.avatar = avatar;

    const user = await this.userModel
      .findByIdAndUpdate(userId, { $set: update }, { new: true })
      .exec();
    if (!user) throw new NotFoundException("User not found");
    return user;
  }

  async findById(id: string): Promise<UserDocument | null> {
    return this.userModel.findById(id).exec();
  }

  async setRefreshToken(
    userId: string,
    refreshToken: string,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(
        userId,
        { $set: { refreshTokens: [refreshToken] } },
        { new: true },
      )
      .exec();
  }

  async updateRefreshToken(
    userId: string,
    newRefreshTokenHash: string,
  ): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(
        userId,
        { $set: { refreshTokens: [newRefreshTokenHash] } },
        { new: true },
      )
      .exec();
  }

  async removeAllRefreshTokens(userId: string): Promise<UserDocument | null> {
    return this.userModel
      .findByIdAndUpdate(userId, { refreshTokens: [] }, { new: true })
      .exec();
  }

  async findAll(excludeUserId?: string): Promise<UserDocument[]> {
    const query = excludeUserId ? { _id: { $ne: excludeUserId } } : {};
    return this.userModel.find(query).select("-password").exec();
  }

  async searchUsers(
    keyword: string,
    excludeUserId?: string,
  ): Promise<UserDocument[]> {
    const escapedKeyword = keyword.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escapedKeyword, "i");
    const query: QueryFilter<UserDocument> = {
      $or: [{ name: { $regex: regex } }, { email: { $regex: regex } }],
    };

    if (excludeUserId) {
      query._id = { $ne: excludeUserId };
    }

    return this.userModel.find(query).select("-password").limit(20).exec();
  }

  async updateProfile(
    userId: string,
    updateProfileDto: UpdateProfileDto,
  ): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(userId, updateProfileDto, { new: true })
      .select("-password")
      .exec();

    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user;
  }

  async updateUserProfile(
    id: string,
    updateProfileDto: UpdateProfileDto,
    currentUser: AuthUser,
  ): Promise<UserDocument> {
    // Check permissions: admin can update any user, normal user can only update themselves
    if (currentUser.role !== "admin" && currentUser._id.toString() !== id) {
      throw new ForbiddenException("You can only update your own profile");
    }
    return this.updateProfile(id, updateProfileDto);
  }

  async updateAvatar(userId: string, avatarUrl: string): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(userId, { avatar: avatarUrl }, { new: true })
      .select("-password")
      .exec();

    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user;
  }

  async uploadAvatar(
    id: string,
    file: Express.Multer.File,
    currentUser: AuthUser,
  ): Promise<string> {
    // Check permissions: admin can update any user's avatar, normal user can only update themselves
    if (currentUser.role !== "admin" && currentUser._id.toString() !== id) {
      throw new ForbiddenException("You can only update your own avatar");
    }

    // Upload to Cloudinary
    const uploadResult = await this.cloudinaryService.uploadFile(file);
    if (!uploadResult || !uploadResult.secure_url) {
      throw new BadRequestException("Failed to upload avatar to Cloudinary");
    }

    // Save avatar URL to user in DB
    await this.updateAvatar(id, uploadResult.secure_url);
    return uploadResult.secure_url;
  }

  async updateStatus(userId: string, status: string): Promise<UserDocument> {
    const user = await this.userModel
      .findByIdAndUpdate(userId, { status }, { new: true })
      .select("-password")
      .exec();

    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user;
  }

  async resetAllStatuses(): Promise<void> {
    await this.userModel.updateMany(
      { status: { $ne: "offline" } },
      { $set: { status: "offline" } },
    );
  }

  async updateUserStatus(
    id: string,
    status: string,
    currentUser: AuthUser,
  ): Promise<void> {
    // Check permissions: admin can update any user's status, normal user can only update themselves
    if (currentUser.role !== "admin" && currentUser._id.toString() !== id) {
      throw new ForbiddenException("You can only update your own status");
    }
    await this.updateStatus(id, status);
  }

  async getGallery(userId: string): Promise<string[]> {
    const user = await this.userModel.findById(userId).select("gallery").exec();
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user.gallery || [];
  }

  async addToGallery(userId: string, photoUrls: string[]): Promise<string[]> {
    const user = await this.userModel
      .findByIdAndUpdate(
        userId,
        {
          $push: {
            gallery: {
              $each: photoUrls,
            },
          },
        },
        { new: true },
      )
      .select("gallery")
      .exec();

    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user.gallery || [];
  }

  async addGalleryPhotos(
    id: string,
    files: Express.Multer.File[],
    currentUser: AuthUser,
  ): Promise<string[]> {
    const currentUserId = currentUser._id.toString();

    // Check permissions: admin can upload to any user's gallery, normal user can only upload to themselves
    if (currentUser.role !== "admin" && currentUserId !== id) {
      throw new ForbiddenException(
        "You can only upload images to your own gallery",
      );
    }

    // Upload files to Cloudinary
    const uploadResults = await this.cloudinaryService.uploadFiles(
      files,
      "gallery",
    );
    const photoUrls = uploadResults
      .filter((res) => res && res.secure_url)
      .map((res) => res.secure_url);

    if (photoUrls.length === 0) {
      throw new BadRequestException("Failed to upload images to Cloudinary");
    }

    // Save URLs to user gallery in DB
    return this.addToGallery(id, photoUrls);
  }

  async uploadFile(
    file: Express.Multer.File,
  ): Promise<{ url: string; type: string }> {
    const uploadResult = await this.cloudinaryService.uploadFile(file);
    if (!uploadResult || !uploadResult.secure_url) {
      throw new BadRequestException("Failed to upload file to Cloudinary");
    }
    return {
      url: uploadResult.secure_url,
      type:
        file.mimetype && file.mimetype.startsWith("image/") ? "image" : "video",
    };
  }

  toPublicUser(user: UserDocument | null) {
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      avatar: user.avatar,
      bio: user.bio,
      location: user.location,
      website: user.website,
      interests: user.interests,
      status: user.status,
    };
  }

  async changePassword(
    userId: string,
    changePasswordDto: ChangePasswordDto,
  ): Promise<void> {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException("User not found");
    }

    if (user.authProvider === "google") {
      throw new BadRequestException(
        "Google-only accounts cannot change password without setting a local password first",
      );
    }

    const isPasswordValid = await bcrypt.compare(
      changePasswordDto.oldPassword,
      user.password,
    );
    if (!isPasswordValid) {
      throw new BadRequestException("Incorrect old password");
    }

    const hashedNewPassword = await bcrypt.hash(
      changePasswordDto.newPassword,
      10,
    );
    user.password = hashedNewPassword;
    await user.save();
  }

  async blockUser(userId: string, targetUserId: string): Promise<void> {
    if (userId === targetUserId) {
      throw new BadRequestException("You cannot block yourself");
    }
    const target = await this.userModel.findById(targetUserId).exec();
    if (!target) {
      throw new NotFoundException("User not found");
    }
    await this.userModel
      .findByIdAndUpdate(
        userId,
        { $addToSet: { blockedUsers: new Types.ObjectId(targetUserId) } },
        { new: true },
      )
      .exec();
  }

  async unblockUser(userId: string, targetUserId: string): Promise<void> {
    await this.userModel
      .findByIdAndUpdate(
        userId,
        { $pull: { blockedUsers: new Types.ObjectId(targetUserId) } },
        { new: true },
      )
      .exec();
  }

  async getBlockedUsers(userId: string): Promise<UserDocument[]> {
    const user = await this.userModel
      .findById(userId)
      .populate("blockedUsers", "name email avatar status")
      .exec();
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return (user.blockedUsers as unknown as UserDocument[]) || [];
  }

  async isBlockedBetween(userA: string, userB: string): Promise<boolean> {
    if (!Types.ObjectId.isValid(userA) || !Types.ObjectId.isValid(userB)) {
      return false;
    }
    const idA = new Types.ObjectId(userA);
    const idB = new Types.ObjectId(userB);
    const hit = await this.userModel
      .exists({
        $or: [
          { _id: idA, blockedUsers: idB },
          { _id: idB, blockedUsers: idA },
        ],
      })
      .exec();
    return Boolean(hit);
  }

  async removeGalleryPhoto(
    id: string,
    photoUrl: string,
    currentUser: AuthUser,
  ): Promise<string[]> {
    if (currentUser.role !== "admin" && currentUser._id.toString() !== id) {
      throw new ForbiddenException(
        "You can only delete images from your own gallery",
      );
    }
    if (!photoUrl?.trim()) {
      throw new BadRequestException("Photo URL is required");
    }
    const user = await this.userModel
      .findByIdAndUpdate(
        id,
        { $pull: { gallery: photoUrl } },
        { new: true },
      )
      .select("gallery")
      .exec();
    if (!user) {
      throw new NotFoundException("User not found");
    }
    return user.gallery || [];
  }

  async setInitialPassword(userId: string, newPassword: string): Promise<void> {
    if (!newPassword || newPassword.length < 6) {
      throw new BadRequestException("Password must be at least 6 characters");
    }
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException("User not found");
    }
    if (user.authProvider !== "google") {
      throw new BadRequestException(
        "This account already has a local password. Use change password instead.",
      );
    }
    user.password = await bcrypt.hash(newPassword, 10);
    user.authProvider = "both";
    await user.save();
  }
}

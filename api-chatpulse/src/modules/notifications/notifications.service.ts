import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectModel } from "@nestjs/mongoose";
import { Model, Types } from "mongoose";
import {
  Notification,
  NotificationDocument,
  NotificationType,
} from "./schemas/notification.schema";

export interface CreateNotificationInput {
  recipientId: string;
  actorId?: string;
  type: NotificationType;
  title: string;
  description: string;
  requestId?: string;
  conversationId?: string;
  postId?: string;
}

@Injectable()
export class NotificationsService {
  constructor(
    @InjectModel(Notification.name)
    private readonly notificationModel: Model<NotificationDocument>,
  ) {}

  async create(
    input: CreateNotificationInput,
  ): Promise<NotificationDocument | null> {
    if (input.actorId && input.actorId === input.recipientId) {
      return null;
    }

    const doc = new this.notificationModel({
      recipient: new Types.ObjectId(input.recipientId),
      actor: input.actorId ? new Types.ObjectId(input.actorId) : null,
      type: input.type,
      title: input.title,
      description: input.description,
      requestId: input.requestId ?? "",
      conversationId: input.conversationId ?? "",
      postId: input.postId ?? "",
    });
    const saved = await doc.save();
    return saved.populate("actor", "name avatar");
  }

  async createMany(
    inputs: CreateNotificationInput[],
  ): Promise<NotificationDocument[]> {
    const valid = inputs.filter(
      (item) => !item.actorId || item.actorId !== item.recipientId,
    );
    if (valid.length === 0) return [];

    const docs = valid.map((item) => ({
      recipient: new Types.ObjectId(item.recipientId),
      actor: item.actorId ? new Types.ObjectId(item.actorId) : null,
      type: item.type,
      title: item.title,
      description: item.description,
      requestId: item.requestId ?? "",
      conversationId: item.conversationId ?? "",
      postId: item.postId ?? "",
    }));

    return (await this.notificationModel.insertMany(
      docs,
    )) as unknown as NotificationDocument[];
  }

  async findForUser(
    userId: string,
    page: number = 1,
    limit: number = 30,
  ): Promise<{
    notifications: NotificationDocument[];
    total: number;
    unreadCount: number;
  }> {
    const recipient = new Types.ObjectId(userId);
    const skip = (page - 1) * limit;

    const [notifications, total, unreadCount] = await Promise.all([
      this.notificationModel
        .find({ recipient })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate("actor", "name avatar")
        .exec(),
      this.notificationModel.countDocuments({ recipient }).exec(),
      this.notificationModel.countDocuments({ recipient, isRead: false }).exec(),
    ]);

    return { notifications, total, unreadCount };
  }

  async markAsRead(
    notificationId: string,
    userId: string,
  ): Promise<NotificationDocument> {
    if (!Types.ObjectId.isValid(notificationId)) {
      throw new NotFoundException("Notification not found");
    }

    const updated = await this.notificationModel
      .findOneAndUpdate(
        {
          _id: new Types.ObjectId(notificationId),
          recipient: new Types.ObjectId(userId),
        },
        { $set: { isRead: true } },
        { new: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException("Notification not found");
    }
    return updated;
  }

  async markAllAsRead(userId: string): Promise<number> {
    const result = await this.notificationModel
      .updateMany(
        { recipient: new Types.ObjectId(userId), isRead: false },
        { $set: { isRead: true } },
      )
      .exec();
    return result.modifiedCount ?? 0;
  }

  async remove(notificationId: string, userId: string): Promise<void> {
    if (!Types.ObjectId.isValid(notificationId)) {
      throw new NotFoundException("Notification not found");
    }

    const deleted = await this.notificationModel
      .findOneAndDelete({
        _id: new Types.ObjectId(notificationId),
        recipient: new Types.ObjectId(userId),
      })
      .exec();

    if (!deleted) {
      throw new NotFoundException("Notification not found");
    }
  }

  async clearAll(userId: string): Promise<number> {
    const result = await this.notificationModel
      .deleteMany({ recipient: new Types.ObjectId(userId) })
      .exec();
    return result.deletedCount ?? 0;
  }
}

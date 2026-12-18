import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

export type NotificationType =
  | "friend"
  | "post"
  | "like"
  | "comment"
  | "message"
  | "system";

export type NotificationDocument = HydratedDocument<Notification>;

@Schema({ timestamps: true })
export class Notification {
  @Prop({ type: Types.ObjectId, ref: "User", required: true, index: true })
  recipient: Types.ObjectId;

  @Prop({ type: Types.ObjectId, ref: "User", default: null })
  actor?: Types.ObjectId | null;

  @Prop({
    type: String,
    enum: ["friend", "post", "like", "comment", "message", "system"],
    required: true,
  })
  type: NotificationType;

  @Prop({ type: String, required: true })
  title: string;

  @Prop({ type: String, default: "" })
  description: string;

  @Prop({ type: String, default: "" })
  requestId: string;

  @Prop({ type: String, default: "" })
  conversationId: string;

  @Prop({ type: String, default: "" })
  postId: string;

  @Prop({ type: Boolean, default: false })
  isRead: boolean;

  createdAt?: Date;
  updatedAt?: Date;
}

export const NotificationSchema = SchemaFactory.createForClass(Notification);
NotificationSchema.index({ recipient: 1, createdAt: -1 });
NotificationSchema.index({ recipient: 1, isRead: 1 });

import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

export type ConversationDocument = HydratedDocument<Conversation>;

@Schema({
  timestamps: true,
})
export class Conversation {
  @Prop({
    type: [{ type: Types.ObjectId, ref: "User" }],
    required: true,
  })
  participants: Types.ObjectId[];

  @Prop({
    type: Types.ObjectId,
    ref: "Message",
  })
  lastMessage: Types.ObjectId;

  @Prop({
    type: Boolean,
    default: false,
  })
  isGroup: boolean;

  @Prop({
    type: String,
    default: "",
  })
  groupName: string;

  @Prop({
    type: String,
    default: "",
  })
  groupAvatar: string;

  @Prop({ type: Types.ObjectId, ref: "User", default: null })
  owner?: Types.ObjectId | null;

  @Prop({ type: [{ type: Types.ObjectId, ref: "User" }], default: [] })
  admins: Types.ObjectId[];

  @Prop({ type: [{ type: Types.ObjectId, ref: "User" }], default: [] })
  hiddenBy: Types.ObjectId[];

  @Prop({
    type: [
      {
        user: { type: Types.ObjectId, ref: "User", required: true },
        lastReadAt: { type: Date, required: true },
      },
    ],
    default: [],
  })
  readCursors: Array<{ user: Types.ObjectId; lastReadAt: Date }>;
}

export const ConversationSchema = SchemaFactory.createForClass(Conversation);

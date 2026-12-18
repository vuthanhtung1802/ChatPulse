import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument, Types } from "mongoose";

export type UserDocument = HydratedDocument<User>;

@Schema({
  timestamps: true,
})
export class User {
  @Prop({
    required: true,
  })
  name: string;

  @Prop({
    required: true,
    unique: true,
  })
  email: string;

  @Prop({
    required: true,
  })
  password: string;

  @Prop({ unique: true, sparse: true })
  googleId?: string;

  @Prop({
    enum: ["local", "google", "both"],
    default: "local",
  })
  authProvider: "local" | "google" | "both";

  @Prop({
    default: "user",
  })
  role: string;

  @Prop({
    default: "",
  })
  avatar: string;

  @Prop({
    default: "",
  })
  bio: string;

  @Prop({
    default: "",
  })
  location: string;

  @Prop({
    default: "",
  })
  website: string;

  @Prop({
    type: [String],
    default: [],
  })
  interests: string[];

  @Prop({
    default: "offline",
  })
  status: string;

  @Prop({
    type: [String],
    default: [],
  })
  gallery: string[];

  @Prop({
    type: [String],
    default: [],
  })
  refreshTokens: string[];

  @Prop({
    type: [{ type: Types.ObjectId, ref: "User" }],
    default: [],
  })
  blockedUsers: Types.ObjectId[];
}

export const UserSchema = SchemaFactory.createForClass(User);

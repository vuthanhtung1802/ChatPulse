import { BadRequestException } from "@nestjs/common";
import { Types } from "mongoose";
import { UsersService } from "./users.service";
import { CloudinaryService } from "../cloudinary/cloudinary.service";

describe("UsersService", () => {
  describe("changePassword", () => {
    it("rejects password change for Google-only accounts with a clear error", async () => {
      const userModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({
            _id: "u-google",
            authProvider: "google",
            password: "random-inaccessible-hash",
          }),
        }),
      };
      const service = new UsersService(
        userModel as never,
        {} as CloudinaryService,
      );

      await expect(
        service.changePassword("u-google", {
          oldPassword: "anything",
          newPassword: "newPassword123",
        }),
      ).rejects.toThrow(
        new BadRequestException(
          "Google-only accounts cannot change password without setting a local password first",
        ),
      );
    });
  });

  describe("block / unblock", () => {
    it("rejects blocking yourself", async () => {
      const id = new Types.ObjectId().toString();
      const service = new UsersService({} as never, {} as CloudinaryService);

      await expect(service.blockUser(id, id)).rejects.toThrow(
        BadRequestException,
      );
    });

    it("adds target user to blockedUsers via $addToSet", async () => {
      const userId = new Types.ObjectId().toString();
      const targetId = new Types.ObjectId().toString();
      const userModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: targetId }),
        }),
        findByIdAndUpdate: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: userId }),
        }),
      };
      const service = new UsersService(
        userModel as never,
        {} as CloudinaryService,
      );

      await service.blockUser(userId, targetId);

      expect(userModel.findByIdAndUpdate).toHaveBeenCalledWith(
        userId,
        { $addToSet: { blockedUsers: new Types.ObjectId(targetId) } },
        { new: true },
      );
    });

    it("detects when either user has blocked the other", async () => {
      const userA = new Types.ObjectId().toString();
      const userB = new Types.ObjectId().toString();
      const userModel = {
        exists: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue({ _id: userA }),
        }),
      };
      const service = new UsersService(
        userModel as never,
        {} as CloudinaryService,
      );

      const blocked = await service.isBlockedBetween(userA, userB);
      expect(blocked).toBe(true);
    });
  });

  describe("gallery delete & initial password", () => {
    it("removes a photo URL from the owner's gallery", async () => {
      const userId = new Types.ObjectId().toString();
      const userModel = {
        findByIdAndUpdate: jest.fn().mockReturnValue({
          select: jest.fn().mockReturnValue({
            exec: jest.fn().mockResolvedValue({ gallery: ["https://img/2.png"] }),
          }),
        }),
      };
      const service = new UsersService(
        userModel as never,
        {} as CloudinaryService,
      );

      const remaining = await service.removeGalleryPhoto(
        userId,
        "https://img/1.png",
        { _id: userId, role: "user" } as never,
      );

      expect(remaining).toEqual(["https://img/2.png"]);
      expect(userModel.findByIdAndUpdate).toHaveBeenCalledWith(
        userId,
        { $pull: { gallery: "https://img/1.png" } },
        { new: true },
      );
    });

    it("allows a google-only user to set an initial local password and switches authProvider to both", async () => {
      const saveMock = jest.fn().mockResolvedValue(undefined);
      const userDoc = {
        _id: "u-google",
        authProvider: "google",
        password: "old",
        save: saveMock,
      };
      const userModel = {
        findById: jest.fn().mockReturnValue({
          exec: jest.fn().mockResolvedValue(userDoc),
        }),
      };
      const service = new UsersService(
        userModel as never,
        {} as CloudinaryService,
      );

      await service.setInitialPassword("u-google", "MyNewPass123!");

      expect(userDoc.authProvider).toBe("both");
      expect(userDoc.password).not.toBe("old");
      expect(saveMock).toHaveBeenCalledTimes(1);
    });
  });
});

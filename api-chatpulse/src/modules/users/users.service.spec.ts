import { BadRequestException } from "@nestjs/common";
import { UsersService } from "./users.service";
import { CloudinaryService } from "../cloudinary/cloudinary.service";

describe("UsersService.changePassword", () => {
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

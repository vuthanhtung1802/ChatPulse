import { NotFoundException } from "@nestjs/common";
import { Types } from "mongoose";
import { NotificationsService } from "./notifications.service";

describe("NotificationsService", () => {
  const recipientId = new Types.ObjectId().toString();
  const actorId = new Types.ObjectId().toString();

  function createModelMock() {
    const saveMock = jest.fn();
    const populateMock = jest.fn();
    const model = jest.fn().mockImplementation((doc) => ({
      ...doc,
      _id: new Types.ObjectId(),
      save: saveMock.mockResolvedValue({
        ...doc,
        _id: new Types.ObjectId(),
        populate: populateMock.mockResolvedValue({
          ...doc,
          _id: new Types.ObjectId(),
        }),
      }),
    })) as unknown as Record<string, jest.Mock>;

    model.insertMany = jest.fn();
    model.find = jest.fn();
    model.countDocuments = jest.fn();
    model.findOneAndUpdate = jest.fn();
    model.updateMany = jest.fn();
    model.findOneAndDelete = jest.fn();
    model.deleteMany = jest.fn();
    return { model, saveMock, populateMock };
  }

  it("skips creating a notification when actor equals recipient", async () => {
    const { model } = createModelMock();
    const service = new NotificationsService(model as never);

    const result = await service.create({
      recipientId: actorId,
      actorId,
      type: "like",
      title: "Self like",
      description: "You liked your own post",
    });

    expect(result).toBeNull();
    expect(model).not.toHaveBeenCalled();
  });

  it("creates and returns a notification when actor differs from recipient", async () => {
    const { model, saveMock } = createModelMock();
    const service = new NotificationsService(model as never);

    const result = await service.create({
      recipientId,
      actorId,
      type: "like",
      title: "New like",
      description: "Alice liked your post",
      postId: "post-1",
    });

    expect(saveMock).toHaveBeenCalledTimes(1);
    expect(result).toBeTruthy();
  });

  it("throws NotFoundException when marking another user's notification as read", async () => {
    const { model } = createModelMock();
    model.findOneAndUpdate.mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });
    const service = new NotificationsService(model as never);

    await expect(
      service.markAsRead(new Types.ObjectId().toString(), recipientId),
    ).rejects.toThrow(NotFoundException);
  });

  it("throws NotFoundException when deleting another user's notification", async () => {
    const { model } = createModelMock();
    model.findOneAndDelete.mockReturnValue({
      exec: jest.fn().mockResolvedValue(null),
    });
    const service = new NotificationsService(model as never);

    await expect(
      service.remove(new Types.ObjectId().toString(), recipientId),
    ).rejects.toThrow(NotFoundException);
  });

  it("filters out self-notifications in createMany", async () => {
    const { model } = createModelMock();
    model.insertMany.mockResolvedValue([{ _id: new Types.ObjectId() }]);
    const service = new NotificationsService(model as never);

    await service.createMany([
      {
        recipientId: actorId,
        actorId,
        type: "post",
        title: "Self",
        description: "Skip me",
      },
      {
        recipientId,
        actorId,
        type: "post",
        title: "Friend post",
        description: "Keep me",
      },
    ]);

    expect(model.insertMany).toHaveBeenCalledTimes(1);
    const inserted = model.insertMany.mock.calls[0][0];
    expect(inserted).toHaveLength(1);
    expect(inserted[0].recipient.toString()).toBe(recipientId);
  });
});

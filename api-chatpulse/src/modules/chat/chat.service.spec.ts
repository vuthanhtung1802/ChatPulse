import { Types } from "mongoose";
import { ChatService } from "./chat.service";

describe("ChatService unread counts & readCursors", () => {
  const userId = new Types.ObjectId().toString();
  const convId = new Types.ObjectId().toString();

  function createService() {
    const conversationModel = {
      findOne: jest.fn(),
      findById: jest.fn(),
      updateOne: jest.fn(),
    };
    const messageModel = {
      updateMany: jest.fn(),
      countDocuments: jest.fn(),
    };
    const service = new ChatService(
      conversationModel as never,
      messageModel as never,
    );
    return { service, conversationModel, messageModel };
  }

  it("updates user readCursor on conversation when markMessagesRead is called", async () => {
    const { service, conversationModel, messageModel } = createService();

    conversationModel.findOne.mockReturnValue({
      select: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: convId }),
      }),
    });
    messageModel.updateMany.mockReturnValue({
      exec: jest.fn().mockResolvedValue({ modifiedCount: 2 }),
    });
    const saveMock = jest.fn().mockResolvedValue(undefined);
    const convDoc = {
      _id: new Types.ObjectId(convId),
      readCursors: [] as Array<{ user: Types.ObjectId; lastReadAt: Date }>,
      save: saveMock,
    };
    conversationModel.findById.mockReturnValue({
      exec: jest.fn().mockResolvedValue(convDoc),
    });

    const modified = await service.markMessagesRead(convId, userId);

    expect(modified).toBe(2);
    expect(convDoc.readCursors).toHaveLength(1);
    expect(convDoc.readCursors[0].user.toString()).toBe(userId);
    expect(convDoc.readCursors[0].lastReadAt).toBeInstanceOf(Date);
    expect(saveMock).toHaveBeenCalledTimes(1);
  });

  it("computes unreadCount using user's lastReadAt cursor", async () => {
    const { service, messageModel } = createService();
    const lastReadAt = new Date("2026-12-18T10:00:00.000Z");

    messageModel.countDocuments.mockReturnValue({
      exec: jest.fn().mockResolvedValue(3),
    });

    const conv = {
      _id: new Types.ObjectId(convId),
      readCursors: [{ user: new Types.ObjectId(userId), lastReadAt }],
    };

    const count = await service.getUnreadCountForConversation(
      conv as never,
      userId,
    );

    expect(count).toBe(3);
    expect(messageModel.countDocuments).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: conv._id,
        sender: { $ne: new Types.ObjectId(userId) },
        deletedBy: { $ne: new Types.ObjectId(userId) },
        createdAt: { $gt: lastReadAt },
      }),
    );
  });

  it("rejects updateGroup from non-admin member", async () => {
    const { service, conversationModel } = createService();
    const ownerId = new Types.ObjectId();
    const memberId = new Types.ObjectId();
    conversationModel.findById.mockResolvedValue({
      _id: new Types.ObjectId(convId),
      isGroup: true,
      owner: ownerId,
      admins: [ownerId],
      participants: [ownerId, memberId],
    });

    await expect(
      service.updateGroup(convId, memberId.toString(), {
        groupName: "Hacked Name",
      }),
    ).rejects.toThrow("Only group admins can perform this action");
  });

  it("prevents removing the group owner", async () => {
    const { service, conversationModel } = createService();
    const ownerId = new Types.ObjectId();
    const adminId = new Types.ObjectId();
    conversationModel.findById.mockResolvedValue({
      _id: new Types.ObjectId(convId),
      isGroup: true,
      owner: ownerId,
      admins: [ownerId, adminId],
      participants: [ownerId, adminId],
    });

    await expect(
      service.removeGroupMember(convId, adminId.toString(), ownerId.toString()),
    ).rejects.toThrow("Cannot remove the group owner");
  });

  it("searches non-recalled messages in a conversation for participants", async () => {
    const { service, conversationModel, messageModel } = createService();
    conversationModel.findOne.mockReturnValue({
      select: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({ _id: convId }),
      }),
    });
    const execMock = jest.fn().mockResolvedValue([{ _id: "m1", content: "hello world" }]);
    const limitMock = jest.fn().mockReturnValue({ exec: execMock });
    const sortMock = jest.fn().mockReturnValue({ limit: limitMock });
    const populateMock = jest.fn().mockReturnValue({ sort: sortMock });
    (messageModel as Record<string, jest.Mock>).find = jest
      .fn()
      .mockReturnValue({ populate: populateMock });

    const results = await service.searchMessages(convId, userId, "hello");

    expect(results).toHaveLength(1);
    expect((messageModel as Record<string, jest.Mock>).find).toHaveBeenCalledWith(
      expect.objectContaining({
        conversationId: new Types.ObjectId(convId),
        deletedBy: { $ne: new Types.ObjectId(userId) },
        isRecalled: false,
      }),
    );
  });
});

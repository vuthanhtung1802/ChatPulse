import { ChatGateway } from "./chat.gateway";

describe("ChatGateway conversation rooms", () => {
  const createGateway = () => {
    const chatService = {
      hasParticipant: jest.fn().mockResolvedValue(true),
    };
    const usersService = {
      resetAllStatuses: jest.fn().mockResolvedValue(undefined),
      isBlockedBetween: jest.fn().mockResolvedValue(false),
    };
    const gateway = new ChatGateway(
      chatService as never,
      usersService as never,
      {} as never,
      {} as never,
      {} as never,
    );
    const socketsJoin = jest.fn();
    const socketsLeave = jest.fn();
    const emit = jest.fn();
    gateway.server = {
      in: jest.fn(() => ({ socketsJoin, socketsLeave })),
      to: jest.fn(() => ({ emit })),
    } as never;
    return { gateway, chatService, usersService, socketsJoin, socketsLeave, emit };
  };

  it("clears stale online statuses when the server starts", async () => {
    const { gateway, usersService } = createGateway();

    await gateway.onApplicationBootstrap();

    expect(usersService.resetAllStatuses).toHaveBeenCalledTimes(1);
  });

  it("notifies every friend when a post is created", () => {
    const { gateway, emit } = createGateway();
    const post = { _id: "post-id", content: "Hello friends" };

    gateway.notifyFriendsOfPost(["user-a", "user-b"], post);

    expect(gateway.server.to).toHaveBeenNthCalledWith(1, "user:user-a");
    expect(gateway.server.to).toHaveBeenNthCalledWith(2, "user:user-b");
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenCalledWith("friendPostCreated", { post });
  });

  it("joins every participant socket and announces a new conversation", () => {
    const { gateway, socketsJoin, emit } = createGateway();
    const conversation = {
      _id: { toString: () => "conversation-id" },
      participants: [
        { _id: { toString: () => "user-a" } },
        { _id: { toString: () => "user-b" } },
      ],
    };

    gateway.notifyConversationCreated(conversation as never);

    expect(socketsJoin).toHaveBeenCalledTimes(2);
    expect(socketsJoin).toHaveBeenNthCalledWith(
      1,
      "conversation:conversation-id",
    );
    expect(socketsJoin).toHaveBeenNthCalledWith(
      2,
      "conversation:conversation-id",
    );
    expect(emit).toHaveBeenCalledTimes(2);
    expect(emit).toHaveBeenCalledWith("conversationCreated", { conversation });
  });

  it("removes all user sockets from a conversation room", () => {
    const { gateway, socketsLeave } = createGateway();

    gateway.removeUserFromConversationRoom("user-a", "conversation-id");

    expect(socketsLeave).toHaveBeenCalledWith("conversation:conversation-id");
  });

  it("relays call:incoming to target user when initiating a WebRTC call", async () => {
    const { gateway, emit } = createGateway();
    const client = { data: { userId: "user-a" } } as never;

    await gateway.handleCallInitiate(client, {
      targetUserId: "user-b",
      conversationId: "conv-1",
      callType: "video",
      callerName: "Alice",
      callerAvatar: "https://example.com/a.png",
    });

    expect(gateway.server.to).toHaveBeenCalledWith("user:user-b");
    expect(emit).toHaveBeenCalledWith("call:incoming", {
      fromUserId: "user-a",
      conversationId: "conv-1",
      callType: "video",
      callerName: "Alice",
      callerAvatar: "https://example.com/a.png",
    });
  });

  it("rejects call:initiate when users are blocked", async () => {
    const { gateway, usersService, emit } = createGateway();
    usersService.isBlockedBetween.mockResolvedValue(true);
    const client = { data: { userId: "user-a" } } as never;

    await expect(
      gateway.handleCallInitiate(client, {
        targetUserId: "user-b",
        conversationId: "conv-1",
        callType: "voice",
      }),
    ).rejects.toThrow("Cannot call this user");
    expect(emit).not.toHaveBeenCalled();
  });

  it("relays call:offer to target user", async () => {
    const { gateway, emit } = createGateway();
    const client = { data: { userId: "user-a" } } as never;
    const sdp = { type: "offer", sdp: "v=0..." };

    await gateway.handleCallOffer(client, {
      targetUserId: "user-b",
      conversationId: "conv-1",
      sdp,
    });

    expect(gateway.server.to).toHaveBeenCalledWith("user:user-b");
    expect(emit).toHaveBeenCalledWith("call:offer", {
      fromUserId: "user-a",
      conversationId: "conv-1",
      sdp,
    });
  });
});

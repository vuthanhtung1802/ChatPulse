import { ForbiddenException } from "@nestjs/common";
import { Types } from "mongoose";
import { PostsService } from "./posts.service";
import { CommentsService } from "./comments.service";

describe("PostsService & CommentsService Phase 5", () => {
  const authorId = new Types.ObjectId().toString();
  const otherId = new Types.ObjectId().toString();
  const postId = new Types.ObjectId().toString();

  it("rejects updating a post when requester is not the author", async () => {
    const postModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: postId,
          author: new Types.ObjectId(authorId),
          content: "Original",
        }),
      }),
    };
    const service = new PostsService(
      postModel as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.update(postId, otherId, { content: "Hacked" }),
    ).rejects.toThrow(ForbiddenException);
  });

  it("updates post content when requester is the author", async () => {
    const populated = { _id: postId, content: "Updated", author: authorId };
    const saveMock = jest.fn().mockResolvedValue({
      populate: jest.fn().mockResolvedValue(populated),
    });
    const postDoc = {
      _id: postId,
      author: new Types.ObjectId(authorId),
      content: "Original",
      mood: "",
      save: saveMock,
    };
    const postModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue(postDoc),
      }),
    };
    const service = new PostsService(
      postModel as never,
      {} as never,
      {} as never,
    );

    const updated = await service.update(postId, authorId, {
      content: "Updated",
      mood: "happy",
    });

    expect(postDoc.content).toBe("Updated");
    expect(postDoc.mood).toBe("happy");
    expect(updated).toBe(populated);
  });

  it("rejects updating a comment when requester is not the author", async () => {
    const commentId = new Types.ObjectId().toString();
    const commentModel = {
      findById: jest.fn().mockReturnValue({
        exec: jest.fn().mockResolvedValue({
          _id: commentId,
          author: new Types.ObjectId(authorId),
          content: "Old comment",
        }),
      }),
    };
    const service = new CommentsService(commentModel as never);

    await expect(
      service.update(commentId, otherId, "Edited"),
    ).rejects.toThrow(ForbiddenException);
  });
});

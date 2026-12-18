import React, { useState } from "react";
import { Crown, Shield, UserMinus, UserPlus, X, LogOut } from "lucide-react";
import { Conversation } from "../../../types/types";
import { useFriends } from "../../friends/FriendsContext";
import { chatService } from "../services/chat.service";

interface GroupManageModalProps {
  conversation: Conversation;
  currentUserId: string;
  onClose: () => void;
  onLeftGroup: (conversationId: string) => void;
}

export const GroupManageModal: React.FC<GroupManageModalProps> = ({
  conversation,
  currentUserId,
  onClose,
  onLeftGroup,
}) => {
  const { friends } = useFriends();
  const [groupName, setGroupName] = useState(conversation.participantName);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const isOwner = conversation.ownerId === currentUserId;
  const isAdmin =
    isOwner || Boolean(conversation.adminIds?.includes(currentUserId));
  const members = conversation.participants || [];
  const memberIds = new Set(members.map((m) => m.id));
  const addableFriends = friends.filter((f) => !memberIds.has(f._id));

  const runAction = async (fn: () => Promise<unknown>) => {
    setSaving(true);
    setError("");
    try {
      await fn();
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Thao tác thất bại";
      setError(Array.isArray(msg) ? msg.join(", ") : msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-surface-container-lowest border border-outline-variant shadow-xl overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-outline-variant/60">
          <h3 className="font-display font-bold text-base text-on-surface">
            Quản lý nhóm
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5 space-y-5 max-h-[75vh] overflow-y-auto">
          {error && (
            <div className="text-xs text-error bg-error/10 border border-error/20 rounded-xl px-3 py-2">
              {error}
            </div>
          )}

          {isAdmin && (
            <div className="space-y-2">
              <label className="text-xs font-semibold text-on-surface-variant">
                Tên nhóm
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-xl bg-surface-container-low border border-outline-variant text-sm text-on-surface focus:outline-hidden focus:border-primary"
                />
                <button
                  type="button"
                  disabled={saving || !groupName.trim()}
                  onClick={() =>
                    runAction(() =>
                      chatService.updateGroup(conversation.id, {
                        groupName: groupName.trim(),
                      }),
                    )
                  }
                  className="px-4 py-2 rounded-xl bg-primary text-on-primary text-xs font-semibold disabled:opacity-50 cursor-pointer"
                >
                  Lưu
                </button>
              </div>
            </div>
          )}

          <div className="space-y-2">
            <div className="text-xs font-semibold text-on-surface-variant">
              Thành viên ({members.length})
            </div>
            <div className="space-y-1.5">
              {members.map((member) => {
                const memberIsOwner = member.id === conversation.ownerId;
                const memberIsAdmin =
                  memberIsOwner ||
                  Boolean(conversation.adminIds?.includes(member.id));
                return (
                  <div
                    key={member.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-surface-container-low"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={member.avatar}
                        alt={member.name}
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-lg object-cover shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-on-surface truncate flex items-center gap-1">
                          {member.name}
                          {memberIsOwner && (
                            <Crown size={12} className="text-amber-500 shrink-0" />
                          )}
                          {!memberIsOwner && memberIsAdmin && (
                            <Shield size={12} className="text-primary shrink-0" />
                          )}
                        </div>
                        <div className="text-[10px] text-on-surface-variant">
                          {memberIsOwner
                            ? "Trưởng nhóm"
                            : memberIsAdmin
                              ? "Quản trị viên"
                              : "Thành viên"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {isOwner && !memberIsOwner && (
                        <button
                          type="button"
                          disabled={saving}
                          title={
                            memberIsAdmin ? "Gỡ quyền quản trị" : "Cấp quyền quản trị"
                          }
                          onClick={() =>
                            runAction(() =>
                              chatService.toggleGroupAdmin(
                                conversation.id,
                                member.id,
                              ),
                            )
                          }
                          className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-high cursor-pointer"
                        >
                          <Shield size={14} />
                        </button>
                      )}
                      {isAdmin &&
                        !memberIsOwner &&
                        member.id !== currentUserId && (
                          <button
                            type="button"
                            disabled={saving}
                            title="Xóa khỏi nhóm"
                            onClick={() =>
                              runAction(() =>
                                chatService.removeGroupMember(
                                  conversation.id,
                                  member.id,
                                ),
                              )
                            }
                            className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error/10 cursor-pointer"
                          >
                            <UserMinus size={14} />
                          </button>
                        )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {isAdmin && addableFriends.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-semibold text-on-surface-variant">
                Thêm bạn bè vào nhóm
              </div>
              <div className="space-y-1.5 max-h-36 overflow-y-auto">
                {addableFriends.map((friend) => (
                  <div
                    key={friend._id}
                    className="flex items-center justify-between p-2 rounded-xl bg-surface-container-low"
                  >
                    <span className="text-xs font-medium text-on-surface truncate">
                      {friend.name}
                    </span>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        runAction(() =>
                          chatService.addGroupMembers(conversation.id, [
                            friend._id,
                          ]),
                        )
                      }
                      className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/10 text-primary text-[11px] font-semibold hover:bg-primary/20 cursor-pointer"
                    >
                      <UserPlus size={12} /> Thêm
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="pt-2 border-t border-outline-variant/60">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                runAction(async () => {
                  await chatService.leaveConversation(conversation.id);
                  onLeftGroup(conversation.id);
                  onClose();
                })
              }
              className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-error/10 text-error text-xs font-semibold hover:bg-error/20 cursor-pointer"
            >
              <LogOut size={14} /> Rời khỏi nhóm
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

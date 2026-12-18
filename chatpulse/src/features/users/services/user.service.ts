import { apiClient } from "../../../lib/api/client";
import { ApiUser } from "../../../types/Api";

// User Service
export const userService = {
  async updateProfile(data: {
    name?: string;
    bio?: string;
    location?: string;
    website?: string;
    interests?: string[];
  }) {
    const response = await apiClient.put("/users/profile", data);
    return response.data;
  },

  async uploadAvatar(userId: string, file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.put(`/users/${userId}/avatar`, formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },

  async searchUsers(keyword: string) {
    const response = await apiClient.get<{ users: ApiUser[] } | ApiUser[]>(
      `/users/search?q=${encodeURIComponent(keyword)}`,
    );
    return Array.isArray(response.data) ? response.data : response.data.users;
  },

  async uploadFile(file: File) {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post("/users/upload", formData, {
      headers: {
        "Content-Type": "multipart/form-data",
      },
    });
    return response.data;
  },

  async getBlockedUsers() {
    const response = await apiClient.get<{ users: ApiUser[] }>("/users/blocked");
    return response.data.users || [];
  },

  async blockUser(userId: string) {
    const response = await apiClient.post(`/users/${userId}/block`);
    return response.data;
  },

  async unblockUser(userId: string) {
    const response = await apiClient.delete(`/users/${userId}/block`);
    return response.data;
  },

  async removeGalleryPhoto(userId: string, url: string) {
    const response = await apiClient.delete(`/users/${userId}/gallery`, {
      data: { url },
    });
    return response.data;
  },

  async setInitialPassword(newPassword: string) {
    const response = await apiClient.post("/users/password/set", {
      newPassword,
    });
    return response.data;
  },
};

import { onMounted, ref } from "vue";
import { apiClient } from "../services/apiClient";
import type { CreateRoomInput, GameRoom, PublicRoom } from "../types/lobby";

export const useRooms = () => {
  const publicRooms = ref<PublicRoom[]>([]);
  const currentRoom = ref<GameRoom | null>(null);
  const isCreatingRoom = ref(false);
  const isLeavingRoom = ref(false);
  const isJoiningRoom = ref(false);
  const isLoadingRooms = ref(true);
  const roomErrorMessage = ref("");

  const loadPublicRooms = async () => {
    isLoadingRooms.value = true;
    roomErrorMessage.value = "";

    try {
      publicRooms.value = await apiClient.getPublicRooms();
    } catch {
      roomErrorMessage.value = "公开房间暂时没连上，稍后再试。";
    } finally {
      isLoadingRooms.value = false;
    }
  };

  const createRoom = async (token: string, input: CreateRoomInput): Promise<GameRoom | null> => {
    isCreatingRoom.value = true;
    roomErrorMessage.value = "";

    try {
      currentRoom.value = await apiClient.createRoom(token, input);
      await loadPublicRooms();
      return currentRoom.value;
    } catch (error) {
      roomErrorMessage.value = error instanceof Error ? error.message : "创建房间失败。";
      return null;
    } finally {
      isCreatingRoom.value = false;
    }
  };

  const joinRoom = async (token: string, roomId: string): Promise<GameRoom | null> => {
    isJoiningRoom.value = true;
    roomErrorMessage.value = "";

    try {
      currentRoom.value = await apiClient.joinRoom(token, roomId);
      await loadPublicRooms();
      return currentRoom.value;
    } catch (error) {
      roomErrorMessage.value = error instanceof Error ? error.message : "加入房间失败。";
      return null;
    } finally {
      isJoiningRoom.value = false;
    }
  };

  const joinRoomByCode = async (token: string, roomCode: string): Promise<GameRoom | null> => {
    isJoiningRoom.value = true;
    roomErrorMessage.value = "";

    try {
      currentRoom.value = await apiClient.joinRoomByCode(token, roomCode);
      await loadPublicRooms();
      return currentRoom.value;
    } catch (error) {
      roomErrorMessage.value = error instanceof Error ? error.message : "房间码无效或已过期。";
      return null;
    } finally {
      isJoiningRoom.value = false;
    }
  };

  const refreshCurrentRoom = async (token: string): Promise<GameRoom | null> => {
    if (!currentRoom.value) {
      return null;
    }

    roomErrorMessage.value = "";

    try {
      currentRoom.value = await apiClient.getRoom(token, currentRoom.value.id);
      return currentRoom.value;
    } catch (error) {
      roomErrorMessage.value = error instanceof Error ? error.message : "房间状态刷新失败。";
      return null;
    }
  };

  const leaveCurrentRoom = async (token: string): Promise<GameRoom | null> => {
    if (!currentRoom.value) {
      return null;
    }

    isLeavingRoom.value = true;
    roomErrorMessage.value = "";

    try {
      const closedRoom = await apiClient.leaveRoom(token, currentRoom.value.id);
      currentRoom.value = null;
      await loadPublicRooms();
      return closedRoom;
    } catch (error) {
      roomErrorMessage.value = error instanceof Error ? error.message : "退出房间失败。";
      return null;
    } finally {
      isLeavingRoom.value = false;
    }
  };

  const clearCurrentRoom = () => {
    currentRoom.value = null;
    roomErrorMessage.value = "";
  };

  onMounted(loadPublicRooms);

  return {
    clearCurrentRoom,
    createRoom,
    currentRoom,
    isCreatingRoom,
    isJoiningRoom,
    isLeavingRoom,
    isLoadingRooms,
    joinRoom,
    joinRoomByCode,
    leaveCurrentRoom,
    loadPublicRooms,
    publicRooms,
    refreshCurrentRoom,
    roomErrorMessage
  };
};

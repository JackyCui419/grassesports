import { onBeforeUnmount, ref, watch, type Ref } from "vue";
import type { GameRoom } from "../types/lobby";
import type { RpsChoice, RpsMatchState, RpsServerMessage } from "../types/rps";

type SocketStatus = "closed" | "connected" | "connecting" | "idle";

const createSocketUrl = (roomId: string, token: string): string => {
  const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
  return `${protocol}//${window.location.host}/api/ws/rooms/${roomId}?token=${encodeURIComponent(token)}`;
};

export const useRpsSocket = (input: {
  room: Ref<GameRoom | null>;
  token: Ref<string | null>;
}) => {
  const rpsErrorMessage = ref("");
  const rpsState = ref<RpsMatchState | null>(null);
  const socketStatus = ref<SocketStatus>("idle");
  let socket: WebSocket | null = null;

  const closeSocket = () => {
    if (!socket) {
      return;
    }

    socket.close();
    socket = null;
  };

  const connect = () => {
    closeSocket();
    rpsErrorMessage.value = "";
    rpsState.value = null;

    if (!input.room.value || !input.token.value) {
      socketStatus.value = "idle";
      return;
    }

    socketStatus.value = "connecting";
    socket = new WebSocket(createSocketUrl(input.room.value.id, input.token.value));

    socket.addEventListener("open", () => {
      socketStatus.value = "connected";
      socket?.send(JSON.stringify({ type: "room:sync" }));
    });

    socket.addEventListener("message", (event) => {
      const payload = JSON.parse(event.data) as RpsServerMessage;

      if (payload.type === "error") {
        rpsErrorMessage.value = payload.message;
        return;
      }

      rpsState.value = payload.state;
    });

    socket.addEventListener("close", () => {
      socketStatus.value = "closed";
    });

    socket.addEventListener("error", () => {
      rpsErrorMessage.value = "实时对战连接失败。";
      socketStatus.value = "closed";
    });
  };

  const choose = (choice: RpsChoice) => {
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      rpsErrorMessage.value = "实时对战还没连接上。";
      return;
    }

    socket.send(
      JSON.stringify({
        choice,
        type: "rps:choose"
      })
    );
  };

  watch(
    () => [input.room.value?.id, input.token.value],
    connect,
    { immediate: true }
  );

  onBeforeUnmount(closeSocket);

  return {
    choose,
    reconnect: connect,
    rpsErrorMessage,
    rpsState,
    socketStatus
  };
};

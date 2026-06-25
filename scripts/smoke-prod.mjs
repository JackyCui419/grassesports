const baseUrl = (process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:8080").replace(/\/$/, "");
const wsBaseUrl = baseUrl.replace(/^http/, "ws");
const suffix = String(Date.now()).slice(-8);

const request = async (path, options = {}) => {
  const headers = { ...(options.headers ?? {}) };

  if (options.body) {
    headers["content-type"] = "application/json";
  }

  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers
  });
  const text = await response.text();
  const body = text ? JSON.parse(text) : null;

  if (!response.ok) {
    throw new Error(`${options.method ?? "GET"} ${path} -> ${response.status}: ${text}`);
  }

  return body;
};

const register = (nickname, avatarId) =>
  request("/api/auth/register", {
    body: JSON.stringify({
      avatarId,
      nickname,
      password: "123456"
    }),
    method: "POST"
  });

const waitOpen = (socket) =>
  new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error("Timed out waiting for WebSocket open.")), 5000);

    socket.addEventListener("open", () => {
      clearTimeout(timeout);
      resolve();
    }, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });

const waitPhase = (socket, phase) =>
  new Promise((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`Timed out waiting for ${phase}.`)), 10000);

    const onMessage = (event) => {
      const payload = JSON.parse(String(event.data));

      if (payload.type === "error") {
        clearTimeout(timeout);
        socket.removeEventListener("message", onMessage);
        reject(new Error(payload.message));
        return;
      }

      if (payload.state?.phase === phase) {
        clearTimeout(timeout);
        socket.removeEventListener("message", onMessage);
        resolve(payload.state);
      }
    };

    socket.addEventListener("message", onMessage);
    socket.addEventListener("error", reject, { once: true });
  });

const closeSocket = (socket) => {
  if (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING) {
    socket.close();
  }
};

let hostSocket;
let guestSocket;

try {
  const health = await request("/api/health");
  const dependencies = await request("/api/health/dependencies");
  const host = await register(`smokeA${suffix}`, "avatar-01");
  const guest = await register(`smokeB${suffix}`, "avatar-02");
  const createRoom = await request("/api/rooms", {
    body: JSON.stringify({
      bo: 1,
      gameId: "game-rock-paper-scissors",
      roomType: "public"
    }),
    headers: {
      authorization: `Bearer ${host.token}`
    },
    method: "POST"
  });
  const roomId = createRoom.room.id;

  await request(`/api/rooms/${roomId}/join`, {
    headers: {
      authorization: `Bearer ${guest.token}`
    },
    method: "POST"
  });

  hostSocket = new WebSocket(`${wsBaseUrl}/api/ws/rooms/${roomId}?token=${encodeURIComponent(host.token)}`);
  guestSocket = new WebSocket(`${wsBaseUrl}/api/ws/rooms/${roomId}?token=${encodeURIComponent(guest.token)}`);
  await Promise.all([waitOpen(hostSocket), waitOpen(guestSocket)]);
  await Promise.all([waitPhase(hostSocket, "choosing"), waitPhase(guestSocket, "choosing")]);

  const finishedPromise = waitPhase(hostSocket, "finished");
  hostSocket.send(JSON.stringify({ choice: "rock", type: "rps:choose" }));
  guestSocket.send(JSON.stringify({ choice: "scissors", type: "rps:choose" }));
  const finished = await finishedPromise;

  const hostStats = await request("/api/stats/me", {
    headers: {
      authorization: `Bearer ${host.token}`
    }
  });
  const guestStats = await request("/api/stats/me", {
    headers: {
      authorization: `Bearer ${guest.token}`
    }
  });
  const feedback = await request("/api/feedback", {
    body: JSON.stringify({
      category: "mobile",
      content: `smoke feedback ${suffix}`,
      pagePath: "smoke"
    }),
    headers: {
      authorization: `Bearer ${host.token}`
    },
    method: "POST"
  });
  const adminOverview = await request("/api/admin/overview", {
    headers: {
      authorization: `Bearer ${host.token}`
    }
  });
  const feedbackVisible = adminOverview.feedback.some((item) => item.id === feedback.feedback.id);

  const result = {
    baseUrl,
    dependenciesOk: dependencies.ok,
    feedbackVisible,
    guest: guest.user.nickname,
    guestLosses: guestStats.stats[0].losses,
    guestWins: guestStats.stats[0].wins,
    healthOk: health.ok,
    host: host.user.nickname,
    hostLosses: hostStats.stats[0].losses,
    hostWins: hostStats.stats[0].wins,
    roomId,
    winnerMatchesHost: finished.finalResult.winnerUserId === host.user.id
  };

  if (!result.healthOk || !result.dependenciesOk || !result.feedbackVisible || !result.winnerMatchesHost) {
    throw new Error(`Smoke result failed: ${JSON.stringify(result)}`);
  }

  console.log(JSON.stringify(result, null, 2));
} finally {
  if (hostSocket) {
    closeSocket(hostSocket);
  }
  if (guestSocket) {
    closeSocket(guestSocket);
  }
}

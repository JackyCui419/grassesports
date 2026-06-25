import { beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "./app.js";
import { serverConfig } from "./config/serverConfig.js";
import { storageConfig } from "./config/storageConfig.js";
import { sessionRepository } from "./modules/auth/sessionRepository.js";
import { chatRepository } from "./modules/chat/chatRepository.js";
import { chatRealtimeHub } from "./modules/chat/chatRealtimeHub.js";
import { feedbackRepository } from "./modules/feedback/feedbackRepository.js";
import { friendRepository } from "./modules/friends/friendRepository.js";
import { rpsMatchStore } from "./modules/realtime/rpsMatchStore.js";
import { roomRepository } from "./modules/rooms/roomRepository.js";
import { statsRepository } from "./modules/stats/statsRepository.js";
import { userRepository } from "./modules/users/userRepository.js";

describe("api app", () => {
  beforeEach(async () => {
    await userRepository.clear();
    await sessionRepository.clear();
    await roomRepository.clear();
    await rpsMatchStore.clear();
    await statsRepository.clear();
    await friendRepository.clear();
    await chatRepository.clear();
    await feedbackRepository.clear();
    chatRealtimeHub.clear();
  });

  it("returns health status", async () => {
    const app = await buildApp(serverConfig);
    const response = await app.inject({
      method: "GET",
      url: "/api/health"
    });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ ok: true });
  });

  it("returns games and official avatars", async () => {
    const app = await buildApp(serverConfig);
    const gamesResponse = await app.inject({
      method: "GET",
      url: "/api/games"
    });
    const avatarsResponse = await app.inject({
      method: "GET",
      url: "/api/avatars"
    });

    expect(gamesResponse.statusCode).toBe(200);
    expect(gamesResponse.json().games[0]).toMatchObject({
      gameKey: "rock_paper_scissors",
      status: "enabled"
    });
    expect(avatarsResponse.statusCode).toBe(200);
    expect(avatarsResponse.json().avatars).toHaveLength(3);
  });

  it("registers, logs in, and returns current user", async () => {
    const app = await buildApp(serverConfig);
    const registerResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "草地玩家",
        password: "123456",
        avatarId: "avatar-02"
      }
    });

    expect(registerResponse.statusCode).toBe(200);
    expect(registerResponse.json().user).toMatchObject({
      nickname: "草地玩家",
      avatarId: "avatar-02"
    });
    expect(registerResponse.json().token).toEqual(expect.any(String));

    const loginResponse = await app.inject({
      method: "POST",
      url: "/api/auth/login",
      payload: {
        nickname: "草地玩家",
        password: "123456"
      }
    });

    expect(loginResponse.statusCode).toBe(200);

    const meResponse = await app.inject({
      method: "GET",
      url: "/api/me",
      headers: {
        authorization: `Bearer ${loginResponse.json().token}`
      }
    });

    expect(meResponse.statusCode).toBe(200);
    expect(meResponse.json().user.nickname).toBe("草地玩家");
  });

  it("falls back to memory sessions when redis session store is unreachable", async () => {
    const originalRedisPort = storageConfig.redis.port;
    const originalSessionStore = storageConfig.session.store;
    storageConfig.redis.port = 1;
    storageConfig.session.store = "redis";

    try {
      const app = await buildApp(serverConfig);
      const registerResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "回退玩家",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const meResponse = await app.inject({
        headers: {
          authorization: `Bearer ${registerResponse.json().token}`
        },
        method: "GET",
        url: "/api/me"
      });

      expect(registerResponse.statusCode).toBe(200);
      expect(meResponse.statusCode).toBe(200);
      expect(meResponse.json().user.nickname).toBe("回退玩家");
    } finally {
      storageConfig.redis.port = originalRedisPort;
      storageConfig.session.store = originalSessionStore;
    }
  });

  it("falls back to memory users when mysql user store is unreachable", async () => {
    const originalMysqlPort = storageConfig.mysql.port;
    const originalUserStore = storageConfig.users.store;
    storageConfig.mysql.port = 1;
    storageConfig.users.store = "mysql";

    try {
      const app = await buildApp(serverConfig);
      const registerResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "用户回退",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const updateResponse = await app.inject({
        method: "PATCH",
        url: "/api/me/profile",
        headers: {
          authorization: `Bearer ${registerResponse.json().token}`
        },
        payload: {
          avatarId: "avatar-02",
          nickname: "用户回退新名"
        }
      });
      const loginResponse = await app.inject({
        method: "POST",
        url: "/api/auth/login",
        payload: {
          nickname: "用户回退新名",
          password: "123456"
        }
      });

      expect(registerResponse.statusCode).toBe(200);
      expect(updateResponse.statusCode).toBe(200);
      expect(updateResponse.json().user).toMatchObject({
        avatarId: "avatar-02",
        nickname: "用户回退新名"
      });
      expect(loginResponse.statusCode).toBe(200);

      await app.close();
    } finally {
      storageConfig.mysql.port = originalMysqlPort;
      storageConfig.users.store = originalUserStore;
    }
  });

  it("returns validation errors for invalid registration input", async () => {
    const app = await buildApp(serverConfig);
    const response = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "玩家12345678901234567",
        password: "123456",
        avatarId: "avatar-01"
      }
    });

    expect(response.statusCode).toBe(400);
    expect(response.json().message).toBe("昵称最多 16 位");
  });

  it("returns empty stats for a new user", async () => {
    const app = await buildApp(serverConfig);
    const registerResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "战绩玩家",
        password: "123456",
        avatarId: "avatar-01"
      }
    });

    const statsResponse = await app.inject({
      method: "GET",
      url: "/api/stats/me",
      headers: {
        authorization: `Bearer ${registerResponse.json().token}`
      }
    });

    expect(statsResponse.statusCode).toBe(200);
    expect(statsResponse.json().stats[0]).toMatchObject({
      gameKey: "rock_paper_scissors",
      losses: 0,
      totalMatches: 0,
      winRate: 0,
      wins: 0
    });
  });

  it("falls back to memory stats when mysql stats store is unreachable", async () => {
    const originalMysqlPort = storageConfig.mysql.port;
    const originalStatsStore = storageConfig.stats.store;
    storageConfig.mysql.port = 1;
    storageConfig.stats.store = "mysql";

    try {
      const app = await buildApp(serverConfig);
      const winnerResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "战绩回退胜者",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const loserResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "战绩回退败者",
          password: "123456",
          avatarId: "avatar-02"
        }
      });
      const recordInput = {
        endReason: "normal" as const,
        finalScore: {
          guest: 0,
          host: 1
        },
        gameId: "game-rock-paper-scissors",
        gameKey: "rock_paper_scissors",
        loserUserId: loserResponse.json().user.id as string,
        roomId: "stats-fallback-room",
        winnerUserId: winnerResponse.json().user.id as string
      };

      const firstRecord = await statsRepository.recordMatch(recordInput);
      const duplicateRecord = await statsRepository.recordMatch(recordInput);
      const winnerStatsResponse = await app.inject({
        method: "GET",
        url: "/api/stats/me",
        headers: {
          authorization: `Bearer ${winnerResponse.json().token}`
        }
      });
      const loserStatsResponse = await app.inject({
        method: "GET",
        url: "/api/stats/me",
        headers: {
          authorization: `Bearer ${loserResponse.json().token}`
        }
      });

      expect(firstRecord).toBe(true);
      expect(duplicateRecord).toBe(false);
      expect(winnerStatsResponse.json().stats[0]).toMatchObject({
        losses: 0,
        totalMatches: 1,
        winRate: 100,
        wins: 1
      });
      expect(loserStatsResponse.json().stats[0]).toMatchObject({
        losses: 1,
        totalMatches: 1,
        winRate: 0,
        wins: 0
      });

      await app.close();
    } finally {
      storageConfig.mysql.port = originalMysqlPort;
      storageConfig.stats.store = originalStatsStore;
    }
  });

  it("updates current user profile with nickname and official avatar", async () => {
    const app = await buildApp(serverConfig);
    const registerResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "旧昵称",
        password: "123456",
        avatarId: "avatar-01"
      }
    });

    const updateResponse = await app.inject({
      method: "PATCH",
      url: "/api/me/profile",
      headers: {
        authorization: `Bearer ${registerResponse.json().token}`
      },
      payload: {
        avatarId: "avatar-03",
        nickname: "新昵称"
      }
    });

    expect(updateResponse.statusCode).toBe(200);
    expect(updateResponse.json().user).toMatchObject({
      avatarId: "avatar-03",
      nickname: "新昵称"
    });
    expect(updateResponse.json().user).not.toHaveProperty("passwordHash");

    const meResponse = await app.inject({
      method: "GET",
      url: "/api/me",
      headers: {
        authorization: `Bearer ${registerResponse.json().token}`
      }
    });

    expect(meResponse.json().user.nickname).toBe("新昵称");
  });

  it("rejects duplicate profile nicknames and invalid official avatars", async () => {
    const app = await buildApp(serverConfig);
    const firstResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "已占用",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const secondResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "待修改",
        password: "123456",
        avatarId: "avatar-02"
      }
    });

    const duplicateResponse = await app.inject({
      method: "PATCH",
      url: "/api/me/profile",
      headers: {
        authorization: `Bearer ${secondResponse.json().token}`
      },
      payload: {
        nickname: firstResponse.json().user.nickname
      }
    });

    expect(duplicateResponse.statusCode).toBe(409);
    expect(duplicateResponse.json().message).toBe("这个昵称已经被使用。");

    const invalidAvatarResponse = await app.inject({
      method: "PATCH",
      url: "/api/me/profile",
      headers: {
        authorization: `Bearer ${secondResponse.json().token}`
      },
      payload: {
        avatarId: "custom-upload"
      }
    });

    expect(invalidAvatarResponse.statusCode).toBe(400);
    expect(invalidAvatarResponse.json().message).toBe("请选择有效的官方头像。");
  });

  it("searches users and accepts a friend request", async () => {
    const app = await buildApp(serverConfig);
    const requesterResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "好友甲",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const recipientResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "好友乙",
        password: "123456",
        avatarId: "avatar-02"
      }
    });

    const searchResponse = await app.inject({
      method: "GET",
      url: "/api/friends/search?nickname=好友乙",
      headers: {
        authorization: `Bearer ${requesterResponse.json().token}`
      }
    });

    expect(searchResponse.statusCode).toBe(200);
    expect(searchResponse.json().users).toHaveLength(1);
    expect(searchResponse.json().users[0]).toMatchObject({
      nickname: "好友乙"
    });
    expect(searchResponse.json().users[0]).not.toHaveProperty("passwordHash");

    const requestResponse = await app.inject({
      method: "POST",
      url: "/api/friends/request",
      headers: {
        authorization: `Bearer ${requesterResponse.json().token}`
      },
      payload: {
        targetUserId: recipientResponse.json().user.id
      }
    });

    expect(requestResponse.statusCode).toBe(200);
    expect(requestResponse.json().request).toMatchObject({
      requester: {
        nickname: "好友甲"
      },
      recipient: {
        nickname: "好友乙"
      },
      status: "pending"
    });

    const recipientFriendsBeforeAccept = await app.inject({
      method: "GET",
      url: "/api/friends",
      headers: {
        authorization: `Bearer ${recipientResponse.json().token}`
      }
    });

    expect(recipientFriendsBeforeAccept.statusCode).toBe(200);
    expect(recipientFriendsBeforeAccept.json().incomingRequests).toHaveLength(1);

    const acceptResponse = await app.inject({
      method: "POST",
      url: `/api/friends/requests/${requestResponse.json().request.id}/accept`,
      headers: {
        authorization: `Bearer ${recipientResponse.json().token}`
      }
    });

    expect(acceptResponse.statusCode).toBe(200);
    expect(acceptResponse.json().friends[0]).toMatchObject({
      nickname: "好友甲"
    });
    expect(acceptResponse.json().incomingRequests).toHaveLength(0);

    const requesterFriendsResponse = await app.inject({
      method: "GET",
      url: "/api/friends",
      headers: {
        authorization: `Bearer ${requesterResponse.json().token}`
      }
    });

    expect(requesterFriendsResponse.statusCode).toBe(200);
    expect(requesterFriendsResponse.json().friends[0]).toMatchObject({
      nickname: "好友乙"
    });
  });

  it("falls back to memory friends when mysql friend store is unreachable", async () => {
    const originalMysqlPort = storageConfig.mysql.port;
    const originalFriendStore = storageConfig.friends.store;
    storageConfig.mysql.port = 1;
    storageConfig.friends.store = "mysql";

    try {
      const app = await buildApp(serverConfig);
      const requesterResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "好友回退甲",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const recipientResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "好友回退乙",
          password: "123456",
          avatarId: "avatar-02"
        }
      });
      const requestResponse = await app.inject({
        method: "POST",
        url: "/api/friends/request",
        headers: {
          authorization: `Bearer ${requesterResponse.json().token}`
        },
        payload: {
          targetUserId: recipientResponse.json().user.id
        }
      });
      const acceptResponse = await app.inject({
        method: "POST",
        url: `/api/friends/requests/${requestResponse.json().request.id}/accept`,
        headers: {
          authorization: `Bearer ${recipientResponse.json().token}`
        }
      });
      const chatResponse = await app.inject({
        method: "POST",
        url: `/api/chat/friends/${recipientResponse.json().user.id}/messages`,
        headers: {
          authorization: `Bearer ${requesterResponse.json().token}`
        },
        payload: {
          content: "数据库没醒也能先聊天"
        }
      });

      expect(requestResponse.statusCode).toBe(200);
      expect(acceptResponse.statusCode).toBe(200);
      expect(acceptResponse.json().friends[0]).toMatchObject({
        nickname: "好友回退甲"
      });
      expect(chatResponse.statusCode).toBe(200);
      expect(chatResponse.json().message.content).toBe("数据库没醒也能先聊天");

      await app.close();
    } finally {
      storageConfig.mysql.port = originalMysqlPort;
      storageConfig.friends.store = originalFriendStore;
    }
  });

  it("does not allow users to send friend requests to themselves", async () => {
    const app = await buildApp(serverConfig);
    const registerResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "自己好友",
        password: "123456",
        avatarId: "avatar-01"
      }
    });

    const requestResponse = await app.inject({
      method: "POST",
      url: "/api/friends/request",
      headers: {
        authorization: `Bearer ${registerResponse.json().token}`
      },
      payload: {
        targetUserId: registerResponse.json().user.id
      }
    });

    expect(requestResponse.statusCode).toBe(400);
    expect(requestResponse.json().message).toBe("不能添加自己为好友。");
  });

  it("lets friends exchange text chat messages", async () => {
    const app = await buildApp(serverConfig);
    const leftResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "聊天甲",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const rightResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "聊天乙",
        password: "123456",
        avatarId: "avatar-02"
      }
    });
    const requestResponse = await app.inject({
      method: "POST",
      url: "/api/friends/request",
      headers: {
        authorization: `Bearer ${leftResponse.json().token}`
      },
      payload: {
        targetUserId: rightResponse.json().user.id
      }
    });

    await app.inject({
      method: "POST",
      url: `/api/friends/requests/${requestResponse.json().request.id}/accept`,
      headers: {
        authorization: `Bearer ${rightResponse.json().token}`
      }
    });

    const sendResponse = await app.inject({
      method: "POST",
      url: `/api/chat/friends/${rightResponse.json().user.id}/messages`,
      headers: {
        authorization: `Bearer ${leftResponse.json().token}`
      },
      payload: {
        content: "来一局吗"
      }
    });

    expect(sendResponse.statusCode).toBe(200);
    expect(sendResponse.json().message).toMatchObject({
      content: "来一局吗",
      recipient: {
        nickname: "聊天乙"
      },
      sender: {
        nickname: "聊天甲"
      }
    });
    expect(sendResponse.json().message.expiresAt).toEqual(expect.any(String));

    const replyResponse = await app.inject({
      method: "POST",
      url: `/api/chat/friends/${leftResponse.json().user.id}/messages`,
      headers: {
        authorization: `Bearer ${rightResponse.json().token}`
      },
      payload: {
        content: "可以"
      }
    });

    expect(replyResponse.statusCode).toBe(200);

    const messagesResponse = await app.inject({
      method: "GET",
      url: `/api/chat/friends/${rightResponse.json().user.id}/messages`,
      headers: {
        authorization: `Bearer ${leftResponse.json().token}`
      }
    });

    expect(messagesResponse.statusCode).toBe(200);
    expect(messagesResponse.json().messages).toHaveLength(2);
    expect(messagesResponse.json().messages.map((message: { content: string }) => message.content)).toEqual([
      "来一局吗",
      "可以"
    ]);
  });

  it("falls back to memory chat when redis chat store is unreachable", async () => {
    const originalRedisPort = storageConfig.redis.port;
    const originalChatStore = storageConfig.chat.store;
    storageConfig.redis.port = 1;
    storageConfig.chat.store = "redis";

    try {
      const app = await buildApp(serverConfig);
      const leftResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "缓存回退甲",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const rightResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "缓存回退乙",
          password: "123456",
          avatarId: "avatar-02"
        }
      });
      const requestResponse = await app.inject({
        method: "POST",
        url: "/api/friends/request",
        headers: {
          authorization: `Bearer ${leftResponse.json().token}`
        },
        payload: {
          targetUserId: rightResponse.json().user.id
        }
      });

      await app.inject({
        method: "POST",
        url: `/api/friends/requests/${requestResponse.json().request.id}/accept`,
        headers: {
          authorization: `Bearer ${rightResponse.json().token}`
        }
      });

      const sendResponse = await app.inject({
        method: "POST",
        url: `/api/chat/friends/${rightResponse.json().user.id}/messages`,
        headers: {
          authorization: `Bearer ${leftResponse.json().token}`
        },
        payload: {
          content: "Redis 不在也能聊"
        }
      });
      const messagesResponse = await app.inject({
        method: "GET",
        url: `/api/chat/friends/${rightResponse.json().user.id}/messages`,
        headers: {
          authorization: `Bearer ${leftResponse.json().token}`
        }
      });

      expect(sendResponse.statusCode).toBe(200);
      expect(messagesResponse.statusCode).toBe(200);
      expect(messagesResponse.json().messages).toHaveLength(1);
      expect(messagesResponse.json().messages[0]).toMatchObject({
        content: "Redis 不在也能聊",
        senderId: leftResponse.json().user.id
      });
    } finally {
      storageConfig.redis.port = originalRedisPort;
      storageConfig.chat.store = originalChatStore;
    }
  });

  it("rejects chat messages between non-friends", async () => {
    const app = await buildApp(serverConfig);
    const leftResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "非好友甲",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const rightResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "非好友乙",
        password: "123456",
        avatarId: "avatar-02"
      }
    });

    const response = await app.inject({
      method: "POST",
      url: `/api/chat/friends/${rightResponse.json().user.id}/messages`,
      headers: {
        authorization: `Bearer ${leftResponse.json().token}`
      },
      payload: {
        content: "hello"
      }
    });

    expect(response.statusCode).toBe(403);
    expect(response.json().message).toBe("只有好友之间可以发消息。");
  });

  it("pushes friend chat messages over websocket", async () => {
    const app = await buildApp(serverConfig);
    const leftResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "实时甲",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const rightResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "实时乙",
        password: "123456",
        avatarId: "avatar-02"
      }
    });
    const requestResponse = await app.inject({
      method: "POST",
      url: "/api/friends/request",
      headers: {
        authorization: `Bearer ${leftResponse.json().token}`
      },
      payload: {
        targetUserId: rightResponse.json().user.id
      }
    });

    await app.inject({
      method: "POST",
      url: `/api/friends/requests/${requestResponse.json().request.id}/accept`,
      headers: {
        authorization: `Bearer ${rightResponse.json().token}`
      }
    });
    await app.ready();

    const rightSocket = await app.injectWS(`/api/ws/chat?token=${rightResponse.json().token}`);
    const pushedMessage = new Promise<{ message: { content: string; senderId: string }; type: string }>(
      (resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Timed out waiting for chat push.")), 2000);

        rightSocket.on("message", (message) => {
          const payload = JSON.parse(message.toString()) as {
            message?: { content: string; senderId: string };
            type: string;
          };

          if (payload.type === "chat:message" && payload.message) {
            clearTimeout(timeout);
            resolve({ message: payload.message, type: payload.type });
          }
        });
      }
    );

    await app.inject({
      method: "POST",
      url: `/api/chat/friends/${rightResponse.json().user.id}/messages`,
      headers: {
        authorization: `Bearer ${leftResponse.json().token}`
      },
      payload: {
        content: "实时来一局"
      }
    });

    await expect(pushedMessage).resolves.toMatchObject({
      message: {
        content: "实时来一局",
        senderId: leftResponse.json().user.id
      },
      type: "chat:message"
    });

    rightSocket.close();
    await app.close();
  });

  it("sends a structured game invite message for a private waiting room", async () => {
    const app = await buildApp(serverConfig);
    const hostResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "邀请房主",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const friendResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "邀请好友",
        password: "123456",
        avatarId: "avatar-02"
      }
    });
    const requestResponse = await app.inject({
      method: "POST",
      url: "/api/friends/request",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        targetUserId: friendResponse.json().user.id
      }
    });

    await app.inject({
      method: "POST",
      url: `/api/friends/requests/${requestResponse.json().request.id}/accept`,
      headers: {
        authorization: `Bearer ${friendResponse.json().token}`
      }
    });

    const roomResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        bo: 5,
        gameId: "game-rock-paper-scissors",
        roomType: "private"
      }
    });
    const inviteResponse = await app.inject({
      method: "POST",
      url: `/api/chat/friends/${friendResponse.json().user.id}/game-invites`,
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        roomId: roomResponse.json().room.id
      }
    });

    expect(inviteResponse.statusCode).toBe(200);
    expect(inviteResponse.json().message).toMatchObject({
      content: "邀请你加入石头剪刀布私密房",
      gameInvite: {
        bo: 5,
        gameKey: "rock_paper_scissors",
        gameName: "石头剪刀布",
        roomCode: roomResponse.json().room.roomCode,
        roomId: roomResponse.json().room.id,
        winTarget: 3
      },
      messageType: "game_invite",
      recipientId: friendResponse.json().user.id,
      senderId: hostResponse.json().user.id
    });

    const messagesResponse = await app.inject({
      method: "GET",
      url: `/api/chat/friends/${hostResponse.json().user.id}/messages`,
      headers: {
        authorization: `Bearer ${friendResponse.json().token}`
      }
    });

    expect(messagesResponse.json().messages[0]).toMatchObject({
      gameInvite: {
        roomCode: roomResponse.json().room.roomCode
      },
      messageType: "game_invite"
    });
  });

  it("rejects game invites from non-host users", async () => {
    const app = await buildApp(serverConfig);
    const hostResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "真房主",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const friendResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "非房主好友",
        password: "123456",
        avatarId: "avatar-02"
      }
    });
    const requestResponse = await app.inject({
      method: "POST",
      url: "/api/friends/request",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        targetUserId: friendResponse.json().user.id
      }
    });

    await app.inject({
      method: "POST",
      url: `/api/friends/requests/${requestResponse.json().request.id}/accept`,
      headers: {
        authorization: `Bearer ${friendResponse.json().token}`
      }
    });

    const roomResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        bo: 3,
        gameId: "game-rock-paper-scissors",
        roomType: "private"
      }
    });
    const inviteResponse = await app.inject({
      method: "POST",
      url: `/api/chat/friends/${hostResponse.json().user.id}/game-invites`,
      headers: {
        authorization: `Bearer ${friendResponse.json().token}`
      },
      payload: {
        roomId: roomResponse.json().room.id
      }
    });

    expect(inviteResponse.statusCode).toBe(403);
    expect(inviteResponse.json().message).toBe("只有房主可以发送这个房间邀请。");
  });

  it("creates a room and lists public waiting rooms", async () => {
    const app = await buildApp(serverConfig);
    const registerResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "房主玩家",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const token = registerResponse.json().token as string;

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${token}`
      },
      payload: {
        gameId: "game-rock-paper-scissors",
        roomType: "public",
        bo: 5
      }
    });

    expect(createResponse.statusCode).toBe(200);
    expect(createResponse.json().room).toMatchObject({
      gameKey: "rock_paper_scissors",
      roomType: "public",
      status: "waiting",
      config: {
        bo: 5,
        winTarget: 3,
        roundSeconds: 15
      },
      host: {
        nickname: "房主玩家"
      }
    });

    const publicRoomsResponse = await app.inject({
      method: "GET",
      url: "/api/rooms/public"
    });

    expect(publicRoomsResponse.statusCode).toBe(200);
    expect(publicRoomsResponse.json().rooms).toHaveLength(1);
    expect(publicRoomsResponse.json().rooms[0]).not.toHaveProperty("roomCode");
  });

  it("returns a room code for private rooms", async () => {
    const app = await buildApp(serverConfig);
    const registerResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "私密房主",
        password: "123456",
        avatarId: "avatar-03"
      }
    });

    const createResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${registerResponse.json().token}`
      },
      payload: {
        gameId: "game-rock-paper-scissors",
        roomType: "private",
        bo: 11
      }
    });

    expect(createResponse.statusCode).toBe(200);
    expect(createResponse.json().room.roomCode).toMatch(/^\d{6}$/);
    expect(createResponse.json().room.config.winTarget).toBe(6);
  });

  it("lets another user join a public room", async () => {
    const app = await buildApp(serverConfig);
    const hostResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "公开房主",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const guestResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "公开对手",
        password: "123456",
        avatarId: "avatar-02"
      }
    });
    const createResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        gameId: "game-rock-paper-scissors",
        roomType: "public",
        bo: 3
      }
    });
    const roomId = createResponse.json().room.id as string;

    const joinResponse = await app.inject({
      method: "POST",
      url: `/api/rooms/${roomId}/join`,
      headers: {
        authorization: `Bearer ${guestResponse.json().token}`
      }
    });

    expect(joinResponse.statusCode).toBe(200);
    expect(joinResponse.json().room).toMatchObject({
      currentPlayers: 2,
      guest: {
        nickname: "公开对手"
      }
    });

    const publicRoomsResponse = await app.inject({
      method: "GET",
      url: "/api/rooms/public"
    });

    expect(publicRoomsResponse.json().rooms).toHaveLength(0);
  });

  it("joins a private room by room code", async () => {
    const app = await buildApp(serverConfig);
    const hostResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "暗号房主",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const guestResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "暗号对手",
        password: "123456",
        avatarId: "avatar-03"
      }
    });
    const createResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        gameId: "game-rock-paper-scissors",
        roomType: "private",
        bo: 5
      }
    });

    const joinResponse = await app.inject({
      method: "POST",
      url: "/api/rooms/join-by-code",
      headers: {
        authorization: `Bearer ${guestResponse.json().token}`
      },
      payload: {
        roomCode: createResponse.json().room.roomCode
      }
    });

    expect(joinResponse.statusCode).toBe(200);
    expect(joinResponse.json().room).toMatchObject({
      roomType: "private",
      guest: {
        nickname: "暗号对手"
      }
    });
  });

  it("falls back to memory rooms when redis room store is unreachable", async () => {
    const originalRedisPort = storageConfig.redis.port;
    const originalRoomStore = storageConfig.rooms.store;
    storageConfig.redis.port = 1;
    storageConfig.rooms.store = "redis";

    try {
      const app = await buildApp(serverConfig);
      const hostResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "房间回退房主",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const guestResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "房间回退对手",
          password: "123456",
          avatarId: "avatar-02"
        }
      });

      const createPublicResponse = await app.inject({
        method: "POST",
        url: "/api/rooms",
        headers: {
          authorization: `Bearer ${hostResponse.json().token}`
        },
        payload: {
          bo: 3,
          gameId: "game-rock-paper-scissors",
          roomType: "public"
        }
      });
      const publicRoomsResponse = await app.inject({
        method: "GET",
        url: "/api/rooms/public"
      });
      const joinPublicResponse = await app.inject({
        method: "POST",
        url: `/api/rooms/${createPublicResponse.json().room.id}/join`,
        headers: {
          authorization: `Bearer ${guestResponse.json().token}`
        }
      });

      expect(createPublicResponse.statusCode).toBe(200);
      expect(publicRoomsResponse.statusCode).toBe(200);
      expect(publicRoomsResponse.json().rooms).toHaveLength(1);
      expect(joinPublicResponse.statusCode).toBe(200);
      expect(joinPublicResponse.json().room.guest.nickname).toBe("房间回退对手");

      const createPrivateResponse = await app.inject({
        method: "POST",
        url: "/api/rooms",
        headers: {
          authorization: `Bearer ${hostResponse.json().token}`
        },
        payload: {
          bo: 5,
          gameId: "game-rock-paper-scissors",
          roomType: "private"
        }
      });
      const joinPrivateResponse = await app.inject({
        method: "POST",
        url: "/api/rooms/join-by-code",
        headers: {
          authorization: `Bearer ${guestResponse.json().token}`
        },
        payload: {
          roomCode: createPrivateResponse.json().room.roomCode
        }
      });

      expect(createPrivateResponse.statusCode).toBe(200);
      expect(createPrivateResponse.json().room.roomCode).toMatch(/^\d{6}$/);
      expect(joinPrivateResponse.statusCode).toBe(200);
      expect(joinPrivateResponse.json().room).toMatchObject({
        roomType: "private",
        guest: {
          nickname: "房间回退对手"
        }
      });
    } finally {
      storageConfig.redis.port = originalRedisPort;
      storageConfig.rooms.store = originalRoomStore;
    }
  });

  it("closes a room when a participant leaves", async () => {
    const app = await buildApp(serverConfig);
    const hostResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "离开房主",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const createResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        gameId: "game-rock-paper-scissors",
        roomType: "public",
        bo: 1
      }
    });
    const roomId = createResponse.json().room.id as string;

    const leaveResponse = await app.inject({
      method: "POST",
      url: `/api/rooms/${roomId}/leave`,
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      }
    });

    expect(leaveResponse.statusCode).toBe(200);
    expect(leaveResponse.json().room).toMatchObject({
      status: "closed",
      closedAt: expect.any(String)
    });
  });

  it("requires login for admin overview", async () => {
    const app = await buildApp(serverConfig);
    const response = await app.inject({
      method: "GET",
      url: "/api/admin/overview"
    });

    expect(response.statusCode).toBe(401);
  });

  it("returns sanitized admin overview for logged in users", async () => {
    const app = await buildApp(serverConfig);
    const hostResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "管理房主",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const createResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        gameId: "game-rock-paper-scissors",
        roomType: "private",
        bo: 7
      }
    });
    const feedbackResponse = await app.inject({
      method: "POST",
      url: "/api/feedback",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`,
        "user-agent": "vitest mobile safari"
      },
      payload: {
        category: "mobile",
        contact: "微信联系",
        content: "手机流量下完成了一局，但创建房间后想反馈按钮位置。",
        pagePath: "lobby"
      }
    });

    const overviewResponse = await app.inject({
      method: "GET",
      url: "/api/admin/overview",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      }
    });

    expect(createResponse.statusCode).toBe(200);
    expect(feedbackResponse.statusCode).toBe(200);
    expect(feedbackResponse.json().feedback).toMatchObject({
      category: "mobile",
      content: "手机流量下完成了一局，但创建房间后想反馈按钮位置。",
      pagePath: "lobby",
      user: {
        nickname: "管理房主"
      }
    });
    expect(overviewResponse.statusCode).toBe(200);
    expect(overviewResponse.json()).toMatchObject({
      feedback: [
        {
          category: "mobile",
          user: {
            nickname: "管理房主"
          }
        }
      ],
      roomCounts: {
        waiting: 1
      },
      roomTypeCounts: {
        private: 1
      },
      totalRooms: 1,
      totalUsers: 1
    });
    expect(overviewResponse.json().users[0]).toMatchObject({
      nickname: "管理房主",
      totalLosses: 0,
      totalMatches: 0,
      totalWinRate: 0,
      totalWins: 0
    });
    expect(overviewResponse.json().users[0]).not.toHaveProperty("passwordHash");
    expect(overviewResponse.json().rooms[0]).toMatchObject({
      config: {
        bo: 7,
        winTarget: 4
      },
      host: {
        nickname: "管理房主"
      },
      roomType: "private",
      status: "waiting"
    });
    expect(overviewResponse.json().rooms[0]).not.toHaveProperty("roomCode");
    expect(overviewResponse.json().rooms[0]).not.toHaveProperty("inviteToken");
  });

  it("falls back to memory feedback when mysql feedback store is unreachable", async () => {
    const originalMysqlPort = storageConfig.mysql.port;
    const originalFeedbackStore = storageConfig.feedback.store;
    storageConfig.mysql.port = 1;
    storageConfig.feedback.store = "mysql";

    try {
      const app = await buildApp(serverConfig);
      const registerResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "反馈回退玩家",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const feedbackResponse = await app.inject({
        method: "POST",
        url: "/api/feedback",
        headers: {
          authorization: `Bearer ${registerResponse.json().token}`
        },
        payload: {
          category: "bug",
          content: "创建房间后反馈一次，用于验证 MySQL 不可达时仍然可记录。",
          pagePath: "lobby"
        }
      });
      const overviewResponse = await app.inject({
        method: "GET",
        url: "/api/admin/overview",
        headers: {
          authorization: `Bearer ${registerResponse.json().token}`
        }
      });

      expect(feedbackResponse.statusCode).toBe(200);
      expect(overviewResponse.json().feedback[0]).toMatchObject({
        category: "bug",
        user: {
          nickname: "反馈回退玩家"
        }
      });

      await app.close();
    } finally {
      storageConfig.mysql.port = originalMysqlPort;
      storageConfig.feedback.store = originalFeedbackStore;
    }
  });

  it("plays a BO1 rock paper scissors match over websocket", async () => {
    const app = await buildApp(serverConfig);
    const hostResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "出拳房主",
        password: "123456",
        avatarId: "avatar-01"
      }
    });
    const guestResponse = await app.inject({
      method: "POST",
      url: "/api/auth/register",
      payload: {
        nickname: "出拳对手",
        password: "123456",
        avatarId: "avatar-02"
      }
    });
    const createResponse = await app.inject({
      method: "POST",
      url: "/api/rooms",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      },
      payload: {
        gameId: "game-rock-paper-scissors",
        roomType: "public",
        bo: 1
      }
    });
    const roomId = createResponse.json().room.id as string;

    await app.inject({
      method: "POST",
      url: `/api/rooms/${roomId}/join`,
      headers: {
        authorization: `Bearer ${guestResponse.json().token}`
      }
    });
    await app.ready();

    const hostSocket = await app.injectWS(`/api/ws/rooms/${roomId}?token=${hostResponse.json().token}`);
    const guestSocket = await app.injectWS(`/api/ws/rooms/${roomId}?token=${guestResponse.json().token}`);

    const waitForFinished = (socket: typeof hostSocket) =>
      new Promise<{ state: { finalResult: { winnerUserId: string }; phase: string } }>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Timed out waiting for match result.")), 2000);

        socket.on("message", (message) => {
          const payload = JSON.parse(message.toString()) as {
            state?: { finalResult: { winnerUserId: string } | null; phase: string };
          };

          if (payload.state?.phase === "finished" && payload.state.finalResult) {
            clearTimeout(timeout);
            resolve({ state: payload.state as { finalResult: { winnerUserId: string }; phase: string } });
          }
        });
      });

    const finishedPromise = waitForFinished(hostSocket);

    hostSocket.send(JSON.stringify({ choice: "rock", type: "rps:choose" }));
    guestSocket.send(JSON.stringify({ choice: "scissors", type: "rps:choose" }));

    const finished = await finishedPromise;
    expect(finished.state.finalResult.winnerUserId).toBe(hostResponse.json().user.id);

    const hostStatsResponse = await app.inject({
      method: "GET",
      url: "/api/stats/me",
      headers: {
        authorization: `Bearer ${hostResponse.json().token}`
      }
    });
    const guestStatsResponse = await app.inject({
      method: "GET",
      url: "/api/stats/me",
      headers: {
        authorization: `Bearer ${guestResponse.json().token}`
      }
    });

    expect(hostStatsResponse.json().stats[0]).toMatchObject({
      losses: 0,
      totalMatches: 1,
      winRate: 100,
      wins: 1
    });
    expect(guestStatsResponse.json().stats[0]).toMatchObject({
      losses: 1,
      totalMatches: 1,
      winRate: 0,
      wins: 0
    });

    hostSocket.close();
    guestSocket.close();
    await app.close();
  });

  it("falls back to memory RPS match state when redis match store is unreachable", async () => {
    const originalRedisPort = storageConfig.redis.port;
    const originalRpsMatchStore = storageConfig.rpsMatches.store;
    storageConfig.redis.port = 1;
    storageConfig.rpsMatches.store = "redis";

    try {
      const app = await buildApp(serverConfig);
      const hostResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "状态回退房主",
          password: "123456",
          avatarId: "avatar-01"
        }
      });
      const guestResponse = await app.inject({
        method: "POST",
        url: "/api/auth/register",
        payload: {
          nickname: "状态回退对手",
          password: "123456",
          avatarId: "avatar-02"
        }
      });
      const createResponse = await app.inject({
        method: "POST",
        url: "/api/rooms",
        headers: {
          authorization: `Bearer ${hostResponse.json().token}`
        },
        payload: {
          bo: 1,
          gameId: "game-rock-paper-scissors",
          roomType: "public"
        }
      });
      const roomId = createResponse.json().room.id as string;

      await app.inject({
        method: "POST",
        url: `/api/rooms/${roomId}/join`,
        headers: {
          authorization: `Bearer ${guestResponse.json().token}`
        }
      });
      await app.ready();

      const hostSocket = await app.injectWS(`/api/ws/rooms/${roomId}?token=${hostResponse.json().token}`);
      const choosingPromise = new Promise<void>((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error("Timed out waiting for fallback match start.")), 4000);

        hostSocket.on("message", (message) => {
          const payload = JSON.parse(message.toString()) as {
            state?: { phase: string };
          };

          if (payload.state?.phase === "choosing") {
            clearTimeout(timeout);
            resolve();
          }
        });
      });
      const guestSocket = await app.injectWS(`/api/ws/rooms/${roomId}?token=${guestResponse.json().token}`);
      const finishedPromise = new Promise<{ state: { finalResult: { winnerUserId: string }; phase: string } }>(
        (resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error("Timed out waiting for fallback match result.")), 4000);

          hostSocket.on("message", (message) => {
            const payload = JSON.parse(message.toString()) as {
              state?: { finalResult: { winnerUserId: string } | null; phase: string };
            };

            if (payload.state?.phase === "finished" && payload.state.finalResult) {
              clearTimeout(timeout);
              resolve({ state: payload.state as { finalResult: { winnerUserId: string }; phase: string } });
            }
          });
        }
      );

      await choosingPromise;
      hostSocket.send(JSON.stringify({ choice: "paper", type: "rps:choose" }));
      guestSocket.send(JSON.stringify({ choice: "rock", type: "rps:choose" }));

      const finished = await finishedPromise;
      expect(finished.state.finalResult.winnerUserId).toBe(hostResponse.json().user.id);

      hostSocket.close();
      guestSocket.close();
      await app.close();
    } finally {
      storageConfig.redis.port = originalRedisPort;
      storageConfig.rpsMatches.store = originalRpsMatchStore;
    }
  });
});

import { avatarRepository } from "../avatars/avatarRepository.js";
import {
  nicknameSchema,
  passwordSchema,
  toPublicUser,
  type PublicUser
} from "../users/userModel.js";
import { userRepository } from "../users/userRepository.js";
import { passwordService } from "./passwordService.js";
import { sessionRepository } from "./sessionRepository.js";

export type AuthResult = {
  token: string;
  user: PublicUser;
};

export class AuthError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number
  ) {
    super(message);
  }
}

const defaultAvatarId = "avatar-01";

const assertAvatarExists = (avatarId: string): void => {
  const exists = avatarRepository.listOfficialAvatars().some((avatar) => avatar.id === avatarId);
  if (!exists) {
    throw new AuthError("请选择有效的官方头像。", 400);
  }
};

const extractBearerToken = (authorizationHeader: string | undefined): string | null => {
  if (!authorizationHeader?.startsWith("Bearer ")) {
    return null;
  }

  return authorizationHeader.slice("Bearer ".length);
};

export const authService = {
  async register(input: { nickname: string; password: string; avatarId?: string }): Promise<AuthResult> {
    const nickname = nicknameSchema.parse(input.nickname.trim());
    const password = passwordSchema.parse(input.password);
    const avatarId = input.avatarId ?? defaultAvatarId;

    assertAvatarExists(avatarId);

    if (await userRepository.isNicknameTaken(nickname)) {
      throw new AuthError("这个昵称已经被使用。", 409);
    }

    const passwordHash = await passwordService.hashPassword(password);
    const user = await userRepository.createUser({
      nickname,
      passwordHash,
      avatarId
    });
    const token = await sessionRepository.createSession(user.id);

    return {
      token,
      user: toPublicUser(user)
    };
  },

  async login(input: { nickname: string; password: string }): Promise<AuthResult> {
    const nickname = nicknameSchema.parse(input.nickname.trim());
    const password = passwordSchema.parse(input.password);
    const user = await userRepository.findByNickname(nickname);

    if (!user || !(await passwordService.verifyPassword(password, user.passwordHash))) {
      throw new AuthError("昵称或密码不正确。", 401);
    }

    const token = await sessionRepository.createSession(user.id);

    return {
      token,
      user: toPublicUser(user)
    };
  },

  async getUserFromAuthorization(authorizationHeader: string | undefined): Promise<PublicUser | null> {
    const token = extractBearerToken(authorizationHeader);
    if (!token) {
      return null;
    }

    return this.getUserFromToken(token);
  },

  async getUserFromToken(token: string | undefined): Promise<PublicUser | null> {
    if (!token) {
      return null;
    }

    const userId = await sessionRepository.findUserIdByToken(token);
    if (!userId) {
      return null;
    }

    const user = await userRepository.findById(userId);
    return user ? toPublicUser(user) : null;
  },

  async requireUserFromToken(token: string | undefined): Promise<PublicUser> {
    const user = await this.getUserFromToken(token);
    if (!user) {
      throw new AuthError("请先登录。", 401);
    }

    return user;
  },

  async requireUserFromAuthorization(authorizationHeader: string | undefined): Promise<PublicUser> {
    const user = await this.getUserFromAuthorization(authorizationHeader);
    if (!user) {
      throw new AuthError("请先登录。", 401);
    }

    return user;
  }
};

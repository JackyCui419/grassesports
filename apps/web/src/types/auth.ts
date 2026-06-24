export type PublicUser = {
  id: string;
  nickname: string;
  avatarId: string;
  createdAt: string;
  updatedAt: string;
};

export type AuthResult = {
  token: string;
  user: PublicUser;
};

export type AuthCredentials = {
  nickname: string;
  password: string;
};

export type RegisterInput = AuthCredentials & {
  avatarId: string;
};

export type ProfileUpdateInput = {
  avatarId?: string;
  nickname?: string;
};

import type { OfficialAvatar } from "./avatarModel.js";

const officialAvatars: OfficialAvatar[] = [
  {
    id: "avatar-01",
    name: "官方头像 1",
    url: "/official-avatars/avatar-01.jpg",
    sortOrder: 1
  },
  {
    id: "avatar-02",
    name: "官方头像 2",
    url: "/official-avatars/avatar-02.jpg",
    sortOrder: 2
  },
  {
    id: "avatar-03",
    name: "官方头像 3",
    url: "/official-avatars/avatar-03.jpg",
    sortOrder: 3
  }
];

export const avatarRepository = {
  listOfficialAvatars(): OfficialAvatar[] {
    return [...officialAvatars].sort((left, right) => left.sortOrder - right.sortOrder);
  }
};

export type AvatarRepository = typeof avatarRepository;

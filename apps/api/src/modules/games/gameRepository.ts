import type { Game } from "./gameModel.js";

const games: Game[] = [
  {
    id: "game-rock-paper-scissors",
    gameKey: "rock_paper_scissors",
    name: "石头剪刀布",
    description: "15 秒内出拳，房主选择 BO 规则，先到目标胜场者获胜。",
    minPlayers: 2,
    maxPlayers: 2,
    status: "enabled",
    sortOrder: 1
  },
  {
    id: "game-meiyou-meiyou",
    gameKey: "meiyou_meiyou",
    name: "没有没有",
    description: "后续上线，规则待补充。",
    minPlayers: 2,
    maxPlayers: 2,
    status: "coming_soon",
    sortOrder: 2
  },
  {
    id: "game-fifteen-twenty",
    gameKey: "fifteen_twenty",
    name: "十五二十",
    description: "后续上线，规则待补充。",
    minPlayers: 2,
    maxPlayers: 2,
    status: "coming_soon",
    sortOrder: 3
  },
  {
    id: "game-liars-dice",
    gameKey: "liars_dice",
    name: "吹牛",
    description: "五个骰子玩法，后续上线。",
    minPlayers: 2,
    maxPlayers: 2,
    status: "coming_soon",
    sortOrder: 4
  },
  {
    id: "game-lucky-dice",
    gameKey: "lucky_dice",
    name: "lucky",
    description: "五个骰子玩法，后续上线。",
    minPlayers: 2,
    maxPlayers: 2,
    status: "coming_soon",
    sortOrder: 5
  }
];

export const gameRepository = {
  listGames(): Game[] {
    return [...games].sort((left, right) => left.sortOrder - right.sortOrder);
  },

  findById(gameId: string): Game | null {
    return games.find((game) => game.id === gameId) ?? null;
  }
};

export type GameRepository = typeof gameRepository;

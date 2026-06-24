import { z } from "zod";

export const rpsChoiceSchema = z.enum(["rock", "paper", "scissors"]);

export type RpsChoice = z.infer<typeof rpsChoiceSchema>;
export type RpsRoundOutcome = "host_win" | "guest_win" | "draw" | "void";

export type RpsRoundResult = {
  hostChoice: RpsChoice | null;
  guestChoice: RpsChoice | null;
  outcome: RpsRoundOutcome;
  reason: "normal" | "timeout";
};

const winsAgainst: Record<RpsChoice, RpsChoice> = {
  paper: "rock",
  rock: "scissors",
  scissors: "paper"
};

export const rpsEngine = {
  judgeRound(input: {
    guestChoice: RpsChoice | null;
    hostChoice: RpsChoice | null;
    isTimeout: boolean;
  }): RpsRoundResult {
    const reason = input.isTimeout ? "timeout" : "normal";

    if (!input.hostChoice && !input.guestChoice) {
      return {
        guestChoice: null,
        hostChoice: null,
        outcome: "void",
        reason
      };
    }

    if (!input.hostChoice) {
      return {
        guestChoice: input.guestChoice,
        hostChoice: null,
        outcome: "guest_win",
        reason
      };
    }

    if (!input.guestChoice) {
      return {
        guestChoice: null,
        hostChoice: input.hostChoice,
        outcome: "host_win",
        reason
      };
    }

    if (input.hostChoice === input.guestChoice) {
      return {
        guestChoice: input.guestChoice,
        hostChoice: input.hostChoice,
        outcome: "draw",
        reason
      };
    }

    return {
      guestChoice: input.guestChoice,
      hostChoice: input.hostChoice,
      outcome: winsAgainst[input.hostChoice] === input.guestChoice ? "host_win" : "guest_win",
      reason
    };
  }
};

import { MessMinigameResult, WetMinigameResult } from "src/core/minigames/baseMinigame";
import { incontinenceOnAccident } from "src/core/player/diaper";
import { abclPlayer, incontinenceCheck } from "src/core/player/player";
import { chatMessages, expressionOf, wearDiaper } from "../utils/game";

const { stats } = abclPlayer;
const abcl = () => Player.ABCL;

it.each(["MessMinigame", "WetMinigame", "DistractionRush-Wetting", "DistractionRush-Messes", "DropletCatch", "TimeoutLines"])(
  "%s is registered as a screen",
  name => {
    for (const method of ["Run", "Click", "Load", "Unload", "Resize", "KeyDown", "Exit", "End"]) expect((window as any)[name + method], method).toBeFunction();
  },
);

it("does not load texts of the game for minigames", () => {
  const prefetch = jest.spyOn(window, "TextPrefetch");
  CurrentScreen = "DropletCatch" as any;
  TextLoad();
  expect(prefetch).not.toHaveBeenCalled();
});

describe.each([
  ["Wet", WetMinigameResult, "BladderFullness", "WetnessValue", "You managed to hold it in!"],
  ["Mess", MessMinigameResult, "BowelFullness", "SoilinessValue", "You managed to keep it together!"],
] as const)("%s result", (key, report, fullness, result, message) => {
  beforeEach(() => {
    wearDiaper();
    abcl().Stats.Incontinence.value = 0.5;
    stats[fullness] = 0.8;
  });

  it("success holds everything in and lowers incontinence", () => {
    report(true);
    expect(stats[fullness]).toBeCloseTo(0.8);
    expect(stats.Incontinence).toBeCloseTo(0.5 - incontinenceOnAccident(0.5) / 2);
    expect(abcl().Stats.MinigameStatistics[key]).toEqual({ Total: 1, Success: 1 });
    expect(chatMessages().at(-1)).toBe(`(local) ${message}`);
  });

  it("failure is an accident and raises regression", () => {
    report(false);
    expect(stats[fullness]).toBe(0);
    expect(stats[result]).toBePositive();
    expect(stats.Incontinence).toBeGreaterThan(0.5);
    expect(stats.MentalRegression).toBePositive();
    expect(abcl().Stats.MinigameStatistics[key]).toEqual({ Total: 1, Success: 0 });
  });

  it("uses the game's result when none is given", () => {
    MiniGameVictory = true;
    report();
    MiniGameVictory = false;
    report();
    expect(abcl().Stats.MinigameStatistics[key]).toEqual({ Total: 2, Success: 1 });
  });

  it("starts the cooldown for the next accident", () => {
    expect(incontinenceCheck.isReady()).toBeTrue();
    report(true);
    expect(incontinenceCheck.isReady()).toBeFalse();
  });
});

it("wetting changes the expression when enabled", () => {
  abcl().Settings.ExpressionsByActivities = true;
  WetMinigameResult(true);
  expect(expressionOf("Mouth")).toBe("Happy");
  WetMinigameResult(false);
  expect([expressionOf("Blush"), expressionOf("Eyes")]).toEqual(["Low", "Surprised"]);
});

describe.each(["MessMinigame", "WetMinigame"])("%s (the original one)", name => {
  const game = (method: string) => (window as any)[name + method]();
  const statistics = () => abcl().Stats.MinigameStatistics[name === "WetMinigame" ? "Wet" : "Mess"];
  const START_DELAY = 4000;

  /** Runs the game loop at 20 fps and clicks as often as asked to. */
  const play = (clicksPerSecond: number, seconds = 10) => {
    for (let frame = 0; frame < seconds * 20 && !MiniGameEnded; frame++) {
      jest.advanceTimersByTime(50);
      TimerRunInterval = 50;
      if (frame % (20 / clicksPerSecond) === 0) game("Click");
      game("Run");
    }
  };

  beforeEach(() => {
    wearDiaper();
    jest.spyOn(window, "ChatRoomRun").mockImplementation(() => {});
    jest.spyOn(window, "CommonSetScreen").mockResolvedValue(undefined as any);
    abcl().Settings.ExpressionsByActivities = true;
    MiniGameDifficulty = 5;
    MiniGameEnded = false;
    MiniGameVictory = false;
    game("Load");
  });

  it("does not begin before the player had time to read", () => {
    jest.advanceTimersByTime(START_DELAY - 1);
    game("Run");
    expect(MiniGameEnded).toBeFalse();
    expect(expressionOf("Eyes")).toBe("Daydream");
  });

  it("is won by clicking", () => {
    play(20);
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, true]);
    expect(statistics()).toEqual({ Total: 1, Success: 1 });
  });

  it("is lost by doing nothing", () => {
    MiniGameDifficulty = 30;
    game("Load");
    play(0.001, 20);
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, false]);
    expect(statistics()).toEqual({ Total: 1, Success: 0 });
  });
});

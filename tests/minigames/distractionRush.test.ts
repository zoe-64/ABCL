import { DistractionRushGame } from "src/core/minigames/distractionRush";
import { incontinenceCheck } from "src/core/player/player";
import { clickButton } from "../utils/game";

const root = () => document.querySelector<HTMLElement>("#abcl-minigame")!;
const options = (good: boolean) => [
  ...root().querySelectorAll<HTMLButtonElement>(`#abcl-minigame-container button${good ? "[data-is-good]" : ":not([data-is-good])"}`),
];
const answer = (good: boolean, times: number) => {
  for (let i = 0; i < times; i++) options(good)[0]!.click();
};

describe.each(["Wetting", "Messes"] as const)("%s", type => {
  let game: DistractionRushGame;
  const report = jest.fn();

  beforeEach(() => {
    jest.spyOn(window, "CommonSetScreen").mockResolvedValue(undefined as any);
    report.mockReset();
    (window as any).TestMinigameResult = report;
    MiniGameReturnFunction = "TestMinigameResult";
    MiniGameDifficulty = 3;
    MiniGameEnded = false;
    MiniGameVictory = false;
    game = new DistractionRushGame(type);
    game.Load();
  });
  afterEach(() => game.Unload());

  it("offers one good option among more bad ones the harder it is", () => {
    expect([options(true).length, options(false).length]).toEqual([1, 6]);
    game.Unload();
    MiniGameDifficulty = 7;
    game.Load();
    expect([options(true).length, options(false).length]).toEqual([1, 14]);
  });

  it("counts wins and mistakes", () => {
    answer(true, 2);
    answer(false, 1);
    expect(root().querySelector("#abcl-minigame-status")!.textContent).toMatch(/Wins: 2 \/ 5\s+Mistakes: 1 \/ 2/);
  });

  it("is won with five good answers", () => {
    answer(true, 5);
    expect(root().textContent).toContain("SUCCESS!");
    expect(MiniGameEnded).toBeFalse();
    clickButton("OK", root());
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, true]);
    expect(report).toHaveBeenCalledOnce();
  });

  it("is lost with two mistakes", () => {
    answer(false, 2);
    expect(root().textContent).toContain("FAILURE!");
    clickButton("OK", root());
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, false]);
  });

  it("is lost when the time is up", () => {
    const timer = () => root().querySelector("#abcl-minigame-timer")!.textContent;
    jest.advanceTimersByTime(31_000);
    expect(timer()).toBe("09");
    jest.advanceTimersByTime(9_000);
    expect(timer()).toBe("00");
    expect(root().textContent).toContain("FAILURE!");
  });

  it("closes the result by itself, once", () => {
    answer(true, 5);
    jest.advanceTimersByTime(15_000);
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, true]);
    expect(report).toHaveBeenCalledOnce();
  });

  it("can be forfeited", () => {
    clickButton("Forfeit", root());
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, false]);
  });

  it("removes itself and pauses accidents meanwhile", () => {
    expect(incontinenceCheck.check()).toBeFalse();
    game.Unload();
    game.Exit();
    expect(root()).toBeNull();
  });
});

it("cannot be lost to the timer after winning", () => {
  jest.spyOn(window, "CommonSetScreen").mockResolvedValue(undefined as any);
  MiniGameDifficulty = 3;
  MiniGameEnded = false;
  const game = new DistractionRushGame("Wetting");
  game.Load();
  answer(true, 5);
  jest.advanceTimersByTime(14_000);
  expect(root().textContent).toContain("SUCCESS!");
  game.Unload();
});

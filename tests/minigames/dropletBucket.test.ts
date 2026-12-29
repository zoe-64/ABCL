import { AudioManager } from "src/core/minigames/dropletBucket/audio";
import { BucketEntity } from "src/core/minigames/dropletBucket/entities/bucketEntity";
import {
  BadDropletEntity,
  BombDropletEntity,
  DropletEntity,
  GoldenDropletEntity,
  InstantDeathDropletEntity,
  NormalDropletEntity,
  SlowDropletEntity,
  ZigZagDropletEntity,
} from "src/core/minigames/dropletBucket/entities/dropletEntity";
import { DropletCatchGame, GAME_CONFIG } from "src/core/minigames/dropletBucket/game";
import { mockRandom, setPronouns, toasts } from "../utils/game";

const { WARMUP_TIME, DEFAULT_LIVES, DEFAULT_TIME } = GAME_CONFIG;
const root = () => document.querySelector<HTMLElement>("#abcl-minigame")!;
const press = (label: string) => root().querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click();
const played = () => ((Audio as any).played as { src: string }[]).map(({ src }) => src.split("/").pop());

let game: DropletCatchGame;
let setScreen: jest.SpyInstance;

const bucket = () => [...game.objects].find(entity => entity instanceof BucketEntity) as BucketEntity;
const droplets = () => [...game.objects].filter(entity => entity instanceof DropletEntity) as DropletEntity[];
const setLives = (lives: number) => Object.assign(game, { lives });
const warmUp = () => jest.advanceTimersByTime(WARMUP_TIME * 1000);

type DropletClass = new (game: DropletCatchGame, x: number, y: number, radius: number, speed: number) => DropletEntity;
const add = (Droplet: DropletClass, x = 50, y = 100, speed = 10) => {
  const droplet = new Droplet(game, x, y, 10, speed);
  game.objects.add(droplet);
  return droplet;
};
const catchIt = (Droplet: DropletClass) => {
  const droplet = add(Droplet, bucket().x, bucket().y);
  bucket().update();
  expect(droplet.isDestroyed).toBeTrue();
  expect(game.objects).not.toContain(droplet);
};
const missIt = (Droplet: DropletClass) => {
  const droplet = add(Droplet, 50, game.height - 1, 100);
  droplet.update();
  expect(droplet.isDestroyed).toBeTrue();
};

beforeEach(() => {
  setScreen = jest.spyOn(window, "CommonSetScreen").mockResolvedValue(undefined as any);
  MiniGameReturnFunction = "TestMinigameResult";
  (window as any).TestMinigameResult = () => {};
  MiniGameDifficulty = 1;
  MiniGameEnded = false;
  MiniGameVictory = false;
  (Audio as any).played.length = 0;
  game = new DropletCatchGame();
  game.Load();
});
afterEach(() => game.Unload());

describe("the game", () => {
  it("warms up before anything happens", () => {
    jest.advanceTimersByTime(WARMUP_TIME * 1000 - 1);
    expect(game.isWarmingUp).toBeTrue();
    game.damage();
    expect(game.lives).toBe(DEFAULT_LIVES);
    expect(droplets()).toBeEmpty();
    jest.advanceTimersByTime(1);
    expect(game.isWarmingUp).toBeFalse();
  });

  it("is won by surviving", () => {
    warmUp();
    jest.spyOn(game.spawnerManager, "spawnDroplet").mockImplementation(() => {});
    jest.advanceTimersByTime(DEFAULT_TIME * 1000);
    expect(root().textContent).toContain("Victory!");
    expect(played()).toContain("win.mp3");
    game.End(true);
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, true]);
    expect(setScreen).toHaveBeenCalledWith("Online", "ChatRoom");
    expect(root()).toBeNull();
  });

  it("is lost without lives", () => {
    warmUp();
    game.damage(DEFAULT_LIVES);
    expect(root().textContent).toContain("Game Over");
    expect(played()).toContain("lose.mp3");
    root().querySelector<HTMLButtonElement>(".abcl-minigame-result-modal button")!.click();
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, false]);
  });

  it("closes the result by itself", () => {
    press("Forfeit Game");
    jest.advanceTimersByTime(15_000);
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, false]);
  });

  it("spawns more droplets and gets wider with the difficulty", () => {
    const spawned = (difficulty: number) => {
      game.Unload();
      MiniGameDifficulty = difficulty;
      game.Load();
      const spawn = jest.spyOn(game.spawnerManager, "spawnDroplet").mockImplementation(() => {});
      warmUp();
      jest.advanceTimersByTime(10_000);
      const { length } = spawn.mock.calls;
      spawn.mockRestore();
      return [length, game.width];
    };
    expect(spawned(1)).toEqual([12, 400]);
    expect(spawned(3)).toEqual([17, 600]);
    expect(spawned(10)[1]).toBe(800);
  });

  it("can be paused", () => {
    warmUp();
    press("Pause Game");
    const { timeLeft } = game;
    jest.advanceTimersByTime(5000);
    expect(game.timeLeft).toBe(timeLeft);
    press("Pause Game");
    jest.advanceTimersByTime(1000);
    expect(game.timeLeft).toBe(timeLeft - 1);
  });

  it("shows lives and time", () => {
    warmUp();
    game.damage(2);
    jest.advanceTimersByTime(1000);
    expect(root().querySelectorAll(".heart-icon.lost")).toHaveLength(2);
    expect(root().querySelector("#timer-display")!.textContent).toBe(String(game.timeLeft));
  });

  it("does not heal beyond the maximum", () => {
    warmUp();
    game.damage(2);
    game.heal();
    expect(game.lives).toBe(DEFAULT_LIVES - 1);
    game.heal(5);
    expect(game.lives).toBe(DEFAULT_LIVES);
  });

  it.each([
    ["SheHer", "Good girl~"],
    ["HeHim", "Good boy~"],
    ["TheyThem", "Good job!"],
  ] as const)("praises a %s player with %j", (pronouns, praise) => {
    setPronouns(Player, pronouns);
    game.endGame(true);
    expect(root().textContent).toContain(praise);
  });

  it("gives up without a canvas", () => {
    game.Unload();
    jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
    game.Load();
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, false]);
  });

  it("draws the warm-up and the pause", () => {
    const canvas = root().querySelector("canvas")!;
    const fillText = jest.spyOn(canvas.getContext("2d")!, "fillText");
    jest.advanceTimersByTime(50);
    game.togglePause();
    jest.advanceTimersByTime(50);
    const texts = fillText.mock.calls.map(([text]) => text);
    expect(texts).toIncludeAllMembers(["Get Ready!", "PAUSED"]);
  });
});

it("runs as a screen of the game", async () => {
  game.Unload();
  setScreen.mockRestore();
  const report = jest.spyOn(window as any, "WetMinigameResult").mockImplementation(() => {});
  await MiniGameStart("DropletCatch" as any, 1, "WetMinigameResult" as any);
  expect(CurrentScreen).toBe("DropletCatch");
  expect(root()).not.toBeNull();
  CurrentScreenFunctions.Run(0);
  press("Forfeit Game");
  root().querySelector<HTMLButtonElement>(".abcl-minigame-result-modal button")!.click();
  await jest.advanceTimersByTimeAsync(100);
  expect(CurrentScreen).toBe("ChatRoom");
  expect(root()).toBeNull();
  expect(report).toHaveBeenCalledOnce();
});

describe("droplets", () => {
  beforeEach(warmUp);

  it.each([
    [NormalDropletEntity, 0, -1],
    [SlowDropletEntity, 0, -1],
    [ZigZagDropletEntity, 0, -1],
    [GoldenDropletEntity, 1, 0],
    [BadDropletEntity, -1, 0],
    [BombDropletEntity, -2, 0],
  ] as [DropletClass, number, number][])("%p changes the lives by %d when caught and %d when missed", (Droplet, caught, missed) => {
    setLives(3);
    catchIt(Droplet);
    expect(game.lives).toBe(3 + caught);
    setLives(3);
    missIt(Droplet);
    expect(game.lives).toBe(3 + missed);
  });

  it("instant death ends the game when caught, but not when missed", () => {
    missIt(InstantDeathDropletEntity);
    expect(game.isRunning).toBeTrue();
    catchIt(InstantDeathDropletEntity);
    expect(game.isRunning).toBeFalse();
    expect(root().textContent).toContain("Game Over");
  });

  it("a bomb removes all others", () => {
    const others = [add(NormalDropletEntity), add(BadDropletEntity)];
    catchIt(BombDropletEntity);
    expect(others.every(droplet => droplet.isDestroyed)).toBeTrue();
    expect(droplets()).toBeEmpty();
    expect(game.lives).toBe(DEFAULT_LIVES - 2);
  });

  it("a slow droplet slows everything down for five seconds", () => {
    const fall = () => {
      const droplet = add(NormalDropletEntity);
      const { y } = droplet;
      droplet.update();
      droplet.destroy();
      return droplet.y - y;
    };
    expect(fall()).toBe(10);
    catchIt(SlowDropletEntity);
    expect(fall()).toBe(7.5);
    jest.advanceTimersByTime(4000);
    game.applySlowMotion(5000);
    jest.advanceTimersByTime(4999);
    expect(fall()).toBe(7.5);
    jest.advanceTimersByTime(1);
    expect(fall()).toBe(10);
  });

  it("zigzag droplets sway but stay inside", () => {
    const droplet = add(ZigZagDropletEntity, 15, 20, 1);
    const seen = Array.from({ length: 200 }, () => (droplet.update(), droplet.x));
    expect(Math.min(...seen)).toBe(droplet.width / 2);
    expect(Math.max(...seen)).toBeGreaterThan(50);
  });
});

describe("spawning", () => {
  const spawn = (roll: number) => {
    const before = new Set(droplets());
    mockRandom(roll);
    game.spawnerManager.spawnDroplet();
    return droplets().find(droplet => !before.has(droplet))!;
  };

  it("always includes normal and dangerous droplets", () => {
    const dangerous = [BadDropletEntity, BombDropletEntity, InstantDeathDropletEntity];
    for (const roll of [0, 0.1, 0.2, 0.35, 0.5, 0.65, 0.8, 0.95]) {
      mockRandom(roll);
      game.spawnerManager.selectRandomPool();
      const kinds = Array.from({ length: 50 }, (_, i) => spawn(i / 50).constructor);
      expect(kinds, `roll ${roll}`).toContain(NormalDropletEntity);
      expect(
        kinds.some(kind => dangerous.includes(kind as any)),
        `roll ${roll}`,
      ).toBeTrue();
    }
  });

  it("stays within the width", () => {
    for (const roll of [0, 0.999]) expect(spawn(roll).x).toBeWithin(10, game.width - 10 + 1);
  });
});

describe("the bucket", () => {
  it("only catches what touches it", () => {
    const { x, y, width } = bucket();
    expect(bucket().catches(add(NormalDropletEntity, x, y))).toBeTrue();
    expect(bucket().catches(add(NormalDropletEntity, x + width / 2 + 9, y))).toBeTrue();
    expect(bucket().catches(add(NormalDropletEntity, x + width / 2 + 11, y))).toBeFalse();
    expect(bucket().catches(add(NormalDropletEntity, x, y - 100))).toBeFalse();
  });

  it("follows the mouse smoothly within the game", () => {
    const start = bucket().x;
    game.moveBucketTo(10_000);
    expect(bucket().targetX).toBe(game.width - bucket().width / 2);
    bucket().update();
    expect(bucket().x).toBeWithin(start + 1, bucket().targetX);
    for (let i = 0; i < 500; i++) bucket().update();
    expect(bucket().x).toBe(bucket().targetX);
    game.moveBucketTo(-10);
    expect(bucket().targetX).toBe(bucket().width / 2);
  });
});

describe("input", () => {
  const canvas = () => root().querySelector("canvas")!;
  const key = (name: string) => document.dispatchEvent(new KeyboardEvent("keydown", { key: name }));
  const touch = (clientX: number) => {
    const event = new Event("touchmove", { cancelable: true });
    Object.assign(event, { touches: [{ clientX }] });
    canvas().dispatchEvent(event);
  };
  const setHidden = (hidden: boolean) => {
    Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  };

  beforeEach(() => {
    jest.spyOn(canvas(), "getBoundingClientRect").mockReturnValue({ left: 100, width: game.width / 2 } as DOMRect);
  });
  afterEach(() => Reflect.deleteProperty(document, "hidden"));

  it("moves the bucket, scaled to the size on screen", () => {
    canvas().dispatchEvent(new MouseEvent("mousemove", { clientX: 200 }));
    expect(bucket().targetX).toBe(200);
    touch(150);
    expect(bucket().targetX).toBe(100);
  });

  it("Escape pauses", () => {
    key("Escape");
    expect(game.isPaused).toBeTrue();
  });

  it.each(["p", "P"])("%s pauses and resumes", name => {
    key(name);
    expect(game.isPaused).toBeTrue();
    key(name);
    expect(game.isPaused).toBeFalse();
    key("x");
    expect(game.isPaused).toBeFalse();
  });

  it("resumes with a click or touch and ignores the mouse until then", () => {
    game.togglePause();
    const { targetX } = bucket();
    canvas().dispatchEvent(new MouseEvent("mousemove", { clientX: 200 }));
    expect(bucket().targetX).toBe(targetX);
    canvas().click();
    expect(game.isPaused).toBeFalse();
    game.togglePause();
    touch(150);
    expect(game.isPaused).toBeFalse();
    canvas().click();
    expect(game.isPaused).toBeFalse();
  });

  it("pauses when the tab is hidden", () => {
    setHidden(true);
    expect(game.isPaused).toBeTrue();
    setHidden(false);
    expect(game.isPaused).toBeTrue();
  });

  it("stops listening for keys afterwards", () => {
    game.inputManager.cleanup();
    key("p");
    expect(game.isPaused).toBeFalse();
  });

  it("stops listening for the tab being hidden afterwards", () => {
    game.inputManager.cleanup();
    setHidden(true);
    expect(game.isPaused).toBeFalse();
  });
});

describe("images", () => {
  const image = () => (bucket() as any).image as HTMLImageElement;
  const failToLoad = () => (image().onerror as () => void)();

  it("are only drawn once loaded", () => {
    const context = { drawImage: jest.fn() } as any;
    bucket().draw(context);
    expect(context.drawImage).not.toHaveBeenCalled();
    image().onload!(new Event("load"));
    bucket().draw(context);
    expect(context.drawImage).toHaveBeenCalledOnce();
  });

  it("are retried three times before the player wins by default", () => {
    for (let i = 0; i < 3; i++) {
      failToLoad();
      jest.advanceTimersByTime(1000);
    }
    expect(MiniGameEnded).toBeFalse();
    failToLoad();
    expect([MiniGameEnded, MiniGameVictory]).toEqual([true, true]);
    expect(toasts()).toHaveLength(1);
  });
});

describe("audio", () => {
  it("can be muted in the game, which is remembered", () => {
    press("Pause Audio");
    expect(Player.ABCL.Settings.MiniGameAudioMuted).toBeTrue();
    expect(root().textContent).toContain("🔇");
    AudioManager.playSFX("catch");
    expect(played()).toBeEmpty();
    press("Pause Audio");
    expect(played()).toEqual(["ui-click.mp3"]);
  });

  it("respects the game's audio settings", () => {
    const last = () => (Audio as any).played.at(-1);
    Player.AudioSettings.Volume = 0.5;
    mockRandom(0.5);
    AudioManager.playSFX("catch");
    expect(last()).toMatchObject({ volume: 0.4, playbackRate: 1 });
    AudioManager.playSFX("catch", { volume: 1, pitch: 2, pitchVariance: 0 });
    expect(last()).toMatchObject({ volume: 0.5, playbackRate: 2 });
    Player.AudioSettings.PlayItem = false;
    AudioManager.playSFX("catch");
    expect(played()).toHaveLength(2);
  });

  it("can be configured", () => {
    AudioManager.setSoundConfig("heal", { volume: 0.1, pitchVariance: 0 });
    AudioManager.playSFX("heal");
    expect((Audio as any).played.at(-1)).toMatchObject({ volume: 0.1, playbackRate: 1 });
    AudioManager.setSoundConfig("heal", { volume: 0.8, pitchVariance: 0.1 });
  });

  it("ignores unknown sounds", () => {
    AudioManager.playSFX("unknown" as any);
    expect(played()).toBeEmpty();
  });
});

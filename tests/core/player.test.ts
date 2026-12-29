import { PUDDLE_MAX_SIZE } from "src/constants";
import { dataActions } from "src/core/actionBuilder";
import { getPlayerDiaperSize } from "src/core/player/diaper";
import { abclPlayer, incontinenceCheck, shouldABCLActivate } from "src/core/player/player";
import { RuleId } from "src/types/definitions";
import {
  chatMessages,
  clickButton,
  expressionOf,
  littlishClub,
  mockRandom,
  publicMessages,
  restrain,
  sentPackets,
  wear,
  wearDiaper,
  wearPacifier,
} from "../utils/game";

const { stats } = abclPlayer;
const abcl = () => Player.ABCL;
const removeUnderwear = () => {
  for (const group of ["ItemPelvis", "Panties", "SuitLower"] as const) InventoryRemove(Player, group, false);
};
const usageSounds = () =>
  sentPackets()
    .filter(packet => packet.type === "diaper-usage-sound")
    .map(packet => packet.data.type);

describe("stat limits", () => {
  it.each(["MentalRegression", "Incontinence"] as const)("%s stays within 0 and 1", stat => {
    stats[stat] = 5;
    expect(stats[stat]).toBe(1);
    stats[stat] = -5;
    expect(stats[stat]).toBe(0);
  });

  it.each([
    ["BladderValue", "BladderSize"],
    ["BowelValue", "BowelSize"],
  ] as const)("%s stays within 0 and twice its size", (value, size) => {
    stats[value] = 1e6;
    expect(stats[value]).toBe(stats[size] * 2);
    stats[value] = -1;
    expect(stats[value]).toBe(0);
  });

  it.each(["WaterIntake", "FoodIntake", "BladderSize", "BowelSize", "SoilinessValue", "WetnessValue", "PuddleSize"] as const)("%s is never negative", stat => {
    stats[stat] = -10;
    expect(stats[stat]).toBe(0);
  });

  it.each([
    ["BladderFullness", "BladderValue", "BladderSize"],
    ["BowelFullness", "BowelValue", "BowelSize"],
  ] as const)("%s is relative to the size", (fullness, value, size) => {
    stats[fullness] = 0.5;
    expect(stats[value]).toBe(stats[size] / 2);
    expect(stats[fullness]).toBe(0.5);
    stats[fullness] = -1;
    expect(stats[fullness]).toBe(0);
  });

  it.each([
    ["WetnessPercentage", "WetnessValue"],
    ["SoilinessPercentage", "SoilinessValue"],
  ] as const)("%s is relative to the diaper", (percentage, value) => {
    wearDiaper();
    stats[percentage] = 0.5;
    expect(stats[value]).toBe(getPlayerDiaperSize() / 2);
    expect(stats[percentage]).toBe(0.5);
    stats[percentage] = -1;
    expect(stats[percentage]).toBe(0);
  });

  it("wetness beyond the capacity ends up in the puddle", () => {
    wearDiaper();
    const size = getPlayerDiaperSize();
    stats.WetnessValue = size + 30;
    expect(stats.WetnessValue).toBe(size);
    expect(stats.PuddleSize).toBe(30);
  });

  it("caps the puddle and keeps it empty when leaks are disabled", () => {
    stats.PuddleSize = 1e6;
    expect(stats.PuddleSize).toBe(PUDDLE_MAX_SIZE);
    abcl().Settings.DisableWettingLeaks = true;
    stats.PuddleSize = 10;
    expect(stats.PuddleSize).toBe(PUDDLE_MAX_SIZE);
    stats.PuddleSize = 0;
    expect(stats.PuddleSize).toBe(0);
  });

  it.each([
    ["MentalRegression", "MentalRegressionOnlyIncrease"],
    ["Incontinence", "IncontinenceOnlyIncrease"],
  ] as const)("%s cannot drop with %s", (stat, setting) => {
    stats[stat] = 0.5;
    abcl().Settings[setting] = true;
    stats[stat] = 0.4;
    expect(stats[stat]).toBe(0.5);
    stats[stat] = 0.6;
    expect(stats[stat]).toBe(0.6);
  });

  it("mental regression can only be cleared while it is disabled", () => {
    stats.MentalRegression = 0.5;
    abcl().Settings.MentalRegressionModifier = "Disabled";
    stats.MentalRegression = 0.6;
    expect(stats.MentalRegression).toBe(0.5);
    stats.MentalRegression = 0;
    expect(stats.MentalRegression).toBe(0);
  });
});

describe("wetting", () => {
  it("fills the diaper first", () => {
    wearDiaper();
    stats.BladderValue = 200;
    abclPlayer.wetDiaper();
    expect([stats.BladderValue, stats.WetnessValue, stats.PuddleSize]).toEqual([0, 200, 0]);
    expect(publicMessages()).toHaveLength(1);
    expect(usageSounds()).toEqual(["diaper_wetting"]);
  });

  it("leaks what the diaper cannot hold", () => {
    wearDiaper();
    const size = getPlayerDiaperSize();
    abcl().Stats.Wetness.value = size - 50;
    stats.BladderValue = 200;
    abclPlayer.wetDiaper();
    expect([stats.BladderValue, stats.WetnessValue, stats.PuddleSize]).toEqual([0, size, 150]);
    expect(publicMessages().join("\n")).toContain("diaper leaks");
  });

  it("makes a puddle without a diaper and announces only a new one", () => {
    stats.BladderValue = 100;
    abclPlayer.wetClothing();
    expect([stats.BladderValue, stats.PuddleSize]).toEqual([0, 100]);
    expect(publicMessages()).toHaveLength(2);
    expect(usageSounds()).toEqual(["misc_wetting"]);
    stats.BladderValue = 100;
    abclPlayer.wetClothing();
    expect(publicMessages()).toHaveLength(3);
  });

  it("leaves no trace when leaks are disabled", () => {
    abcl().Settings.DisableWettingLeaks = true;
    stats.BladderValue = 100;
    abclPlayer.wetClothing();
    expect([stats.BladderValue, stats.PuddleSize]).toEqual([0, 0]);
    expect(publicMessages()).toBeEmpty();
  });

  it("can be silent", () => {
    stats.BladderValue = 100;
    abclPlayer.wetClothing(undefined, true);
    expect(publicMessages()).toBeEmpty();
  });

  it.each([
    [true, "toilet", "leaks"],
    [true, "potty", "leaks"],
    [false, "toilet", "forgets to lift up the lid"],
    [false, "potty", "forgets to take off"],
  ] as const)("mentions the situation (diaper: %s, sitting on the %s)", (diapered, seat, text) => {
    removeUnderwear();
    if (diapered) wearDiaper();
    stats.BladderValue = 100;
    abclPlayer.wetClothing(seat);
    expect(publicMessages()[0]).toContain(text);
    expect(publicMessages()[0]).toContain(`sitting on the ${seat}`);
  });

  it("stains pants and panties unless that is disabled", () => {
    removeUnderwear();
    const panties = wear("Panties1", "Panties");
    const pants = wear("Jeans1", "ClothLower");
    panties.Color = ["#ffffff"];
    pants.Color = ["#ffffff"];
    abcl().Settings.DisableClothingStains = true;
    abclPlayer.wetClothing();
    expect([panties.Color, pants.Color]).toEqual([["#ffffff"], ["#ffffff"]]);
    abcl().Settings.DisableClothingStains = false;
    abclPlayer.wetClothing();
    expect(panties.Color).not.toEqual(["#ffffff"]);
    expect(pants.Color).not.toEqual(["#ffffff"]);
  });
});

describe("soiling", () => {
  beforeEach(() => {
    abcl().Settings.DisableSoilingLeaks = false;
  });

  it("weighs four times as much as wetting", () => {
    wearDiaper();
    stats.BowelValue = 100;
    abclPlayer.soilDiaper();
    expect([stats.BowelValue, stats.SoilinessValue]).toEqual([0, 400]);
    expect(usageSounds()).toEqual(["diaper_soiling"]);
  });

  it("leaks when the diaper is full", () => {
    wearDiaper();
    abcl().Stats.Soiliness.value = getPlayerDiaperSize() - 10;
    stats.BowelValue = 100;
    abclPlayer.soilDiaper();
    expect(stats.BowelValue).toBe(0);
    expect(publicMessages().join("\n")).toContain("diaper leaks");
  });

  it("empties the bowels without a message when leaks are disabled", () => {
    abcl().Settings.DisableSoilingLeaks = true;
    stats.BowelValue = 100;
    abclPlayer.soilClothing();
    expect(stats.BowelValue).toBe(0);
    expect(publicMessages()).toBeEmpty();
  });

  it.each([
    [true, "toilet", "leaks"],
    [true, "potty", "leaks"],
    [false, "toilet", "forgets to lift up the lid"],
    [false, "potty", "forgets to take off"],
  ] as const)("mentions the situation (diaper: %s, sitting on the %s)", (diapered, seat, text) => {
    removeUnderwear();
    if (diapered) wearDiaper();
    abclPlayer.soilClothing(seat);
    expect(publicMessages()[0]).toContain(text);
    expect(publicMessages()[0]).toContain(`sitting on the ${seat}`);
  });

  it("stains clothes", () => {
    removeUnderwear();
    const panties = wear("Panties1", "Panties");
    const pants = wear("Jeans1", "ClothLower");
    panties.Color = pants.Color = ["#ffffff"];
    abclPlayer.soilClothing();
    expect(panties.Color).not.toEqual(["#ffffff"]);
    expect(pants.Color).not.toEqual(["#ffffff"]);
  });
});

describe.each([
  ["wet", "BladderFullness"],
  ["soil", "BowelFullness"],
] as const)("%s()", (method, fullness) => {
  beforeEach(() => {
    wearDiaper();
    abcl().Stats.Incontinence.value = 0.5;
  });

  it("refuses to go on purpose when it is too early", () => {
    stats[fullness] = 0.1;
    abclPlayer[method](true);
    expect(stats[fullness]).toBeCloseTo(0.1);
    expect(stats.Incontinence).toBe(0.5);
    expect(chatMessages().at(-1)).toStartWith("(local) You try to");
  });

  it("lowers incontinence when going on purpose with a full bladder or bowel", () => {
    stats[fullness] = 0.9;
    abclPlayer[method](true);
    expect(stats[fullness]).toBe(0);
    expect(stats.Incontinence).toBeLessThan(0.5);
  });

  it("raises incontinence on an accident", () => {
    stats[fullness] = 0.9;
    abclPlayer[method]();
    expect(stats[fullness]).toBe(0);
    expect(stats.Incontinence).toBeGreaterThan(0.5);
  });

  it("raises incontinence when going on purpose too soon", () => {
    stats[fullness] = 0.3;
    abclPlayer[method](true);
    expect(stats.Incontinence).toBeGreaterThan(0.5);
  });
});

describe("changeDiaper", () => {
  it("cleans the diaper and plays the sound", () => {
    wearDiaper();
    stats.WetnessValue = 100;
    stats.SoilinessValue = 100;
    abclPlayer.changeDiaper(Player);
    expect([stats.WetnessValue, stats.SoilinessValue]).toEqual([0, 0]);
    expect(publicMessages()).toHaveLength(1);
  });

  it("can be silent", () => {
    wearDiaper();
    abclPlayer.changeDiaper(Player, true);
    expect(publicMessages()).toBeEmpty();
  });
});

describe("attemptAccident", () => {
  const statistics = () => abcl().Stats.MinigameStatistics;
  const urgeShown = () => document.querySelector("#abcl-chat-button-resist") !== null;

  beforeEach(() => void wearDiaper());

  it("does nothing when neither the roll nor the limit is met", () => {
    stats.BladderFullness = 0.5;
    mockRandom(0.9);
    abclPlayer.attemptAccident("wet");
    expect(urgeShown()).toBeFalse();
  });

  it("happens above the limit regardless of the roll", () => {
    stats.BladderFullness = 0.95;
    mockRandom(0.999);
    abclPlayer.attemptAccident("wet");
    expect(urgeShown()).toBeTrue();
  });

  it("respects the cooldown unless forced", () => {
    stats.BladderFullness = 0.95;
    incontinenceCheck.check();
    abclPlayer.attemptAccident("wet");
    expect(urgeShown()).toBeFalse();
    abclPlayer.attemptAccident("wet", true);
    expect(urgeShown()).toBeTrue();
  });

  it.each([
    ["wet", "BladderFullness", "Wet"],
    ["mess", "BowelFullness", "Mess"],
  ] as const)("%s: overflowing is always an accident and raises incontinence", (type, fullness, key) => {
    stats[fullness] = 1;
    abclPlayer.attemptAccident(type);
    expect(statistics()[key]).toEqual({ Total: 1, Success: 0 });
    expect(stats[fullness]).toBe(0);
    expect(stats.Incontinence).toBeGreaterThanOrEqual(0.25);
  });

  describe("items that decide the outcome", () => {
    const attempt = (type: "wet" | "mess") => {
      stats.BladderFullness = stats.BowelFullness = 0.5;
      abclPlayer.attemptAccident(type, true);
      if (urgeShown()) return "minigame";
      return statistics().Wet.Total + statistics().Mess.Total > 0 ? "accident" : "nothing";
    };

    it("starts a minigame without any", () => {
      expect(attempt("wet")).toBe("minigame");
    });

    it("a closed catheter blocks, an open one leaks", () => {
      const catheter = wear("Catheter", "ItemVulvaPiercings");
      catheter.Property = { TypeRecord: { o: 1 } };
      expect(attempt("wet")).toBe("nothing");
      catheter.Property = { TypeRecord: { o: 0 } };
      expect(attempt("wet")).toBe("accident");
    });

    it("a catheterized craft leaks", () => {
      wearDiaper().Craft = { Name: "", Effects: { Catheterized: 1 } } as any;
      expect(attempt("wet")).toBe("accident");
    });

    it("a plug blocks, a hollow one does not", () => {
      wear("BlackButtPlug", "ItemButt");
      expect(attempt("mess")).toBe("nothing");
      wear("BlackButtPlug", "ItemButt").Craft = { Name: "My Hollow Plug" } as any;
      expect(attempt("mess")).toBe("accident");
    });

    it.each(["wet", "mess"] as const)("Littlish Club can forbid resisting (%s)", type => {
      littlishClub({ isRuleActive: (_, rule) => (rule as unknown) === RuleId.PREVENT_RESISTING_URGES });
      expect(attempt(type)).toBe("accident");
    });
  });

  describe("on autopilot", () => {
    beforeEach(() => {
      abcl().Settings.AccidentAutopilot = true;
      stats.BladderFullness = stats.BowelFullness = 0.5;
    });

    it.each([
      ["wet", "Wet"],
      ["mess", "Mess"],
    ] as const)("rolls the result of the %s attempt", (type, key) => {
      mockRandom(0.1);
      abclPlayer.attemptAccident(type, true);
      expect(statistics()[key]).toEqual({ Total: 1, Success: 1 });
      mockRandom(0.9);
      abclPlayer.attemptAccident(type, true);
      expect(statistics()[key]).toEqual({ Total: 2, Success: 1 });
      expect(urgeShown()).toBeFalse();
    });
  });

  describe("the urge prompt", () => {
    const start = (type: "wet" | "mess" = "wet") => {
      stats.BladderFullness = stats.BowelFullness = 0.5;
      abclPlayer.attemptAccident(type, true);
    };

    it.each([
      [true, "wet", "DropletCatch", "WetMinigameResult"],
      [true, "mess", "DropletCatch", "MessMinigameResult"],
      [false, "wet", "DistractionRush-Wetting", "WetMinigameResult"],
      [false, "mess", "DistractionRush-Messes", "MessMinigameResult"],
    ] as const)("resisting starts the minigame (new: %s, %s)", (useNew, type, screen, callback) => {
      const startGame = jest.spyOn(window, "MiniGameStart").mockResolvedValue(undefined);
      abcl().Settings.UseNewMiniGame = useNew;
      start(type);
      clickButton("Try to resist");
      expect(startGame).toHaveBeenCalledExactlyOnceWith(screen, expect.any(Number), callback);
      jest.advanceTimersByTime(30_000);
      expect(statistics().Wet.Total + statistics().Mess.Total).toBe(0);
    });

    it.each([
      ["wet", "Wet"],
      ["mess", "Mess"],
    ] as const)("letting go is an accident (%s)", (type, key) => {
      start(type);
      clickButton("Let go");
      expect(statistics()[key]).toEqual({ Total: 1, Success: 0 });
    });

    it.each([
      ["wet", "Wet"],
      ["mess", "Mess"],
    ] as const)("ignoring it for 30 seconds is an accident (%s)", (type, key) => {
      start(type);
      jest.advanceTimersByTime(29_999);
      expect(statistics()[key].Total).toBe(0);
      jest.advanceTimersByTime(1);
      expect(statistics()[key].Total).toBe(1);
    });

    it("the buttons of a second prompt work too", () => {
      start();
      clickButton("Let go");
      expect(statistics().Wet.Total).toBe(1);
      start();
      const buttons = [...document.querySelectorAll<HTMLButtonElement>("button")].filter(button => button.textContent === "Let go");
      buttons.at(-1)!.click();
      expect(statistics().Wet.Total).toBe(2);
    });
  });
});

describe("tick", () => {
  it("fills bladder and bowels according to the metabolism", () => {
    abclPlayer.tick();
    expect([stats.BladderValue, stats.BowelValue]).toEqual([stats.WaterIntake, stats.FoodIntake]);
    abcl().Settings.PeeMetabolism = "Fastest";
    abcl().Settings.PoopMetabolism = "Disabled";
    abclPlayer.tick();
    expect(stats.BladderValue).toBe(stats.WaterIntake * 4);
    expect(stats.BowelValue).toBe(stats.FoodIntake);
  });

  it("fills faster with diuretic and laxative crafts", () => {
    wear("BlackButtPlug", "ItemButt").Craft = { Name: "", Effects: { Diuretic: 2, Laxative: 2 } } as any;
    abclPlayer.tick();
    expect(stats.BladderValue).toBe(stats.WaterIntake * 2);
    expect(stats.BowelValue).toBe(stats.FoodIntake * 2);
  });

  it("does nothing in rooms that block ABDL content", () => {
    ChatRoomData!.BlockCategory = ["ABDL"];
    expect(shouldABCLActivate()).toBeFalse();
    abclPlayer.tick();
    abclPlayer.update();
    expect([stats.BladderValue, stats.BowelValue]).toEqual([0, 0]);
  });
});

describe("update", () => {
  it("advances the stats, at most once per interval", () => {
    abclPlayer.update();
    expect([stats.BladderValue, stats.BowelValue]).toEqual([stats.WaterIntake, stats.FoodIntake]);
    abclPlayer.update();
    expect(stats.BladderValue).toBe(stats.WaterIntake);
    jest.advanceTimersByTime(120_001);
    abclPlayer.update();
    expect(stats.BladderValue).toBe(stats.WaterIntake * 2);
  });

  it("skips disabled metabolisms", () => {
    abcl().Settings.PeeMetabolism = abcl().Settings.PoopMetabolism = "Disabled";
    abclPlayer.update();
    expect([stats.BladderValue, stats.BowelValue]).toEqual([0, 0]);
  });

  describe("while paused", () => {
    beforeEach(() => {
      abcl().Settings.PauseStats = true;
      removeUnderwear();
    });

    it("stays paused without a diaper", () => {
      abclPlayer.update();
      expect(abcl().Settings.PauseStats).toBeTrue();
      expect(stats.BladderValue).toBe(0);
    });

    it("resumes when diapered", () => {
      wearDiaper();
      abclPlayer.update();
      expect(abcl().Settings.PauseStats).toBeFalse();
      expect(stats.BladderValue).toBePositive();
      expect(chatMessages()[0]).toContain("Stats unpaused");
    });

    it("stays paused when diapered if resuming is turned off", () => {
      abcl().Settings.UnPauseStatsWhenDiapered = false;
      wearDiaper();
      abclPlayer.update();
      expect(abcl().Settings.PauseStats).toBeTrue();
    });
  });

  it("drools at high regression unless that is disabled", () => {
    abcl().Settings.DisableAutoSucking = true;
    stats.MentalRegression = 0.75;
    abcl().Settings.DisableAutoDrool = true;
    abclPlayer.update();
    expect(expressionOf("Fluids")).toBeNull();
    abcl().Settings.DisableAutoDrool = false;
    abclPlayer.update();
    expect(expressionOf("Fluids")).toBe("DroolMedium");
  });
});

describe("automatic sucking", () => {
  const button = () => document.querySelector<HTMLElement>("#abcl-chat-button-verify-adult")!;
  const hold = (duration = 5000) => {
    button().dispatchEvent(new MouseEvent("mousedown"));
    jest.advanceTimersByTime(duration);
    button()?.dispatchEvent(new MouseEvent("mouseup"));
  };
  let thumb: jest.SpyInstance;
  let pacifier: jest.SpyInstance;

  const trigger = ({ regression = 0.5, roll = 0.5 } = {}) => {
    abcl().Stats.MentalRegression.value = regression;
    mockRandom(roll);
    abclPlayer.update();
  };

  beforeEach(() => {
    abcl().Settings.DisableAutoDrool = true;
    thumb = jest.spyOn(dataActions.suckThumb, "perform").mockImplementation(() => {});
    pacifier = jest.spyOn(dataActions.suckPacifier, "perform").mockImplementation(() => {});
  });

  it("does not happen at low regression or when disabled", () => {
    trigger({ regression: 0.3 });
    abcl().Settings.DisableAutoSucking = true;
    trigger();
    expect(button()).toBeNull();
  });

  it("sucks the thumb when the prompt is ignored", () => {
    trigger();
    jest.advanceTimersByTime(14_999);
    expect(thumb).not.toHaveBeenCalled();
    jest.advanceTimersByTime(1);
    expect(thumb).toHaveBeenCalledExactlyOnceWith(Player);
  });

  it("prefers a pacifier", () => {
    wearPacifier();
    trigger();
    jest.advanceTimersByTime(15_000);
    expect(pacifier).toHaveBeenCalledOnce();
    expect(thumb).not.toHaveBeenCalled();
  });

  it("does nothing when restrained without a pacifier", () => {
    restrain();
    trigger();
    jest.advanceTimersByTime(15_000);
    expect(thumb).not.toHaveBeenCalled();
  });

  it("can be resisted by holding the button", () => {
    trigger();
    hold();
    jest.advanceTimersByTime(15_000);
    expect(thumb).not.toHaveBeenCalled();
    expect(chatMessages().at(-1)).toContain("resist the urge");
  });

  it("needs the full five seconds", () => {
    trigger();
    hold(4000);
    expect(button().textContent).toBe("Verify you aren't a baby");
    jest.advanceTimersByTime(15_000);
    expect(thumb).toHaveBeenCalledOnce();
  });

  it("cannot be resisted at very high regression", () => {
    trigger({ regression: 0.85 });
    hold();
    expect(thumb).toHaveBeenCalledOnce();
    jest.advanceTimersByTime(15_000);
    expect(thumb).toHaveBeenCalledOnce();
  });

  it("sometimes asks a trick question", () => {
    trigger({ roll: 0.1 });
    expect(button().textContent).toBe("Verify you are a baby");
    hold();
    expect(thumb).toHaveBeenCalledOnce();
    expect(chatMessages().at(-1)).toContain("Good baby");
  });
});

describe("usage sounds", () => {
  const played = () => (Audio as any).played as { src: string; volume: number }[];
  beforeEach(() => {
    played().length = 0;
    wearDiaper();
    stats.BladderValue = 10;
  });

  it("play at the game's volume", () => {
    Player.AudioSettings.Volume = 0.5;
    abclPlayer.wetDiaper();
    expect(played()).toHaveLength(1);
    expect(played()[0]!.src).toContain("/audio/diaper/diaper_wetting/");
    expect(played()[0]!.volume).toBeCloseTo(0.025);
  });

  it("are neither played nor sent when disabled", () => {
    abcl().Settings.DiaperUsageSounds = false;
    abclPlayer.wetDiaper();
    expect(played()).toBeEmpty();
    expect(usageSounds()).toBeEmpty();
  });

  it("are not played when the game's item sounds are off", () => {
    Player.AudioSettings.PlayItem = false;
    abclPlayer.wetDiaper();
    expect(played()).toBeEmpty();
  });
});

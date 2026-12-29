import { ABCLdata } from "src/constants";
import {
  applyRandomDiaper,
  applyRandomPacifier,
  averageColor,
  getDiaperSize,
  getDiaperVerb,
  getPlayerDiaperSize,
  getPlayerUnderwear,
  goddessApplyRandomPelvisDiaper,
  hasDiaper,
  hasPacifier,
  hasUnderWear,
  incontinenceChanceFormula,
  incontinenceLimitFormula,
  incontinenceOnAccident,
  isDiaper,
  isDiaperDirty,
  isDiaperLocked,
  isLeaking,
  isOwned,
  isPacifier,
  isWearingBabyClothes,
  mentalRegressionBonus,
  mentalRegressionOnAccident,
  mentalRegressionOvertime,
  mixLevels,
  setDiaperColor,
  updateDiaperColor,
} from "src/core/player/diaper";
import { abclPlayer } from "src/core/player/player";
import { addCharacter, chatMessages, littlishClub, mockRandom, wear, wearDiaper, wearPacifier } from "../utils/game";

const BASE_SIZE = 50;
const { DiaperSizeScale } = ABCLdata;

const removeUnderwear = (character: Character = Player) => {
  for (const group of ["ItemPelvis", "Panties", "SuitLower"] as const) InventoryRemove(character, group, false);
  CharacterRefresh(character, false);
};

beforeEach(() => removeUnderwear());

describe("detecting items", () => {
  it.each([
    ["PoofyDiaper", "ItemPelvis"],
    ["LatexDiaper", "ItemPelvis"],
    ["Diapers1", "Panties"],
    ["BulkyDiaper", "Panties"],
    ["DiaperSuit", "SuitLower"],
  ] as const)("recognises %s in %s as a diaper", (name, group) => {
    expect(hasDiaper()).toBeFalse();
    expect(isDiaper(wear(name, group))).toBeTrue();
    expect(hasDiaper()).toBeTrue();
    expect(hasUnderWear()).toBeTrue();
  });

  it("does not take other underwear for a diaper", () => {
    expect(hasUnderWear()).toBeFalse();
    const panties = wear("Panties1", "Panties");
    expect(isDiaper(panties)).toBeFalse();
    expect(hasDiaper()).toBeFalse();
    expect(hasUnderWear()).toBeTrue();
  });

  it("handles missing items", () => {
    expect(isDiaper(null)).toBeFalse();
    expect(isPacifier(null)).toBeFalse();
    expect(hasDiaper(null as any)).toBeFalse();
    expect(hasPacifier(null as any)).toBeFalse();
    expect(hasUnderWear(null as any)).toBeFalse();
  });

  it.each(["ItemMouth", "ItemMouth2", "ItemMouth3"] as const)("recognises a pacifier in %s", group => {
    expect(hasPacifier()).toBeFalse();
    wear("PacifierGag", group);
    expect(hasPacifier()).toBeTrue();
  });

  it("does not take another gag for a pacifier", () => {
    wear("BallGag", "ItemMouth");
    expect(hasPacifier()).toBeFalse();
  });

  it("checks the given character instead of the player", () => {
    const other = addCharacter();
    removeUnderwear(other);
    wearDiaper(other);
    expect(hasDiaper(other)).toBeTrue();
    expect(hasDiaper()).toBeFalse();
  });

  it("lists worn underwear, outermost first", () => {
    wear("Panties1", "Panties");
    wearDiaper();
    expect(getPlayerUnderwear().map(item => item.Asset.Name)).toEqual(["PoofyDiaper", "Panties1"]);
  });

  it("detects baby clothes", () => {
    expect(isWearingBabyClothes()).toBeFalse();
    wear("AdultBabyDress1", "Cloth");
    expect(isWearingBabyClothes()).toBeTrue();
  });
});

describe("diaper size", () => {
  it("is a small base without a diaper", () => expect(getPlayerDiaperSize()).toBe(BASE_SIZE));

  it("adds up all layers", () => {
    const panties = wear("Diapers1", "Panties");
    expect(getPlayerDiaperSize()).toBe(BASE_SIZE + DiaperSizeScale.regular);
    const pelvis = wearDiaper();
    expect(getPlayerDiaperSize()).toBe(BASE_SIZE + getDiaperSize(panties) + getDiaperSize(pelvis));
  });

  it("treats the thick variant of the poofy diaper as heavy", () => {
    const diaper = wearDiaper();
    diaper.Property = { TypeRecord: { typed: 1 } };
    expect(getDiaperSize(diaper)).toBe(DiaperSizeScale.heavy_adult);
  });

  it.each(["PoofyDiaper", "BulkyDiaper"] as const)("uses the ItemPelvis size for a %s worn there", name => {
    expect(getDiaperSize(wear(name, "ItemPelvis"))).toBe(DiaperSizeScale.moderate_adult);
  });
});

describe("leaking and dirtiness", () => {
  beforeEach(() => void wearDiaper());

  it("leaks once the diaper is full", () => {
    expect(isLeaking()).toBeFalse();
    Player.ABCL.Stats.Wetness.value = getPlayerDiaperSize();
    expect([isLeaking("pee"), isLeaking("poop"), isLeaking()]).toEqual([true, false, true]);
    Player.ABCL.Stats.Wetness.value = 0;
    Player.ABCL.Stats.Soiliness.value = getPlayerDiaperSize();
    expect([isLeaking("pee"), isLeaking("poop"), isLeaking()]).toEqual([false, true, true]);
  });

  it("counts a puddle as leaking even without a diaper", () => {
    removeUnderwear();
    Player.ABCL.Stats.PuddleSize.value = 1;
    expect(isLeaking("pee")).toBeTrue();
  });

  it("never leaks for players without ABCL", () => expect(isLeaking("any", addCharacter({ abcl: false }))).toBeFalse());

  it("is dirty from half of the capacity, wet and soiled combined", () => {
    const quarter = getPlayerDiaperSize() / 4;
    Player.ABCL.Stats.Wetness.value = quarter;
    expect(isDiaperDirty()).toBeFalse();
    Player.ABCL.Stats.Soiliness.value = quarter;
    expect(isDiaperDirty()).toBeTrue();
  });
});

describe("isDiaperLocked", () => {
  it("needs a lock that the player cannot open", () => {
    expect(isDiaperLocked()).toBeFalse();
    wearDiaper();
    expect(isDiaperLocked()).toBeFalse();
    InventoryLock(Player, "ItemPelvis", "ExclusivePadlock", null, false);
    expect(isDiaperLocked()).toBeTrue();
  });

  it("ignores locks the player can open", () => {
    wearDiaper();
    InventoryLock(Player, "ItemPelvis", "ExclusivePadlock", null, false);
    jest.spyOn(window, "DialogCanUnlock").mockReturnValue(true);
    expect(isDiaperLocked()).toBeFalse();
  });

  it("ignores locks on other pelvis items", () => {
    wear("LeatherChastityBelt", "ItemPelvis");
    InventoryLock(Player, "ItemPelvis", "ExclusivePadlock", null, false);
    expect(isDiaperLocked()).toBeFalse();
  });
});

describe("isOwned", () => {
  it("is true without Littlish Club, so that locks stay effective", () => expect(isOwned()).toBeTrue());

  it("asks Littlish Club when it is installed", () => {
    littlishClub();
    expect(isOwned()).toBeFalse();
    littlishClub({ getMommyOf: () => ({ name: "Robin", id: 1 }) });
    expect(isOwned()).toBeTrue();
    littlishClub({ getCaregiversOf: () => [1] });
    expect(isOwned()).toBeTrue();
  });
});

describe("colors", () => {
  it("weights the average by the ratio", () => {
    expect(averageColor("#000000", "#646464").toLowerCase()).toBe("#323232");
    expect(averageColor("#000000", "#646464", 1).toLowerCase()).toBe("#000000");
    expect(averageColor("#000000", "#646464", 0).toLowerCase()).toBe("#646464");
  });

  it("moves from low to high with the level", () => {
    const mix = (level: number) => mixLevels(level, "#ff0000", "#00ff00", "#0000ff").toLowerCase();
    expect(mix(0)).toBe("#0000ff");
    expect(mix(0.5)).toBe("#008080");
    expect(mix(0.95)).toBe("#ff0000");
  });

  it("tints the gradient layers and sets their opacity to the dirtiness", () => {
    const diaper = wearDiaper();
    Player.ABCL.Stats.Wetness.value = getPlayerDiaperSize() / 2;
    updateDiaperColor();
    const worn = InventoryGet(Player, "ItemPelvis")!;
    for (const index of ABCLdata.Diapers.PantiesPoofyDiaper.gradients) {
      const layer = worn.Asset.Layer.findIndex(candidate => candidate.ColorIndex === index);
      expect((worn.Property!.Opacity as number[])[layer]).toBeCloseTo(0.5);
      expect(worn.Color![index]).not.toBe(diaper.Asset.DefaultColor[index]);
    }
  });

  it("moves the wetness indicator to its accident color", () => {
    wear("UntrainersThin", "Panties");
    Player.ABCL.Stats.Wetness.value = getPlayerDiaperSize();
    setDiaperColor("Panties", "#123456");
    const [indicator] = ABCLdata.Diapers.PantiesUntrainersThin.indicator;
    expect(String(InventoryGet(Player, "Panties")!.Color![indicator!]).toLowerCase()).toBe(ABCLdata.DiaperColors.indicatorAccident);
  });

  it("respects discoloration protection and the stain setting", () => {
    const diaper = wearDiaper();
    const [gradient] = ABCLdata.Diapers.PantiesPoofyDiaper.gradients;
    diaper.Color = [...diaper.Asset.DefaultColor];
    diaper.Craft = { Effects: { DiaperDiscolorationProtection: 1 } } as any;
    setDiaperColor("ItemPelvis", "#123456");
    expect(diaper.Color[gradient!]).toBe(diaper.Asset.DefaultColor[gradient!]);

    diaper.Craft = undefined;
    Player.ABCL.Settings.DisableDiaperStains = true;
    setDiaperColor("ItemPelvis", "#123456");
    expect(diaper.Color[gradient!]).toBe(diaper.Asset.DefaultColor[gradient!]);

    Player.ABCL.Settings.DisableDiaperStains = false;
    setDiaperColor("ItemPelvis", "#123456");
    expect(diaper.Color[gradient!]).toBe("#123456");
  });

  it("leaves normal underwear alone", () => {
    const panties = wear("Panties1", "Panties");
    const before = structuredClone(panties.Color);
    setDiaperColor("Panties", "#123456");
    expect(panties.Color).toEqual(before);
  });
});

describe("incontinence formulas", () => {
  it.each([
    [0, 0.9],
    [0.5, 0.65],
    [1, 0.4],
  ])("the limit at %d incontinence is %d", (incontinence, limit) => expect(incontinenceLimitFormula(incontinence)).toBeCloseTo(limit));

  it("the chance rises with both inputs and stays within 0 and 1", () => {
    expect(incontinenceChanceFormula(0, 0)).toBe(0);
    expect(incontinenceChanceFormula(0, 0.5)).toBeCloseTo(0.1);
    expect(incontinenceChanceFormula(0.5, 0.5)).toBeCloseTo(0.25);
    expect(incontinenceChanceFormula(1, 2)).toBe(1);
  });

  it.each([
    [0, 0.02],
    [0.25, 0.02],
    [0.5, 0.015],
    [0.75, 0.01],
    [1, 0],
  ])("an accident at %d changes incontinence by %d", (incontinence, change) => expect(incontinenceOnAccident(incontinence)).toBe(change));
});

describe("mental regression", () => {
  it("gets a bonus per baby item, up to 1", () => {
    expect(mentalRegressionBonus()).toBe(0);
    wearPacifier();
    expect(mentalRegressionBonus()).toBe(0.25);
    wear("AdultBabyDress1", "Cloth");
    expect(mentalRegressionBonus()).toBe(0.5);
    for (const [name, group] of [
      ["AdultBabyHarness", "ItemTorso"],
      ["PaddedMittens", "ItemHands"],
      ["Tutu", "ClothLower"],
    ] as const)
      wear(name, group);
    expect(mentalRegressionBonus()).toBe(1);
  });

  it("decreases over time in normal clothes and increases in baby clothes", () => {
    Player.ABCL.Stats.MentalRegression.value = 0.1;
    expect(mentalRegressionOvertime()).toBeNegative();
    wearPacifier();
    expect(mentalRegressionOvertime()).toBePositive();
  });

  it("scales with the modifier", () => {
    wearPacifier();
    const normal = mentalRegressionOvertime();
    Player.ABCL.Settings.MentalRegressionModifier = "Fastest";
    expect(mentalRegressionOvertime()).toBeGreaterThan(normal);
    Player.ABCL.Settings.MentalRegressionModifier = "Disabled";
    expect(mentalRegressionOvertime()).toBe(0);
  });

  it.each([
    [0.1, "clean", 1 / 500],
    [0.3, "clean", 0],
    [0.3, "dirty", 1 / 500],
    [0.6, "dirty", 0],
    [0.6, "leaking", 1 / 1000],
    [0.8, "leaking", 1 / 1500],
    [1, "leaking", 0],
  ])("an accident at %d while %s adds %d", (regression, state, expected) => {
    wearDiaper();
    Player.ABCL.Stats.MentalRegression.value = regression;
    Player.ABCL.Stats.Wetness.value = getPlayerDiaperSize() * { clean: 0, dirty: 0.6, leaking: 1 }[state]!;
    expect(mentalRegressionOnAccident()).toBeCloseTo(expected, 10);
  });
});

describe("getDiaperVerb", () => {
  it.each([
    [0, 0, "dry"],
    [20, 0, "damp"],
    [35, 0, "moist"],
    [50, 0, "wet"],
    [65, 0, "soggy"],
    [80, 0, "flooded"],
    [95, 0, "soaked"],
    [0, 20, "slightly stained"],
    [0, 35, "smudged"],
    [10, 50, "soiled"],
    [0, 65, "messy"],
    [0, 80, "heavy"],
    [0, 95, "stinky"],
    [95, 95, "stinky"],
    [80, 75, "dirty"],
  ])("%d%% wet and %d%% soiled is %j", (wetness, soiliness, verb) => {
    wearDiaper();
    Player.ABCL.Stats.Wetness.value = (getPlayerDiaperSize() * wetness) / 100;
    Player.ABCL.Stats.Soiliness.value = (getPlayerDiaperSize() * soiliness) / 100;
    expect(getDiaperVerb(Player)).toBe(verb);
  });

  it("is empty without a diaper or without ABCL", () => {
    expect(getDiaperVerb(Player)).toBe("");
    const other = addCharacter({ abcl: false });
    wearDiaper(other);
    expect(getDiaperVerb(other)).toBe("");
  });
});

describe("random items", () => {
  it("puts a diaper on the panties slot first, then on the pelvis", () => {
    applyRandomDiaper();
    expect(isDiaper(InventoryGet(Player, "Panties"))).toBeTrue();
    expect(InventoryGet(Player, "ItemPelvis")).toBeNull();
    applyRandomDiaper();
    expect(isDiaper(InventoryGet(Player, "ItemPelvis"))).toBeTrue();
  });

  it("does nothing when both slots are taken", () => {
    applyRandomDiaper();
    applyRandomDiaper();
    const before = Player.Appearance.map(item => item.Asset.Name);
    applyRandomDiaper();
    expect(Player.Appearance.map(item => item.Asset.Name)).toEqual(before);
  });

  it.each([0, 0.3, 0.6, 0.99])("respects the minimum size with a roll of %d", roll => {
    mockRandom(roll);
    applyRandomDiaper(Player, false, "moderate_adult");
    expect(getDiaperSize(InventoryGet(Player, "Panties")!)).toBeGreaterThanOrEqual(DiaperSizeScale.moderate_adult);
  });

  it("only locks when asked to", () => {
    wear("Diapers1", "Panties");
    applyRandomDiaper(Player, true);
    expect(InventoryGet(Player, "ItemPelvis")!.Property?.LockedBy).toBe("ExclusivePadlock");
  });

  it("the goddess applies a locked pelvis diaper", () => {
    goddessApplyRandomPelvisDiaper();
    expect(isDiaper(InventoryGet(Player, "ItemPelvis"))).toBeTrue();
    expect(InventoryGet(Player, "ItemPelvis")!.Property?.LockedBy).toBe("ExclusivePadlock");
    expect(chatMessages()).toContain("(local) The diaper goddess diapers you back up");
  });

  it("the goddess prefers the player's own craft", () => {
    mockRandom(0.5);
    const own = ["PoofyDiaper", "UntrainersThin", "LatexDiaper", "BulkyDiaper"].map(Item => ({
      Item,
      Name: "My favourite",
      Description: "",
      Color: "Default",
      Lock: "",
      Private: false,
      ItemProperty: null,
      Effects: {},
    }));
    Player.Crafting = own as any;
    jest.spyOn(window, "DialogCanUseCraftedItem").mockReturnValue(true);
    goddessApplyRandomPelvisDiaper();
    expect(InventoryGet(Player, "ItemPelvis")!.Craft?.Name).toBe("My favourite");
  });

  it("puts a pacifier in an empty mouth", () => {
    applyRandomPacifier();
    expect(isPacifier(InventoryGet(Player, "ItemMouth"))).toBeTrue();
    expect(chatMessages()).toContain("(local) The diaper goddess pacifies you");
  });

  it("puts a pacifier in the next slot when the mouth is taken", () => {
    wear("BallGag", "ItemMouth");
    applyRandomPacifier();
    expect(isPacifier(InventoryGet(Player, "ItemMouth2"))).toBeTrue();
  });
});

describe("updating the color", () => {
  it("is triggered by changing the stats", () => {
    wearDiaper();
    const color = () => JSON.stringify(InventoryGet(Player, "ItemPelvis")!.Color);
    abclPlayer.stats.WetnessValue = 100;
    const wet = color();
    abclPlayer.stats.SoilinessValue = 400;
    expect(color()).not.toBe(wet);
  });
});

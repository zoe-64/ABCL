import { ACCIDENTS_ON_ACTIVITIES } from "src/constants";
import { LSCG_ABCLModApi, nameTransformationCache, sendDataToAction } from "src/core/hooks";
import { hasDiaper, hasPacifier, isDiaper } from "src/core/player/diaper";
import { abclPlayer } from "src/core/player/player";
import {
  ME,
  OTHER,
  addCharacter,
  littlishClub,
  mockRandom,
  publicMessages,
  receivePacket,
  sentEvents,
  sentPackets,
  wearDiaper,
  wearPacifier,
} from "../utils/game";

const { stats } = abclPlayer;
const abcl = () => Player.ABCL;
const group = (name: AssetGroupItemName) => AssetGroupGet("Female3DCG", name) as AssetItemGroup;
const activity = (name: string) => ({ Activity: AssetGetActivity("Female3DCG", name as ActivityName)! }) as ItemActivity;
const removeDiaper = () => {
  for (const name of ["ItemPelvis", "Panties"] as const) InventoryRemove(Player, name, false);
};

describe("packets", () => {
  const message = (overrides = {}) =>
    ChatRoomMessage({ Sender: OTHER, Type: "Hidden", Content: "ABCLMsg", Dictionary: [{ type: "diaper-pour" }], ...overrides } as any);
  beforeEach(() => {
    addCharacter();
    wearDiaper();
  });

  it("have the format that other clients expect", () => {
    const send = jest.spyOn(window, "ServerSend").mockImplementation(() => {});
    sendDataToAction("some-type", { some: "data" }, OTHER);
    expect(send).toHaveBeenCalledExactlyOnceWith("ChatRoomChat", {
      Type: "Hidden",
      Content: "ABCLMsg",
      Sender: ME,
      Target: OTHER,
      Dictionary: [{ type: "some-type", data: { some: "data" } }],
    });
  });

  it("run the action they are meant for", () => {
    message();
    expect(stats.WetnessValue).toBe(500);
  });

  it.each([
    ["from the player", { Sender: ME }],
    ["that are not hidden", { Type: "Chat" }],
    ["of other mods", { Content: "OtherMsg" }],
    ["without data", { Dictionary: undefined }],
    ["without a type", { Dictionary: [{}] }],
    ["of an unknown type", { Dictionary: [{ type: "unknown" }] }],
  ])("%s are ignored", (_, overrides) => {
    message(overrides);
    expect(stats.WetnessValue).toBe(0);
    expect(sentPackets()).toBeEmpty();
  });
});

describe("joining players", () => {
  it.each([
    ["ChatRoomSyncMemberJoin", () => ChatRoomSyncMemberJoin(null as any)],
    ["ChatRoomSyncSingle", () => ChatRoomSyncSingle(null as any)],
  ])("get the player's data on %s", (_, trigger) => {
    trigger();
    expect(sentEvents()).toEqual([{ event: "sync", data: expect.objectContaining({ Version: modVersion }), target: undefined }]);
  });
});

describe("changing the appearance", () => {
  it("cleans the player when the diaper is gone", () => {
    wearDiaper();
    stats.WetnessValue = stats.SoilinessValue = 100;
    removeDiaper();
    CharacterRefresh(Player, false);
    expect([stats.WetnessValue, stats.SoilinessValue]).toEqual([0, 0]);
  });

  it("limits the wetness to what a smaller diaper can hold", () => {
    wearDiaper();
    abcl().Stats.Wetness.value = abcl().Stats.Soiliness.value = 1e6;
    CharacterRefresh(Player, false);
    expect(stats.WetnessPercentage).toBe(1);
    expect(stats.SoilinessPercentage).toBe(1);
  });

  it("ignores other players", () => {
    const other = addCharacter();
    abcl().Stats.Wetness.value = 100;
    CharacterRefresh(other, false);
    expect(abcl().Stats.Wetness.value).toBe(100);
  });
});

describe.each<["ForceDiapers" | "ForcePacifiers", () => boolean, () => unknown]>([
  ["ForceDiapers", () => hasDiaper(), () => wearDiaper()],
  ["ForcePacifiers", () => hasPacifier(), () => wearPacifier()],
])("%s", (setting, isWorn, putOn) => {
  beforeEach(() => {
    removeDiaper();
    abcl().Settings[setting] = true;
    CharacterRefresh(Player, false);
  });

  it("puts the item back on after five seconds", () => {
    jest.advanceTimersByTime(4999);
    expect(isWorn()).toBeFalse();
    jest.advanceTimersByTime(1);
    expect(isWorn()).toBeTrue();
  });

  it("does nothing when the item is back or the setting is off by then", () => {
    abcl().Settings[setting] = false;
    jest.advanceTimersByTime(5000);
    expect(isWorn()).toBeFalse();

    abcl().Settings[setting] = true;
    CharacterRefresh(Player, false);
    putOn();
    const before = Player.Appearance.length;
    jest.advanceTimersByTime(5000);
    expect(Player.Appearance).toHaveLength(before);
  });
});

describe("accidents by activities", () => {
  let wetting: jest.SpyInstance;
  let soiling: jest.SpyInstance;
  const attempts = () => [wetting.mock.calls.length, soiling.mock.calls.length];
  const run = (name: string, target: Character = Player) => ActivityRun(Player, target, group("ItemButt"), activity(name), false);

  beforeEach(() => {
    wetting = jest.spyOn(abclPlayer, "attemptWetting").mockImplementation(() => {});
    soiling = jest.spyOn(abclPlayer, "attemptSoiling").mockImplementation(() => {});
  });

  it("only lists activities that exist in the game", () => {
    for (const name of Object.keys(ACCIDENTS_ON_ACTIVITIES)) expect(AssetGetActivity("Female3DCG", name as ActivityName), name).toBeTruthy();
  });

  it("depends on the chance of the activity", () => {
    mockRandom(0.249);
    run("Spank");
    expect(attempts()).toEqual([1, 1]);
    mockRandom(0.25);
    run("Spank");
    expect(attempts()).toEqual([1, 1]);
  });

  it("gets up to three times as likely with incontinence", () => {
    mockRandom(0.7);
    run("Spank");
    expect(attempts()).toEqual([0, 0]);
    abcl().Stats.Incontinence.value = 1;
    run("Spank");
    expect(attempts()).toEqual([1, 1]);
  });

  it("does not happen for harmless activities, for others, or when turned off", () => {
    mockRandom(0);
    run("Caress");
    run("Spank", addCharacter());
    abcl().Settings.AccidentsByActivities = false;
    run("Spank");
    expect(attempts()).toEqual([0, 0]);
  });

  it("respects disabled metabolisms", () => {
    mockRandom(0);
    abcl().Settings.PeeMetabolism = "Disabled";
    run("Spank");
    expect(attempts()).toEqual([0, 1]);
    abcl().Settings.PoopMetabolism = "Disabled";
    run("Spank");
    expect(attempts()).toEqual([0, 1]);
  });

  it("happens when another player does it", () => {
    mockRandom(0);
    const other = addCharacter();
    const Dictionary = new DictionaryBuilder().sourceCharacter(other).targetCharacter(Player).focusGroup("ItemButt").build();
    ChatRoomMessage({ Sender: OTHER, Type: "Activity", Content: "ChatOther-ItemButt-Spank", Dictionary: [...Dictionary, { ActivityName: "Spank" }] } as any);
    expect(attempts()).toEqual([1, 1]);
  });
});

describe("texts", () => {
  it("replaces the game's activity texts", () => {
    expect(ActivityDictionaryText("ChatSelf-ItemButt-Spank")).toBe("SourceCharacter spanks PronounPossessive SourceCharacterButt.");
    expect(ActivityDictionaryText("ChatSelf-ItemButt-Unknown")).toContain("ChatSelf-ItemButt-Unknown");
  });

  it("mentions the diaper in them", () => {
    const other = addCharacter();
    const substitutions = () => {
      const Dictionary = new DictionaryBuilder().sourceCharacter(Player).targetCharacter(other).build();
      const result = ChatRoomMessageRunExtractors({ Sender: ME, Type: "Activity", Content: "", Dictionary } as any, Player);
      return Object.fromEntries(result.substitutions!.map(([tag, text]) => [tag, text]));
    };
    removeDiaper();
    expect(substitutions()).toMatchObject({
      SourceCharacterButt: "butt",
      TargetCharacterButt: "butt",
      TargetCharacterPussy: "vulva",
      TargetCharacterAss: "ass",
    });
    wearDiaper(other);
    expect(substitutions()).toMatchObject({
      SourceCharacterButt: "butt",
      TargetCharacterButt: "dry diaper",
      TargetCharacterPussy: "pussy through PronounPossessive dry diaper",
      TargetCharacterAss: "ass in PronounPossessive dry diaper",
    });
  });

  it("sends a readable text along with custom activities, for players without the mod", () => {
    const send = (ActivityName: string, Content: string) => {
      const message = { Content, Type: "Activity", Dictionary: [{ SourceCharacter: ME }, { TargetCharacter: ME }, { ActivityName }] } as any;
      ServerSend("ChatRoomChat", message);
      return message.Dictionary.find((entry: any) => entry.Tag?.includes("ActivityDictionary.csv"));
    };
    expect(send("Pee", "ChatSelf-ItemPelvis-Pee")).toMatchObject({ Tag: expect.stringContaining("ChatSelf-ItemPelvis-Pee"), Text: expect.any(String) });
    expect(send("Spank", "ChatSelf-ItemButt-Spank")).toBeUndefined();
  });

  it("names the crafting properties", () => {
    const { cache } = TextPrefetchFile("Screens/Room/Crafting/Text_Crafting.csv" as any);
    for (const property of ["Laxative", "Diuretic", "Hollow", "DiaperDiscolorationProtection", "Catheterized"])
      expect([cache[`Property${property}`], cache[`Description${property}`]], property).toEqual([expect.any(String), expect.any(String)]);
  });
});

describe("weak legs", () => {
  const status = () => PoseCanChangeUnaidedStatus(Player, "Kneel");

  it("make standing up and kneeling a struggle above 60% regression", () => {
    abcl().Stats.MentalRegression.value = 0.6;
    expect(status()).toBe(PoseChangeStatus.ALWAYS);
    abcl().Stats.MentalRegression.value = 0.61;
    expect(status()).toBe(PoseChangeStatus.ALWAYS_WITH_STRUGGLE);
    abcl().Settings.DisableWeakLegs = true;
    expect(status()).toBe(PoseChangeStatus.ALWAYS);
  });

  it("do not matter where ABDL is blocked", () => {
    abcl().Stats.MentalRegression.value = 1;
    ChatRoomData!.BlockCategory = ["ABDL"];
    expect(status()).toBe(PoseChangeStatus.ALWAYS);
  });
});

describe("drawing", () => {
  it("shows a puddle that grows with its size, up to a limit", () => {
    const draw = jest.spyOn(window, "DrawImageResize").mockReturnValue(true);
    const puddles = () => draw.mock.calls.filter(([source]: unknown[]) => String(source).endsWith("/puddle.png"));
    DrawCharacter(Player, 0, 0, 1);
    expect(puddles()).toBeEmpty();
    abcl().Stats.PuddleSize.value = 150;
    DrawCharacter(Player, 0, 0, 1);
    abcl().Stats.PuddleSize.value = 10_000;
    DrawCharacter(Player, 0, 0, 1);
    expect(puddles().map(([, , , width]: unknown[]) => width)).toEqual([256, 768]);
  });

  it("prefixes names", () => {
    const fill = jest.spyOn(MainCanvas, "fillText");
    nameTransformationCache.set("Robin", "🍼 ");
    DrawText("Robin", 0, 0, "white");
    DrawText("Somebody", 0, 0, "white");
    nameTransformationCache.delete("Robin");
    expect(fill.mock.calls.map(([text]) => text)).toEqual(["🍼 Robin", "Somebody"]);
  });

  it("darkens the settings background only on ABCL's own screen", () => {
    const rect = jest.spyOn(window, "DrawRect").mockImplementation(() => {});
    const tints = () => rect.mock.calls.filter((call: unknown[]) => ["#f1f1f1", "#4d4d4d"].includes(String(call[4])));
    const page = document.querySelector("#ABCL-settings-page")!;
    const draw = () => DrawRoomBackground("Backgrounds/Sheet.jpg", { x: 0, y: 0, w: 2000, h: 1000 } as any);
    draw();
    expect(tints()).toBeEmpty();
    page.classList.remove("ABCL-hidden");
    draw();
    page.classList.add("ABCL-hidden");
    expect(tints()).toHaveLength(1);
  });
});

it("prefixes names in the chat", () => {
  const other = addCharacter({ pronouns: "SheHer" });
  abcl().Settings.PrefixNamesWithCaregiverTitles = true;
  ChatRoomMessage({ Sender: other.MemberNumber, Type: "Chat", Content: "hello", Dictionary: [] } as any);
  expect([...document.querySelectorAll(".ChatMessageName")].at(-1)!.textContent).toBe("Mommy Robin");
});

describe("remote settings button on the profile", () => {
  const button = () => document.querySelector("#abcl-remote-settings-button");
  const open = async (character: Character) => {
    InformationSheetSelection = character;
    await InformationSheetLoad();
  };
  afterEach(() => {
    InformationSheetUnload();
    button()?.remove();
    document.querySelector("#information-sheet-screen")?.remove();
  });

  it("is there for caregivers with the access right", async () => {
    littlishClub({ isCaregiverOf: () => true, hasAccessRightTo: () => true });
    await open(addCharacter());
    expect(button()).not.toBeNull();
  });

  it.each<[string, Partial<LITTLISH_CLUB_API>, boolean]>([
    ["strangers", { hasAccessRightTo: () => true }, true],
    ["caregivers without the access right", { isCaregiverOf: () => true }, true],
    ["players without ABCL", { isCaregiverOf: () => true, hasAccessRightTo: () => true }, false],
  ])("is not there for %s", async (_, api, hasABCL) => {
    littlishClub(api);
    await open(addCharacter({ abcl: hasABCL }));
    expect(document.querySelector("#information-sheet-screen")).not.toBeNull();
    expect(button()).toBeNull();
  });
});

describe("LSCG", () => {
  type Effect = { name: string; label: string; options?: readonly any[]; apply?: (context: any) => void; perform?: (context: any) => void };

  const register = (capabilities: string[] = ["hypno.instructions"]) => {
    const spells: Record<string, Effect> = {};
    const instructions: Record<string, Effect> = {};
    const api = {
      spells: { registerEffect: (effect: Effect) => void (spells[effect.name] = effect) },
      hypno: { registerInstruction: (effect: Effect) => void (instructions[effect.name] = effect) },
    };
    (window as any).LSCG_OnLoad.at(-1)({ getModApi: () => api, capabilities: new Set(capabilities) });
    expect(LSCG_ABCLModApi).toBe(api);
    return { spells, instructions };
  };

  it("registers every spell as a hypnosis instruction too, if supported", () => {
    const { spells, instructions } = register();
    expect(Object.keys(spells)).toEqual(["blort-spell", "tinkle-spell", "fill-bladder", "fill-bowels", "fluffy-butt", "diaper-change"]);
    expect(Object.keys(instructions)).toEqual(Object.keys(spells));
    for (const name of Object.keys(spells)) expect(instructions[name]!.options).toEqual(spells[name]!.options);
    expect(register([]).instructions).toBeEmptyObject();
  });

  describe.each(["spells", "instructions"] as const)("%s", kind => {
    const sendAction = jest.fn();
    const cast = (name: string, strength = 50) => {
      const effect = register()[kind][name]!;
      (effect.apply ?? effect.perform)!({ options: { strength }, sendAction });
    };
    beforeEach(() => {
      sendAction.mockReset();
      wearDiaper();
    });

    it("blort and tinkle cause an accident of the given strength", () => {
      cast("tinkle-spell", 100);
      expect([stats.BladderValue, stats.WetnessValue]).toEqual([0, stats.BladderSize]);
      cast("blort-spell", 100);
      expect([stats.BowelValue, stats.SoilinessValue]).toEqual([0, stats.BowelSize * 4]);
    });

    it("fill-bladder and fill-bowels add to what is there", () => {
      stats.BladderFullness = stats.BowelFullness = 0.2;
      cast("fill-bladder", 30);
      cast("fill-bowels", 40);
      expect(stats.BladderFullness).toBeCloseTo(0.5);
      expect(stats.BowelFullness).toBeCloseTo(0.6);
      expect(sendAction).toHaveBeenCalledTimes(2);
    });

    it("fluffy-butt adds a diaper", () => {
      removeDiaper();
      cast("fluffy-butt");
      expect(isDiaper(InventoryGet(Player, "Panties"))).toBeTrue();
      expect(sendAction).toHaveBeenCalledOnce();
    });

    it("diaper-change changes the diaper, or adds one when there is none", () => {
      stats.WetnessValue = 100;
      cast("diaper-change");
      expect(stats.WetnessValue).toBe(0);
      expect(publicMessages(), "the spell has its own message").toBeEmpty();
      removeDiaper();
      cast("diaper-change");
      expect(hasDiaper()).toBeTrue();
      expect(sendAction).toHaveBeenCalledTimes(2);
      for (const [text] of sendAction.mock.calls) expect(text).toContain("Tester");
    });
  });
});

describe("error reports", () => {
  let fetch: jest.SpyInstance;
  const fail = (message: string, filename = "https://example.test/ABCL/main.js") =>
    window.dispatchEvent(new ErrorEvent("error", { message, filename, lineno: 7, error: new Error(message) }));
  beforeEach(() => {
    fetch = jest.spyOn(window, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
  });

  it("are sent once per error", () => {
    fail("it broke");
    fail("it broke");
    expect(fetch).toHaveBeenCalledOnce();
    const body = JSON.parse(fetch.mock.calls[0][1].body);
    expect(body.thread_name).toBe(`ABCL ${modVersion} Error it broke`);
    expect(body.content).toContain("it broke at https://example.test/ABCL/main.js 7");
  });

  it("are not sent for other scripts or ignored messages", () => {
    fail("foreign", "https://example.test/other.js");
    fail("Refusing to load mod twice");
    expect(fetch).not.toHaveBeenCalled();
  });
});

it("ignores a packet from somebody who already left", () => {
  wearDiaper();
  receivePacket("diaper-pour", undefined, 4242);
  expect(publicMessages()).toEqual(["Tester pours water in their diaper."]);
});

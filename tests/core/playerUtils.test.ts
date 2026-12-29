import {
  getABCLNamePrefix,
  getAccidentAutopilotOutcome,
  getAccidentAutopilotSuccess,
  getBadgePrefix,
  getCaregiverPrefix,
  getCharacter,
  getCharacterName,
  getDecoratorPrefix,
  getVerb,
  isABCLPlayer,
  isAccidentsAutopiloted,
  isCaregiver,
  replace_template,
  sendABCLAction,
  sendStatusMessage,
  targetInputExtractor,
} from "src/core/player/playerUtils";
import { ABCLOwner, CONTRIBUTORS } from "src/constants";
import { ME, OTHER, addCharacter, chatMessages, littlishClub, mockRandom, sentPackets, setPronouns } from "../utils/game";

describe("getCharacter", () => {
  let robin: Character;
  beforeEach(() => {
    robin = addCharacter({ name: "Robin" });
    robin.Nickname = "Birdy";
  });

  it.each([OTHER, String(OTHER), "Robin", "robin", "rob", "Birdy", "bir"])("finds a player by %j", identifier => {
    expect(getCharacter(identifier)).toBe(robin);
  });

  it("returns nothing for unknown or empty input", () => {
    expect(getCharacter("nobody")).toBeUndefined();
    expect(getCharacter("")).toBeUndefined();
    expect(getCharacter(0)).toBeUndefined();
  });

  it("passes characters through and prefers the first match", () => {
    expect(getCharacter(robin)).toBe(robin);
    addCharacter({ memberNumber: 3000, name: "Roberta" });
    expect(getCharacter("rob")).toBe(robin);
  });

  it("joins command arguments to support names with spaces", () => {
    const spaced = addCharacter({ memberNumber: 3000, name: "Mary Jane" });
    expect(targetInputExtractor(["mary", "jane"])).toBe(spaced);
    expect(targetInputExtractor(["nobody"])).toBeUndefined();
    expect(targetInputExtractor([])).toBeUndefined();
  });

  it("resolves display names", () => {
    expect(getCharacterName(OTHER)).toBe("Birdy");
    expect(getCharacterName(ME)).toBe("Tester");
    expect(getCharacterName(42)).toBe("Unknown");
    expect(getCharacterName(undefined)).toBe("Unknown");
  });
});

describe("isABCLPlayer", () => {
  it("only compares versions in strict mode", () => {
    const other = addCharacter();
    expect(isABCLPlayer(other)).toBeTrue();
    expect(isABCLPlayer(other, true)).toBeTrue();
    other.ABCL!.Version = "1.0.0";
    expect(isABCLPlayer(other)).toBeTrue();
    expect(isABCLPlayer(other, true)).toBeFalse();
    expect(isABCLPlayer(addCharacter({ memberNumber: 3000, abcl: false }))).toBeFalse();
  });
});

describe("accident autopilot", () => {
  it("is on when set, or while away", () => {
    expect(isAccidentsAutopiloted()).toBeFalse();
    CharacterSetFacialExpression(Player, "Emoticon", "Afk");
    expect(isAccidentsAutopiloted()).toBeTrue();
    CharacterSetFacialExpression(Player, "Emoticon", null);
    expect(isAccidentsAutopiloted()).toBeFalse();
    Player.ABCL.Settings.AccidentAutopilot = true;
    expect(isAccidentsAutopiloted()).toBeTrue();
  });

  it("uses the player's own success rate after ten games", () => {
    const { Wet } = Player.ABCL.Stats.MinigameStatistics;
    expect(getAccidentAutopilotSuccess("Wet")).toBe(0.7);
    Object.assign(Wet, { Total: 9, Success: 0 });
    expect(getAccidentAutopilotSuccess("Wet")).toBe(0.7);
    Object.assign(Wet, { Total: 10, Success: 5 });
    expect(getAccidentAutopilotSuccess("Wet")).toBeCloseTo(0.45);
  });

  it("succeeds when the roll is below the chance", () => {
    mockRandom(0.69, 0.7);
    expect(getAccidentAutopilotOutcome("Mess")).toBeTrue();
    expect(getAccidentAutopilotOutcome("Mess")).toBeFalse();
  });
});

describe("replace_template", () => {
  const template = "%NAME% %PRONOUN% %POSSESSIVE% %INTENSIVE% %CAP_PRONOUN% %CAP_POSSESSIVE% %CAP_INTENSIVE%";
  const oppTemplate = "%OPP_NAME% %OPP_PRONOUN% %OPP_POSSESSIVE% %OPP_INTENSIVE% %CAP_OPP_PRONOUN% %CAP_OPP_POSSESSIVE% %CAP_OPP_INTENSIVE%";

  it.each([
    ["SheHer", "she her her She Her Her"],
    ["HeHim", "he his him He His Him"],
    ["TheyThem", "they their them They Their Them"],
  ] as const)("uses %s pronouns for the player", (pronouns, expected) => {
    setPronouns(Player, pronouns);
    expect(replace_template(template)).toBe(`Tester ${expected}`);
  });

  it.each([
    ["SheHer", "she her her She Her Her"],
    ["HeHim", "he his him He His Him"],
    ["TheyThem", "they their them They Their Them"],
  ] as const)("uses %s pronouns for the other player", (pronouns, expected) => {
    expect(replace_template(oppTemplate, addCharacter({ pronouns }))).toBe(`Robin ${expected}`);
  });

  it.each([
    ["SheHer", "herself"],
    ["HeHim", "himself"],
    ["TheyThem", "themself"],
  ] as const)("is reflexive when the player acts on themselves (%s)", (pronouns, expected) => {
    setPronouns(Player, pronouns);
    expect(replace_template("%OPP_NAME% %OPP_INTENSIVE%", Player)).toBe(`${expected} ${expected}`);
  });

  it("uses the fallback name without a source and replaces every occurrence", () => {
    expect(replace_template("%OPP_NAME% %OPP_NAME% %OPP_PRONOUN%", null, "Someone")).toBe("Someone Someone they");
  });
});

describe("getVerb", () => {
  it.each([
    [0, "a"],
    [9, "a"],
    [10, "b"],
    [500, "c"],
  ])("%d -> %s", (value, expected) => expect(getVerb({ 0: "a", 10: "b", 20: "c" }, value)).toBe(expected));
});

describe("sendStatusMessage", () => {
  it("is quiet without a change, within a level, or when turned off", () => {
    sendStatusMessage("Bladder", 50, 50, 100);
    sendStatusMessage("Bladder", 41, 45, 100);
    sendStatusMessage("Bladder", 10, 95, 0);
    Player.ABCL.Settings.StatusMessages.Bladder = false;
    sendStatusMessage("Bladder", 25, 95, 100);
    delete Player.ABCL.Settings.StatusMessages.Bladder;
    sendStatusMessage("Bladder", 25, 95, 100);
    expect(chatMessages()).toBeEmpty();
  });

  it("only tells the player", () => {
    sendStatusMessage("Bladder", 25, 45, 100);
    expect(chatMessages()).toHaveLength(1);
    expect(chatMessages()[0]).toStartWith("(local) Tester's bladder");
    expect(sentPackets()).toBeEmpty();
  });

  it("describes the level that was reached", () => {
    sendStatusMessage("Bladder", 25, 45, 100);
    expect(chatMessages()).toEqual(["(local) Tester's bladder feels half full"]);
  });

  it("announces the first level", () => {
    sendStatusMessage("Bladder", 0, 25, 100);
    expect(chatMessages()).toEqual(["(local) Tester's bladder feels a tiny bit full"]);
  });
});

describe("sendABCLAction", () => {
  it("goes to everyone when the category is visible", () => {
    sendABCLAction("%NAME% waves.", null, "playerActivity");
    expect(chatMessages()).toEqual(["Tester waves."]);
    expect(sentPackets()).toEqual([{ type: "onABCLMessage", data: { message: "Tester waves.", local: false }, target: undefined }]);
  });

  it("stays local when the category is hidden", () => {
    Player.ABCL.Settings.VisibleMessages.playerActivity = false;
    sendABCLAction("%NAME% waves.", null, "playerActivity");
    sendABCLAction("%NAME% waves.", null, "playerActivity", Player);
    expect(chatMessages()).toEqual(["(local) Tester waves.", "(local) Tester waves."]);
    expect(sentPackets()).toBeEmpty();
  });

  it("still reaches the other player involved when hidden", () => {
    Player.ABCL.Settings.VisibleMessages.playerActivity = false;
    sendABCLAction("%NAME% waves.", null, "playerActivity", addCharacter());
    expect(sentPackets()).toEqual([{ type: "onABCLMessage", data: { message: "Tester waves.", local: true }, target: OTHER }]);
  });
});

describe("isCaregiver", () => {
  it("accepts others by default, but never the player", () => {
    expect(isCaregiver(Player)).toBeFalse();
    expect(isCaregiver(addCharacter())).toBeTrue();
    expect(isCaregiver(addCharacter({ memberNumber: 3000, abcl: false }))).toBeTrue();
  });

  it.each<[string, (other: Character) => void]>([
    ["uses the prefix setting themselves", other => (other.ABCL!.Settings.PrefixNamesWithCaregiverTitles = true)],
    ["is very regressed", other => (other.ABCL!.Stats.MentalRegression.value = 0.9)],
    ["is nicknamed little", other => (other.Nickname = "Little Robin")],
    ["is nicknamed baby", other => (other.Nickname = "Baby Robin")],
    ["has a little title", other => (other.Title = "LittleOne")],
    ["is in a room without ABDL", () => (ChatRoomData!.BlockCategory = ["ABDL"])],
  ])("rejects someone who %s", (_, change) => {
    const other = addCharacter();
    change(other);
    expect(isCaregiver(other)).toBeFalse();
  });

  it("trusts Littlish Club over the title", () => {
    const other = addCharacter();
    other.Title = "Pet";
    littlishClub({ isCaregiverOf: () => true });
    expect(isCaregiver(other)).toBeTrue();
  });
});

describe("name prefixes", () => {
  it.each([
    ["SheHer", "Mommy "],
    ["HeHim", "Daddy "],
    ["TheyThem", "Caregiver "],
  ] as const)("titles a %s caregiver %j when enabled", (pronouns, title) => {
    const other = addCharacter({ pronouns });
    expect(getCaregiverPrefix(other)).toBe("");
    Player.ABCL.Settings.PrefixNamesWithCaregiverTitles = true;
    expect(getCaregiverPrefix(other)).toBe(title);
  });

  it("shows a bottle while leaking unless the badge is hidden", () => {
    const other = addCharacter();
    expect(getBadgePrefix(other)).toBe("");
    other.ABCL!.Stats.PuddleSize.value = 10;
    expect(getBadgePrefix(other)).toBe("🍼 ");
    other.ABCL!.Settings.ShowOwnBadges = false;
    expect(getBadgePrefix(other)).toBe("");
    expect(getBadgePrefix(addCharacter({ memberNumber: 3000, abcl: false }))).toBe("");
  });

  it("decorates the author and contributors", () => {
    const [contributor] = CONTRIBUTORS;
    expect(getDecoratorPrefix(addCharacter({ memberNumber: ABCLOwner }))).toBe("ი𐑼 ");
    expect(getDecoratorPrefix(addCharacter({ memberNumber: contributor }))).toBe("❀ ");
    expect(getDecoratorPrefix(addCharacter())).toBe("");
    const hidden = addCharacter({ memberNumber: [...CONTRIBUTORS][1], abcl: { Settings: { ShowOwnBadges: false } } });
    expect(getDecoratorPrefix(hidden)).toBe("");
  });

  it("combines all of them in order", () => {
    const [contributor] = CONTRIBUTORS;
    const other = addCharacter({ memberNumber: contributor, pronouns: "SheHer" });
    other.ABCL!.Stats.PuddleSize.value = 10;
    Player.ABCL.Settings.PrefixNamesWithCaregiverTitles = true;
    expect(getABCLNamePrefix(other)).toBe("Mommy 🍼 ❀ ");
  });
});

import { getPronouns, grammar, grammarToInline } from "src/core/tracery";
import { addCharacter, mockRandom, setPronouns, wear, wearDiaper } from "../utils/game";

const KEYS = Object.keys(grammar.entries);
const PRONOUNS: Record<string, [they: string, them: string, their: string, theirs: string, themself: string]> = {
  SheHer: ["she", "her", "her", "hers", "herself"],
  HeHim: ["he", "him", "his", "his", "himself"],
  TheyThem: ["they", "them", "their", "theirs", "themself"],
};

describe.each(Object.keys(PRONOUNS))("with %s pronouns", pronouns => {
  beforeEach(() => {
    setPronouns(Player, pronouns as CharacterPronouns);
    wearDiaper();
  });

  it("knows all forms", () => {
    expect(Object.values(getPronouns(Player))).toEqual(PRONOUNS[pronouns]);
  });

  it.each(KEYS)("every variant of %s can be resolved", key => {
    const other = addCharacter();
    for (const roll of [0, 0.2, 0.4, 0.6, 0.8, 0.999]) {
      mockRandom(roll);
      const text = grammar.flatten(`#${key}#`, false, Player, other);
      expect(text).not.toBeEmpty();
      // Tracery leaves unknown symbols as ((name)).
      expect(text).not.toMatch(/\(\(|\)\)|#|undefined|null/);
    }
  });
});

it("falls back to they/them for unknown pronouns", () => {
  jest.spyOn(Player, "GetPronouns").mockReturnValue("Unknown" as CharacterPronouns);
  expect(getPronouns(Player)["pronoun-they"]).toBe("they");
});

it("supports it/its", () => {
  jest.spyOn(Player, "GetPronouns").mockReturnValue("ItIt" as CharacterPronouns);
  expect(Object.values(getPronouns(Player))).toEqual(["it", "it", "its", "its", "itself"]);
});

it("prefers nicknames for both sides", () => {
  const other = addCharacter({ pronouns: "HeHim" });
  Player.Nickname = "Testy";
  other.Nickname = "Birdy";
  expect(grammar.flatten("#character-name# #opp-name# #opp-pronoun-their#", false, Player, other)).toBe("Testy Birdy his");
});

it("names the underwear", () => {
  for (const group of ["ItemPelvis", "Panties", "SuitLower"] as const) InventoryRemove(Player, group, false);
  const other = addCharacter();
  const undies = () => grammar.flatten("#character-undies#", false, Player, other);
  const panties = wear("Panties1", "Panties");
  expect(undies()).toBe(panties.Asset.Description);
  wearDiaper();
  expect(undies()).toBe("diaper");
  wearDiaper(other);
  expect(grammar.flatten("#opp-undies#", false, Player, other)).toBe("diaper");
});

it("accepts new entries and the if modifier", () => {
  grammar.addEntries({ "test-entry": ["one"] });
  expect(grammar.flatten("#test-entry#")).toBe("one");
  expect(grammar.flatten("#test-entry.if(true)#|#test-entry.if(false)#")).toBe("one|");
  delete grammar.entries["test-entry"];
});

it("turns a record into inline definitions", () => {
  expect(grammarToInline({ a: "1", b: ["2", "3"], c: [] })).toBe("[a:1][b:2][c:]");
});

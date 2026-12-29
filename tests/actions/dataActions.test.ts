import { dataActions } from "src/core/actionBuilder";
import { ACTION_DATA, DataActionId } from "src/core/actions/data";
import { abclPlayer } from "src/core/player/player";
import {
  OTHER,
  addCharacter,
  chatMessages,
  clearSent,
  doActivity,
  expressionOf,
  mockRandom,
  offeredActivities,
  publicMessages,
  receivePacket,
  restrain,
  runCommand,
  sentPackets,
  wear,
  wearDiaper,
  wearPacifier,
} from "../utils/game";

type Case = {
  group: AssetGroupItemName;
  prepare: (character: Character) => void;
  /** Message when acting on oneself. Missing when the action only targets others. */
  self?: string;
  /** Message when Robin does it to the player. Missing when the action only targets oneself. */
  received?: string;
  needsHands: boolean;
};

const makePuddle = (character: Character) => void (character.ABCL!.Stats.PuddleSize.value = 100);
const diaper = (character: Character) => void wearDiaper(character);

const CASES: Record<DataActionId, Case> = {
  diaperFaceRub: { group: "ItemNose", prepare: () => wearDiaper(), received: "Robin rubs their diaper against Tester's face.", needsHands: true },
  diaperFaceSit: { group: "ItemNose", prepare: () => wearDiaper(), received: "Robin sits with their diapered butt on Tester's face.", needsHands: true },
  diaperPatBack: {
    group: "ItemButt",
    prepare: diaper,
    self: "Tester playfully pats their dry diapered butt, enjoying the soft crinkles it makes.",
    received: "Robin gives Tester's diapered butt a playful pat, as the dry diaper crinkles softly.",
    needsHands: true,
  },
  diaperPatFront: {
    group: "ItemVulva",
    prepare: diaper,
    self: "Tester pats the front of their dry diaper playfully, smiling at the soft crinkles.",
    received: "Robin playfully pats the front of Tester's dry diaper, as the padding crinkles softly.",
    needsHands: true,
  },
  diaperPour: {
    group: "ItemPelvis",
    prepare: diaper,
    self: "Tester pours water in their diaper.",
    received: "Robin pours water in Tester's diaper.",
    needsHands: true,
  },
  diaperRubBack: {
    group: "ItemButt",
    prepare: diaper,
    self: "Tester blushes as they rubs their dry diapered butt with both hands, breath hitching at the soft crinkles under their hands.",
    received: "Robin runs their hand over Tester's dry diapered butt, rubbing affectionate circles into the padding.",
    needsHands: true,
  },
  diaperRubFront: {
    group: "ItemVulva",
    prepare: diaper,
    self: "Tester blushes as they rubs circles over the front of their dry diaper, biting their lip as they grinds down into their own hand.",
    received: "Robin rubs up and down Tester's diaper, their fingers pressing into the dry padding over the front and between their legs.",
    needsHands: true,
  },
  diaperSquishBack: {
    group: "ItemButt",
    prepare: diaper,
    self: "Tester gives their dry diapered butt a squeeze, blushing a little as it squishes under their hand.",
    received: "Robin gives Tester's diapered butt a teasing squeeze, smiling as they squishes and kneads the dry padding.",
    needsHands: true,
  },
  diaperSquishFront: {
    group: "ItemVulva",
    prepare: diaper,
    self: "Tester presses into the front of their dry diaper, blushing as they squishes their padding.",
    received: "Robin presses their hand into Tester's diaper, giggling as they squishes the dry padding between their legs.",
    needsHands: true,
  },
  lickPuddle: {
    group: "ItemBoots",
    prepare: makePuddle,
    self: "Tester licks their puddle of pee.",
    received: "Robin licks Tester's puddle of pee.",
    needsHands: false,
  },
  suckPacifier: { group: "ItemMouth", prepare: wearPacifier, self: "pacifier", needsHands: false },
  suckThumb: { group: "ItemMouth", prepare: () => {}, self: "thumb", needsHands: true },
  wipePuddle: {
    group: "ItemBoots",
    prepare: makePuddle,
    self: "Tester wipes their puddle of pee.",
    received: "Robin wipes Tester's puddle of pee.",
    needsHands: true,
  },
};

const ids = Object.keys(CASES) as DataActionId[];
const nameOf = (id: DataActionId) => ACTION_DATA[id].activity.name;
const abcl = () => Player.ABCL;

beforeEach(() => {
  // A roll of 1 never causes an accident; the accident tests below choose their own.
  mockRandom(0.999);
});

describe.each(ids.filter(id => CASES[id].self))("%s on oneself", id => {
  const { group, prepare, self } = CASES[id];

  it("is performed directly", () => {
    prepare(Player);
    doActivity(nameOf(id), group);
    expect(publicMessages()).toEqual([expect.stringContaining(self!)]);
    expect(sentPackets().filter(packet => packet.type === ACTION_DATA[id].tag)).toBeEmpty();
  });

  it("tells nobody else when the message category is hidden", () => {
    prepare(Player);
    for (const key of Object.keys(abcl().Settings.VisibleMessages)) abcl().Settings.VisibleMessages[key as keyof ModSettings["VisibleMessages"]] = false;
    doActivity(nameOf(id), group);
    expect(publicMessages()).toBeEmpty();
    expect(chatMessages()[0]).toStartWith("(local) Tester");
  });
});

describe.each(ids.filter(id => CASES[id].received))("%s on someone else", id => {
  const { group, prepare, received } = CASES[id];

  it("only asks the other player's client to perform it", () => {
    const other = addCharacter();
    prepare(other);
    doActivity(nameOf(id), group, other);
    expect(sentPackets()).toEqual([{ type: ACTION_DATA[id].tag, data: undefined, target: OTHER }]);
  });

  it("is performed by the client that receives the request", () => {
    addCharacter();
    prepare(Player);
    receivePacket(ACTION_DATA[id].tag);
    expect(publicMessages()).toEqual([received]);
  });

  it("is not offered for players without ABCL", () => {
    const other = addCharacter({ abcl: false });
    wearDiaper(other);
    wearDiaper();
    const offered = offeredActivities(group, other);
    expect(offered, "the game's own activities stay available").not.toBeEmpty();
    expect(offered).not.toContain(nameOf(id));
  });
});

describe.each(ids)("%s requirements", id => {
  const { group, prepare, self, needsHands } = CASES[id];
  const target = () => (self ? Player : addCharacter());

  it(`${needsHands ? "needs" : "does not need"} free hands`, () => {
    const character = target();
    prepare(character);
    expect(offeredActivities(group, character)).toContain(nameOf(id));
    restrain();
    if (needsHands) expect(offeredActivities(group, character)).not.toContain(nameOf(id));
    else expect(offeredActivities(group, character)).toContain(nameOf(id));
  });

  // Sucking the thumb needs nothing but a free hand and mouth.
  if (id !== "suckThumb") {
    it("is not offered when its item or puddle is missing", () => {
      const offered = offeredActivities(group, target());
      expect(offered, "the game's own activities stay available").not.toBeEmpty();
      expect(offered).not.toContain(nameOf(id));
    });
  }
});

it("the thumb needs a free mouth", () => {
  wear("BallGag", "ItemMouth");
  expect(offeredActivities("ItemMouth")).not.toContain("Suck Thumb");
});

describe("effects", () => {
  const perform = (id: DataActionId) => {
    addCharacter();
    receivePacket(ACTION_DATA[id].tag);
  };

  it.each([
    ["diaperFaceRub", 0.02],
    ["diaperFaceSit", 0.03],
    ["suckPacifier", 0.01],
    ["suckThumb", 0.01],
  ] as const)("%s adds %d mental regression, scaled by the modifier", (id, amount) => {
    perform(id);
    expect(abcl().Stats.MentalRegression.value).toBeCloseTo(amount);
    abcl().Stats.MentalRegression.value = 0;
    abcl().Settings.MentalRegressionModifier = "Fastest";
    perform(id);
    expect(abcl().Stats.MentalRegression.value).toBeCloseTo(amount * 3);
  });

  it("diaperPour wets the diaper", () => {
    wearDiaper();
    perform("diaperPour");
    expect(abcl().Stats.Wetness.value).toBe(500);
  });

  it("lickPuddle shrinks the puddle, wipePuddle removes it", () => {
    abcl().Stats.PuddleSize.value = 120;
    perform("lickPuddle");
    expect(abcl().Stats.PuddleSize.value).toBe(70);
    perform("wipePuddle");
    expect(abcl().Stats.PuddleSize.value).toBe(0);
  });

  it.each([
    ["diaperFaceRub", 8, "ItemVulva"],
    ["diaperFaceSit", 8, "ItemNose"],
    ["diaperPatBack", 1, "ItemButt"],
    ["diaperPatFront", 1, "ItemVulva"],
    ["diaperRubBack", 5, "ItemButt"],
    ["diaperRubFront", 10, "ItemVulva"],
  ] as const)("%s arouses by %d on %s", (id, amount, zone) => {
    const effect = jest.spyOn(window, "ActivityEffectFlat").mockImplementation(() => {});
    perform(id);
    expect(effect).toHaveBeenCalledExactlyOnceWith(expect.anything(), Player, amount, zone, 1);
  });

  it.each([
    ["diaperFaceRub", 12, "ItemVulva"],
    ["diaperFaceSit", 5, "ItemButt"],
  ] as const)("%s also arouses the one who does it", (id, amount, zone) => {
    const effect = jest.spyOn(window, "ActivityEffectFlat").mockImplementation(() => {});
    dataActions[id].request(addCharacter());
    expect(effect).toHaveBeenCalledExactlyOnceWith(Player, Player, amount, zone, 1);
  });

  it.each([
    ["diaperRubFront", "attemptWetting"],
    ["diaperRubBack", "attemptSoiling"],
  ] as const)("%s may cause an accident when incontinent", (id, attempt) => {
    const accident = jest.spyOn(abclPlayer, attempt).mockImplementation(() => {});
    abcl().Stats.Incontinence.value = 0.5;
    mockRandom(0.5);
    perform(id);
    expect(accident).not.toHaveBeenCalled();
    mockRandom(0.49);
    perform(id);
    expect(accident).toHaveBeenCalledOnce();
  });

  it.each([
    ["diaperFaceRub", { Blush: "Medium", Eyebrows: "Soft", Eyes: "Dizzy" }],
    ["diaperFaceSit", { Blush: "ShortBreath", Eyebrows: "Soft", Eyes: "Dizzy" }],
    ["diaperPour", { Blush: "Low", Eyebrows: "Soft", Eyes: "Daydream" }],
    ["lickPuddle", { Fluids: "DroolLow" }],
    ["suckPacifier", { Mouth: "Happy" }],
    ["suckThumb", { Mouth: "Happy" }],
  ] as const)("%s changes the expression only when enabled", (id, expressions) => {
    const current = () => Object.fromEntries(Object.keys(expressions).map(group => [group, expressionOf(group as AssetGroupName)]));
    const before = current();
    perform(id);
    expect(current()).toEqual(before);
    abcl().Settings.ExpressionsByActivities = true;
    perform(id);
    expect(current()).toEqual(expressions);
  });

  it("describes a wet diaper", () => {
    wearDiaper();
    abcl().Stats.Wetness.value = 1000;
    perform("diaperPatBack");
    expect(publicMessages()[0]).toMatch(/as the (?!dry)\S+ diaper sloshes softly\.$/);
  });
});

describe("commands", () => {
  it.each(["suck-pacifier", "suck-thumb", "lick-puddle", "wipe-puddle"])("/%s acts on oneself", command => {
    wearPacifier();
    if (command === "suck-thumb") InventoryRemove(Player, "ItemMouth");
    makePuddle(Player);
    runCommand(command);
    expect(publicMessages()).toHaveLength(1);
  });

  it.each(["lick-puddle", "wipe-puddle"])("/%s can target someone by name or number", command => {
    makePuddle(addCharacter());
    for (const target of ["robin", String(OTHER)]) {
      clearSent();
      runCommand(command, target);
      expect(sentPackets()).toEqual([{ type: command, data: undefined, target: OTHER }]);
    }
  });

  it("explains why it does not work", () => {
    runCommand("lick-puddle");
    runCommand("suck-pacifier");
    restrain();
    runCommand("suck-thumb");
    expect(chatMessages()).toEqual(["(local) They have no puddle.", "(local) They are not wearing a pacifier.", "(local) You are restrained."]);
    expect(sentPackets()).toBeEmpty();
  });
});

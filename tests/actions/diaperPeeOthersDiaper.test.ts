import {
  OTHER,
  addCharacter,
  doActivity,
  expressionOf,
  offeredActivities,
  publicMessages,
  receivePacket,
  restrain,
  sentPackets,
  wearDiaper,
} from "../utils/game";

const NAME = "Pees in Diaper";
let other: Character;
beforeEach(() => {
  other = addCharacter();
  wearDiaper(other);
  Player.ABCL.Stats.Bladder.value = 200;
});

it("sends the volume to the other player", () => {
  doActivity(NAME, "ItemPelvis", other);
  expect(sentPackets()).toEqual([{ type: "diaper-pee-others-diaper", data: { volume: 200 }, target: OTHER }]);
});

it("empties the bladder of the one who does it", () => {
  doActivity(NAME, "ItemPelvis", other);
  expect(Player.ABCL.Stats.Bladder.value).toBe(0);
});

it("wets the diaper of the player who receives it", () => {
  wearDiaper();
  Player.ABCL.Settings.ExpressionsByActivities = true;
  receivePacket("diaper-pee-others-diaper", { volume: 150 });
  expect(Player.ABCL.Stats.Wetness.value).toBe(150);
  expect(publicMessages()).toEqual(["Robin tugs Tester's diaper waistband and pees inside."]);
  expect([expressionOf("Blush"), expressionOf("Eyebrows"), expressionOf("Eyes")]).toEqual(["Low", "Soft", "Surprised"]);
});

it("is only offered on others, with something in the bladder and free hands", () => {
  wearDiaper();
  expect(offeredActivities("ItemPelvis")).not.toContain(NAME);
  expect(offeredActivities("ItemPelvis", other)).toContain(NAME);
  Player.ABCL.Stats.Bladder.value = 0;
  expect(offeredActivities("ItemPelvis", other)).not.toContain(NAME);
  Player.ABCL.Stats.Bladder.value = 200;
  restrain();
  expect(offeredActivities("ItemPelvis", other)).not.toContain(NAME);
});

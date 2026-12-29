import { addCharacter, chatMessages, doActivity, mockRandom, offeredActivities, publicMessages, restrain, runCommand, wearDiaper } from "../utils/game";

const panel = () => document.querySelector<HTMLElement>("#ABCL-stats")!;
const isOpen = () => !panel().classList.contains("ABCL-hidden");

beforeEach(() => {
  panel().classList.add("ABCL-hidden");
  mockRandom(0.75);
});

it("opens the stats of the checked player", async () => {
  const other = addCharacter();
  expect(isOpen()).toBeFalse();
  doActivity("Check Diaper", "ItemPelvis", other);
  await jest.advanceTimersByTimeAsync(250);
  expect(isOpen()).toBeTrue();
});

it.each([
  [true, "Tester checks their diaper.", "Tester checks Robin's diaper."],
  [false, "Tester checks their clothes for any accidents.", "Tester checks Robin's clothes for any accidents."],
])("announces it (diapered: %s)", (diapered, self, others) => {
  const other = addCharacter();
  if (diapered) [Player, other].forEach(character => wearDiaper(character));
  doActivity("Check Diaper", "ItemPelvis");
  runCommand("check-diaper", "robin");
  expect(publicMessages()).toEqual([self, others]);
});

it("usually goes unnoticed", () => {
  mockRandom(0.74);
  doActivity("Check Diaper", "ItemPelvis");
  expect(isOpen()).toBeTrue();
  expect(publicMessages()).toBeEmpty();
});

it("respects the restraint setting", () => {
  restrain();
  Player.ABCL.Settings.CanCheckDiaperWithRestraints = false;
  expect(offeredActivities("ItemPelvis")).not.toContain("Check Diaper");
  runCommand("check-diaper");
  expect(chatMessages()).toEqual(["(local) You are restrained."]);
  expect(isOpen()).toBeFalse();
});

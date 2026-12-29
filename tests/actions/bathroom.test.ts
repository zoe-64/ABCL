import { abclPlayer } from "src/core/player/player";
import { chatMessages, doActivity, expressionOf, mockRandom, offeredActivities, publicMessages, restrain, runCommand, wear, wearDiaper } from "../utils/game";

const { stats } = abclPlayer;
const settings = () => Player.ABCL.Settings;
const fill = (fullness: number) => void (stats.BladderFullness = stats.BowelFullness = fullness);

/** The last public message, without the status messages that only the player sees. */
const announced = () => publicMessages().at(-1);

describe("potty", () => {
  const use = () => runCommand("use-potty");
  beforeEach(() => {
    wear("Potty", "ItemDevices");
    fill(0.7);
  });

  it("is only offered with a potty", () => {
    expect(offeredActivities("ItemButt")).toContain("Sit and Use Potty");
    InventoryRemove(Player, "ItemDevices");
    expect(offeredActivities("ItemButt")).not.toContain("Sit and Use Potty");
    use();
    expect(chatMessages().at(-1)).toBe("(local) You don't have a potty to use!");
    expect(stats.BladderFullness).toBeCloseTo(0.7);
  });

  it("does not work when it is too early", () => {
    fill(0.2);
    use();
    expect(announced()).toBe("Tester tries to use the potty but can't seem to get anything out.");
    expect(stats.BladderFullness).toBeCloseTo(0.2);
  });

  it("is embarrassing at low regression", () => {
    settings().ExpressionsByActivities = true;
    stats.Incontinence = 0.5;
    doActivity("Sit and Use Potty", "ItemButt");
    expect(announced()).toBe("Tester sits down and uses the potty and feels embarrassed but is relieved.");
    expect([stats.BladderValue, stats.BowelValue]).toEqual([0, 0]);
    expect(stats.MentalRegression).toBeCloseTo(0.04);
    expect(stats.Incontinence).toBeCloseTo(0.48);
    expect([expressionOf("Blush"), expressionOf("Mouth")]).toEqual(["Low", "Happy"]);
  });

  it("is something to be proud of at higher regression", () => {
    stats.MentalRegression = 0.5;
    use();
    expect(announced()).toBe("Tester sits down and uses the potty and feels proud and feels relieved.");
    expect(stats.MentalRegression).toBeCloseTo(0.48);
  });

  it("gives no relief when it was not urgent, or at very high regression", () => {
    fill(0.4);
    use();
    expect(announced()).toEndWith("feels embarrassed.");
    fill(0.9);
    stats.MentalRegression = 0.95;
    stats.Incontinence = 0.5;
    use();
    expect(announced()).toEndWith("feels proud.");
    expect(stats.Incontinence).toBe(0.5);
  });

  it("ends in the diaper unless using it with a diaper is allowed", () => {
    wearDiaper();
    use();
    expect(stats.WetnessValue).toBePositive();
    expect(stats.SoilinessValue).toBePositive();
    abclPlayer.changeDiaper(Player);

    fill(0.7);
    settings().CanUseBathroomWithDiaper = true;
    use();
    expect(announced()).toStartWith("Tester pulls their diaper down, sits on the potty and uses it");
    expect(stats.WetnessValue).toBe(0);
  });

  it("ends in the diaper when it is locked or the potty is forbidden", () => {
    wearDiaper();
    settings().CanUseBathroomWithDiaper = true;
    InventoryLock(Player, "ItemPelvis", "ExclusivePadlock", null, false);
    use();
    expect(stats.WetnessValue).toBePositive();

    InventoryRemove(Player, "ItemPelvis");
    fill(0.7);
    settings().CanUsePotty = false;
    use();
    expect(stats.PuddleSize).toBePositive();
  });
});

describe("toilet", () => {
  const use = () => runCommand("use-toilet");
  beforeEach(() => fill(0.7));

  it("relieves and lowers incontinence and regression", () => {
    stats.MentalRegression = 0.2;
    stats.Incontinence = 0.5;
    doActivity("Sit and Use Toilet", "ItemButt");
    expect(announced()).toBe("Tester sits down and uses the toilet and feels relieved.");
    expect([stats.BladderValue, stats.BowelValue]).toEqual([0, 0]);
    expect(stats.MentalRegression).toBeCloseTo(0.18);
    expect(stats.Incontinence).toBeCloseTo(0.48);
  });

  it("gives no bonus when it was not urgent", () => {
    fill(0.4);
    use();
    expect(announced()).toBe("Tester sits down and uses the toilet.");
  });

  it("does not work when it is too early", () => {
    fill(0.2);
    use();
    expect(chatMessages().at(-1)).toBe("(local) You try to use the toilet but you can't seem to get anything out.");
    expect(publicMessages()).toBeEmpty();
  });

  it("cannot be used at high regression", () => {
    settings().ExpressionsByActivities = true;
    stats.MentalRegression = 0.3;
    expect(offeredActivities("ItemButt")).not.toContain("Sit and Use Toilet");
    use();
    expect(chatMessages().at(-1)).toContain("You feel uncomfortable");
    expect(expressionOf("Eyes")).toBe("Dizzy");
    expect(stats.BladderFullness).toBeCloseTo(0.7);
  });

  it("ends in the diaper unless using it with a diaper is allowed", () => {
    wearDiaper();
    use();
    expect(stats.WetnessValue).toBePositive();
    abclPlayer.changeDiaper(Player);

    fill(0.7);
    settings().CanUseBathroomWithDiaper = true;
    use();
    expect(announced()).toStartWith("Tester pulls their diaper down, sits on the toilet and uses it");
    expect(stats.WetnessValue).toBe(0);
  });

  it("ends in the clothes when forbidden", () => {
    settings().CanUseToilet = false;
    expect(offeredActivities("ItemButt")).toContain("Sit and Use Toilet");
    use();
    expect(stats.PuddleSize).toBePositive();
  });

  it("is blocked by a locked diaper or restraints", () => {
    wearDiaper();
    settings().CanUseBathroomWithDiaper = true;
    restrain();
    expect(offeredActivities("ItemButt")).not.toContain("Sit and Use Toilet");
    use();
    InventoryRemove(Player, "ItemArms");
    InventoryLock(Player, "ItemPelvis", "ExclusivePadlock", null, false);
    expect(offeredActivities("ItemButt")).not.toContain("Sit and Use Toilet");
    use();
    expect(chatMessages().filter(message => message.includes("You can't use the toilet while your diaper is locked."))).toHaveLength(2);
    expect(stats.BladderFullness).toBeCloseTo(0.7);
  });
});

describe.each([
  ["Pee", "pee", "BladderFullness", "WetnessValue"],
  ["Poop", "poop", "BowelFullness", "SoilinessValue"],
] as const)("%s", (activity, command, fullness, result) => {
  it("lets go on purpose, by activity and by command", () => {
    mockRandom(0.5);
    wearDiaper();
    for (const run of [() => doActivity(activity, "ItemPelvis"), () => runCommand(command)]) {
      stats[fullness] = 0.7;
      stats[result] = 0;
      run();
      expect(stats[fullness]).toBe(0);
      expect(stats[result]).toBePositive();
    }
  });
});

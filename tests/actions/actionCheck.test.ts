import { CHECKS } from "src/core/actionCheck";
import { addCharacter, restrain, wear, wearDiaper, wearPacifier } from "../utils/game";

const abcl = () => Player.ABCL;

/** Result of a check: true, or the message the player gets to see. */
const check = (name: keyof typeof CHECKS, character: Character = Player) => {
  const result = CHECKS[name](character);
  return result.isOk() || result.toMessage();
};

it("isABCL needs the other player to use ABCL", () => {
  expect(check("isABCL")).toBeTrue();
  expect(check("isABCL", addCharacter({ abcl: false }))).toBe("They are not an ABCL player.");
});

it("isDiapered looks at the target, isSelfDiapered at the player", () => {
  const other = addCharacter();
  wearDiaper();
  expect(check("isDiapered", other)).toBe("They are not diapered.");
  expect(check("isSelfDiapered", other)).toBeTrue();
  InventoryRemove(Player, "ItemPelvis");
  wearDiaper(other);
  expect(check("isDiapered", other)).toBeTrue();
  expect(check("isSelfDiapered", other)).toBe("You are not diapered.");
});

it("isDiaperLocked fails for a locked diaper", () => {
  wearDiaper();
  expect(check("isDiaperLocked")).toBeTrue();
  InventoryLock(Player, "ItemPelvis", "ExclusivePadlock", null, false);
  expect(check("isDiaperLocked")).toBe("Their diaper is locked.");
});

describe("isRestrained", () => {
  it("looks at the player, not at the target", () => {
    const other = addCharacter();
    restrain(other);
    expect(check("isRestrained", other)).toBeTrue();
    restrain();
    expect(check("isRestrained", other)).toBe("You are restrained.");
  });

  it("is lifted on a bed, but only for acting on oneself", () => {
    restrain();
    expect(check("isRestrained")).toBe("You are restrained.");
    wear("ChangingTable", "ItemDevices");
    expect(check("isRestrained")).toBeTrue();
    expect(check("isRestrained", addCharacter())).toBe("You are restrained.");
  });
});

it("canCheckDiaper follows the restraint setting", () => {
  restrain();
  expect(check("canCheckDiaper")).toBeTrue();
  abcl().Settings.CanCheckDiaperWithRestraints = false;
  expect(check("canCheckDiaper")).toBe("You are restrained.");
});

it.each(["Crib", "BondageBench", "MedicalBed", "ChangingTable", "Bed"])("isOnFlatSurface accepts a %s", device => {
  expect(check("isOnFlatSurface")).toBe("They are not on a changing table or a flat surface.");
  wear(device, "ItemDevices");
  expect(check("isOnFlatSurface")).toBeTrue();
});

it("bladderIsntEmpty needs 15%", () => {
  const { Bladder } = abcl().Stats;
  Bladder.value = Bladder.size * 0.14;
  expect(check("bladderIsntEmpty")).toBe("Your bladder is empty.");
  Bladder.value = Bladder.size * 0.15;
  expect(check("bladderIsntEmpty")).toBeTrue();
});

it("hasPuddle needs a puddle", () => {
  expect(check("hasPuddle")).toBe("They have no puddle.");
  expect(check("hasPuddle", addCharacter({ abcl: false }))).toBe("They have no puddle.");
  abcl().Stats.PuddleSize.value = 1;
  expect(check("hasPuddle")).toBeTrue();
});

it("hasPacifier and isMouthNotBlocked look at the mouth", () => {
  expect(check("hasPacifier")).toBe("They are not wearing a pacifier.");
  expect(check("isMouthNotBlocked")).toBeTrue();
  wearPacifier();
  expect(check("hasPacifier")).toBeTrue();
  wear("BallGag", "ItemMouth");
  expect(check("isMouthNotBlocked")).toBe("Your mouth is blocked.");
});

it("canPauseStats is taken away by the permission", () => {
  expect(check("canPauseStats")).toBeTrue();
  abcl().SettingPermissions.PauseStats = true;
  expect(check("canPauseStats")).toBe("Your parent(s) don't allow you to pause your stats");
});

it("hasPotty needs a potty", () => {
  expect(check("hasPotty")).toBe("You don't have a potty to use!");
  wear("Potty", "ItemDevices");
  expect(check("hasPotty")).toBeTrue();
});

it("isMentalRegressionTooHighSelf limits the toilet to 30%", () => {
  abcl().Stats.MentalRegression.value = 0.29;
  expect(check("isMentalRegressionTooHighSelf")).toBeTrue();
  abcl().Stats.MentalRegression.value = 0.3;
  expect(check("isMentalRegressionTooHighSelf")).toBe("Your mental regression is too high to use the toilet.");
});

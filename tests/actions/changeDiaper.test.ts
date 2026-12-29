import { changeDiaperRequest } from "src/core/actions/changeDiaper";
import {
  OTHER,
  addCharacter,
  chatMessages,
  clickButton,
  doActivity,
  offeredActivities,
  publicMessages,
  receivePacket,
  restrain,
  runCommand,
  runGame,
  sentPackets,
  toasts,
  wear,
  wearDiaper,
} from "../utils/game";

const abcl = () => Player.ABCL;
const replies = () => sentPackets().filter(packet => packet.type.startsWith("changeDiaper"));
const isClean = () => abcl().Stats.Wetness.value + abcl().Stats.Soiliness.value === 0;

beforeEach(() => {
  wearDiaper();
  abcl().Stats.Wetness.value = 100;
  abcl().Stats.Soiliness.value = 100;
});

describe("changing oneself", () => {
  it("works on a flat surface", () => {
    expect(offeredActivities("ItemPelvis")).not.toContain("Change Diaper");
    wear("ChangingTable", "ItemDevices");
    doActivity("Change Diaper", "ItemPelvis");
    expect(isClean()).toBeTrue();
    expect(publicMessages()).toHaveLength(1);
  });

  it("can be forbidden", () => {
    abcl().Settings.CanChangeSelf = false;
    changeDiaperRequest(Player);
    expect(isClean()).toBeFalse();
    expect(publicMessages()).toHaveLength(1);
  });

  it("works by command, with an explanation when it does not", () => {
    runCommand("change-diaper");
    expect(chatMessages()).toEqual(["(local) They are not on a changing table or a flat surface."]);
    expect(isClean()).toBeFalse();
    wear("BondageBench", "ItemDevices");
    runCommand("change-diaper");
    expect(isClean()).toBeTrue();
  });

  it("needs an unlocked diaper", () => {
    wear("ChangingTable", "ItemDevices");
    InventoryLock(Player, "ItemPelvis", "ExclusivePadlock", null, false);
    runCommand("change-diaper");
    expect(chatMessages()).toEqual(["(local) Their diaper is locked."]);
  });

  // The game counts lying in a crib as being restrained, even with free hands. Only the changing table is exempt.
  it("is possible while restrained on a changing table, but not in a crib", () => {
    wear("Crib", "ItemDevices");
    runCommand("change-diaper");
    expect(chatMessages()).toEqual(["(local) You are restrained"]);
    wear("ChangingTable", "ItemDevices");
    restrain();
    runCommand("change-diaper");
    expect(isClean()).toBeTrue();
  });
});

describe("changing someone else", () => {
  it("asks their client", () => {
    const other = addCharacter();
    wearDiaper(other);
    wear("ChangingTable", "ItemDevices", other);
    doActivity("Change Diaper", "ItemPelvis", other);
    runCommand("change-diaper", "robin");
    expect(replies()).toEqual([
      { type: "changeDiaper-pending", data: {}, target: OTHER },
      { type: "changeDiaper-pending", data: {}, target: OTHER },
    ]);
    expect(isClean(), "the player's own diaper is not affected").toBeFalse();
  });

  it("can be forced", () => {
    changeDiaperRequest(addCharacter(), true);
    expect(replies()).toEqual([{ type: "changeDiaper-pending", data: { force: true }, target: OTHER }]);
  });

  it("can be forbidden", () => {
    abcl().Settings.CanChangeDiapers = false;
    changeDiaperRequest(addCharacter());
    expect(replies()).toBeEmpty();
    expect(publicMessages()).toHaveLength(1);
  });

  it.each(["accepted", "rejected"])("shows that it was %s", answer => {
    addCharacter();
    receivePacket(`changeDiaper-${answer}`);
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]!.textContent).toContain(`Robin ${answer} your change diaper request.`);
  });
});

describe("being changed by someone else", () => {
  beforeEach(() => void addCharacter());

  it("is accepted right away when set to Allow", () => {
    abcl().Settings.OnDiaperChange = "Allow";
    receivePacket("changeDiaper-pending", {});
    expect(isClean()).toBeTrue();
    expect(publicMessages()[0]).toContain("Robin");
    expect(replies()).toEqual([{ type: "changeDiaper-accepted", data: undefined, target: OTHER }]);
  });

  it("is rejected right away when set to Deny", () => {
    abcl().Settings.OnDiaperChange = "Deny";
    receivePacket("changeDiaper-pending", {});
    expect(isClean()).toBeFalse();
    expect(replies()).toEqual([{ type: "changeDiaper-rejected", data: undefined, target: OTHER }]);
  });

  it("happens without an answer when forced", () => {
    abcl().Settings.OnDiaperChange = "Deny";
    receivePacket("changeDiaper-pending", { force: true });
    expect(isClean()).toBeTrue();
    expect(replies()).toBeEmpty();
  });

  describe("when set to Ask", () => {
    beforeEach(() => {
      receivePacket("changeDiaper-pending", {});
      expect(toasts()).toHaveLength(1);
      expect(replies()).toBeEmpty();
    });

    it("is accepted with Yes", () => {
      clickButton("Yes", toasts()[0]);
      runGame(20_000);
      expect(isClean()).toBeTrue();
      expect(replies().map(({ type }) => type)).toEqual(["changeDiaper-accepted"]);
    });

    it("is rejected once with No", () => {
      clickButton("No", toasts()[0]);
      runGame(20_000);
      expect(isClean()).toBeFalse();
      expect(replies().map(({ type }) => type)).toEqual(["changeDiaper-rejected"]);
    });

    it("is rejected when ignored", () => {
      runGame(20_000);
      expect(isClean()).toBeFalse();
      expect(replies().map(({ type }) => type)).toEqual(["changeDiaper-rejected"]);
    });
  });
});

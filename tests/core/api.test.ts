import { ABCLOwner } from "src/constants";
import { LittlishAPIWrapper } from "src/core/api";
import { loadOrGenerateData } from "src/core/settings";
import { addCharacter, createData, littlishClub, publicMessages, sentPackets, wear, wearDiaper } from "../utils/game";

const api = () => (window as any).ABCL;

describe("window.ABCL", () => {
  it("offers its functions to other mods", () => {
    expect(api()).toMatchObject({
      version: modVersion,
      isABCLPlayer: expect.any(Function),
      inModSubscreen: expect.any(Function),
      wet: expect.any(Function),
      soil: expect.any(Function),
    });
    for (const [name, value] of Object.entries(api().raw)) expect(["function", "object"], name).toContain(typeof value);
  });

  it("reads the current stats", () => {
    Player.ABCL.Stats.Wetness.value = 12;
    expect(api().stats.WetnessValue).toBe(12);
  });

  it("changes, checks and uses the bathroom", () => {
    wearDiaper();
    Player.ABCL.Stats.Wetness.value = 100;
    api().actions.changeDiaper(Player);
    expect(Player.ABCL.Stats.Wetness.value).toBe(0);
    document.querySelector("#ABCL-stats")!.classList.add("ABCL-hidden");
    api().actions.checkDiaper(Player);
    expect(document.querySelector("#ABCL-stats")!.classList.contains("ABCL-hidden")).toBeFalse();

    InventoryRemove(Player, "ItemPelvis");
    for (const use of ["useToilet", "usePotty"]) {
      api().stats.BladderFullness = 0.7;
      api().actions[use]();
      expect(api().stats.BladderFullness, use).toBe(0);
    }
  });

  it("sends custom messages", () => {
    api().actions.sendABCLmessage("hi", true);
    expect(sentPackets()).toEqual([{ type: "onABCLMessage", data: { message: "hi", local: true }, target: Player.MemberNumber }]);
  });

  it("always reads the current settings", async () => {
    const data = createData({ Settings: { PauseStats: true } });
    Player.ExtensionSettings.ABCL = LZString.compressToBase64(JSON.stringify(data));
    await loadOrGenerateData();
    expect(api().settings).toBe(Player.ABCL.Settings);
    expect(api().settings.PauseStats).toBe(true);
  });

  it.each(["canUseToilet", "canUsePotty", "canChangeDiaper", "canCheckDiaper"])("%s is true when it is possible", getter => {
    wearDiaper();
    wear(getter === "canUsePotty" ? "Potty" : "ChangingTable", "ItemDevices");
    if (getter === "canUseToilet") {
      InventoryRemove(Player, "ItemDevices");
      InventoryRemove(Player, "ItemPelvis");
    }
    expect(api().actions[getter]).toBeTrue();
  });

  it.each([
    "diaperFaceRub",
    "diaperFaceSit",
    "diaperPatBack",
    "diaperPatFront",
    "diaperPeeOthersDiaper",
    "diaperPour",
    "diaperRubBack",
    "diaperRubFront",
    "diaperSquishBack",
    "diaperSquishFront",
    "wipePuddle",
    "lickPuddle",
  ])("%s performs the action", name => {
    wearDiaper();
    Player.ABCL.Stats.PuddleSize.value = 100;
    api().actions[name]();
    for (const { type, data } of sentPackets())
      ChatRoomMessage({ Sender: Player.MemberNumber, Type: "Hidden", Content: "ABCLMsg", Dictionary: [{ type, data }] } as any);
    expect(publicMessages()).toHaveLength(1);
  });
});

describe("Littlish Club", () => {
  const relations = ["isCaregiverOf", "isMommyOf"] as const;

  it("is optional", () => {
    const other = addCharacter();
    expect(LittlishAPIWrapper.inModSubscreen()).toBeFalse();
    expect(LittlishAPIWrapper.hasAccessRightTo(other, Player, "x")).toBeFalse();
    expect(LittlishAPIWrapper.getMommyOf(Player)).toBeNull();
    expect(LittlishAPIWrapper.getCaregiversOf(Player)).toBeEmpty();
    for (const relation of relations) expect(LittlishAPIWrapper[relation](other, Player)).toBeFalse();
  });

  it("is asked when installed", () => {
    const other = addCharacter();
    const yes = () => true;
    littlishClub({
      inModSubscreen: yes,
      hasAccessRightTo: yes,
      isCaregiverOf: yes,
      isMommyOf: yes,
      getMommyOf: () => ({ name: "Robin", id: 1 }),
      getCaregiversOf: () => [1],
    });
    expect(LittlishAPIWrapper.inModSubscreen()).toBeTrue();
    expect(LittlishAPIWrapper.hasAccessRightTo(other, Player, "x")).toBeTrue();
    expect(LittlishAPIWrapper.getMommyOf(Player)).toEqual({ name: "Robin", id: 1 });
    expect(LittlishAPIWrapper.getCaregiversOf(Player)).toEqual([1]);
    for (const relation of relations) {
      expect(LittlishAPIWrapper[relation](other, Player)).toBeTrue();
      expect(LittlishAPIWrapper[relation](Player, Player), "nobody is their own caregiver").toBeFalse();
    }
  });

  it("always trusts admins", () => {
    const admin = addCharacter({ memberNumber: ABCLOwner });
    expect(LittlishAPIWrapper.hasAccessRightTo(admin, Player, "x")).toBeTrue();
    for (const relation of relations) expect(LittlishAPIWrapper[relation](admin, Player)).toBeTrue();
  });
});

import { cloneDeep } from "lodash-es";
import { ABCLOwner } from "src/constants";
import { clearData, defaultSettingPermissions, defaultSettings, defaultStats, loadOrGenerateData, syncData, updateData } from "src/core/settings";
import { ME, clickButton, createData, sentEvents, toasts } from "../utils/game";

const store = (data: unknown) => void (Player.ExtensionSettings.ABCL = LZString.compressToBase64(JSON.stringify(data)));
const stored = () => JSON.parse(LZString.decompressFromBase64(Player.ExtensionSettings.ABCL as string)!);

const pristine = cloneDeep({
  defaultSettings: createData().Settings,
  defaultStats: createData().Stats,
  defaultSettingPermissions: createData().SettingPermissions,
});

describe("loading", () => {
  it("starts new players with the defaults", async () => {
    await loadOrGenerateData();
    expect(Player.ABCL).toMatchObject({ Settings: pristine.defaultSettings, Stats: pristine.defaultStats, Version: modVersion });
  });

  it("has a permission for every setting", () => {
    const { VisibleMessages, ...settings } = pristine.defaultSettings;
    for (const key of [...Object.keys(settings), ...Object.keys(VisibleMessages)]) expect(pristine.defaultSettingPermissions, key).toHaveProperty(key, false);
  });

  it("restores what was saved", async () => {
    const data = createData({ Settings: { PauseStats: true, PeeMetabolism: "Fast" }, SettingPermissions: { PauseStats: true } });
    data.Settings.VisibleMessages.wetDiaper = false;
    data.Stats.Incontinence.value = 0.4;
    Player.ABCL = data;
    syncData();
    syncData.flush();
    await loadOrGenerateData();
    expect(Player.ABCL).not.toBe(data);
    expect(Player.ABCL).toMatchObject({ Settings: data.Settings, Stats: data.Stats, SettingPermissions: data.SettingPermissions });
  });

  it("fills settings that are missing in older data", async () => {
    store({ Settings: { PauseStats: true }, Stats: {}, SettingPermissions: {}, Version: modVersion, LastVersion: modVersion });
    await loadOrGenerateData();
    expect(Player.ABCL.Settings).toEqual({ ...pristine.defaultSettings, PauseStats: true });
  });

  it("starts over after the data was cleared", async () => {
    store(createData({ Settings: { PauseStats: true } }));
    clearData();
    await loadOrGenerateData();
    expect(Player.ABCL.Settings.PauseStats).toBeFalse();
  });

  it("leaves the defaults alone", async () => {
    store(createData({ Settings: { PauseStats: true } }));
    await loadOrGenerateData();
    expect(defaultSettings.PauseStats).toBeFalse();
    expect(defaultStats).toEqual(pristine.defaultStats);
    expect(defaultSettingPermissions).toEqual(pristine.defaultSettingPermissions);
  });

  it("falls back to the defaults for corrupt data", async () => {
    Player.ExtensionSettings.ABCL = LZString.compressToBase64("{ broken");
    await loadOrGenerateData();
    expect(Player.ABCL.Settings).toEqual(pristine.defaultSettings);
  });
});

describe("migrating from 2.0.0", () => {
  const old = (settings: Record<string, unknown>) => ({
    ModVersion: "2.0.0",
    Settings: { Metabolism: "Fast", DisableWetting: false, PauseStats: { value: true }, CaregiverIDs: { value: [1] }, ...settings },
    Stats: {},
    SettingPermissions: {},
  });

  it("unwraps the values and splits the metabolism", async () => {
    store(old({}));
    await loadOrGenerateData();
    expect(Player.ABCL.Settings).toMatchObject({ PauseStats: true, PeeMetabolism: "Fast", PoopMetabolism: "Fast" });
    expect(Player.ABCL.Settings).not.toContainAnyKeys(["Metabolism", "DisableWetting", "CaregiverIDs"]);
  });

  it("keeps wetting disabled", async () => {
    store(old({ DisableWetting: true }));
    await loadOrGenerateData();
    expect(Player.ABCL.Settings).toMatchObject({ PeeMetabolism: "Disabled", PoopMetabolism: "Disabled" });
  });
});

it("applies the custom rules of one specific player", async () => {
  Player.MemberNumber = 198473;
  await loadOrGenerateData();
  Player.MemberNumber = ME;
  const rules = { IncontinenceOnlyIncrease: true, MentalRegressionOnlyIncrease: true, ForceDiapers: true, PrefixNamesWithCaregiverTitles: true };
  expect(Player.ABCL).toMatchObject({ Settings: rules, SettingPermissions: rules });
});

describe("introduction", () => {
  it("is offered to new players and opened with Yes", async () => {
    const open = jest.fn();
    const button = document.querySelector<HTMLElement>("#ABCL-intro-button")!;
    jest.spyOn(button, "click").mockImplementation(open);
    await loadOrGenerateData();
    expect(toasts()[0]!.textContent).toContain("introduction");
    clickButton("Yes", toasts()[0]);
    expect(open).toHaveBeenCalledOnce();
  });

  it("is not opened with No, nor offered again", async () => {
    const click = jest.spyOn(document.querySelector<HTMLElement>("#ABCL-intro-button")!, "click").mockImplementation(() => {});
    await loadOrGenerateData();
    clickButton("No", toasts()[0]);
    expect(click).not.toHaveBeenCalled();
    ToastManager.queue = [];
    ToastManager.active = 0;
    toasts().forEach(toast => toast.remove());
    syncData();
    syncData.flush();
    await loadOrGenerateData();
    expect(toasts()).toBeEmpty();
  });
});

describe("update message", () => {
  let beep: jest.SpyInstance;
  const login = async () => {
    await loadOrGenerateData();
    await jest.advanceTimersByTimeAsync(15_000);
  };

  beforeEach(() => {
    beep = jest.spyOn(window, "ServerAccountBeep").mockImplementation(() => {});
    jest
      .spyOn(window, "fetch")
      .mockImplementation(async (url: RequestInfo | URL) =>
        String(url).startsWith("https://api.github.com")
          ? new Response(JSON.stringify([{ name: `${modVersion}.txt`, type: "file", download_url: "https://raw.test/new" }]))
          : new Response("shiny things"),
      );
    store({ ...createData(), Version: "2.0.5", LastVersion: "2.0.5" });
  });

  it("contains the changelog", async () => {
    await login();
    expect(beep).toHaveBeenCalledOnce();
    const [{ Message, MemberNumber }] = beep.mock.calls[0];
    expect(Message).toStartWith(`ABCL Updated! 2.0.5 -> ${modVersion}`);
    expect(Message).toContain("shiny things");
    expect(MemberNumber).toBe(ABCLOwner);
  });

  it("is not shown for the current version", async () => {
    store({ ...createData(), Version: modVersion, LastVersion: modVersion });
    await login();
    expect(beep).not.toHaveBeenCalled();
  });

  it("is only shown once", async () => {
    await login();
    syncData();
    syncData.flush();
    await login();
    expect(beep).toHaveBeenCalledOnce();
  });
});

describe("saving", () => {
  it("waits for changes to settle, then stores and shares them once", () => {
    updateData({ Settings: { PauseStats: true } });
    updateData({ Stats: { Wetness: { value: 5 } } });
    expect(sentEvents()).toBeEmpty();
    jest.advanceTimersByTime(1000);
    expect(stored()).toMatchObject({ Settings: { PauseStats: true }, Stats: { Wetness: { value: 5 } } });
    expect(sentEvents()).toHaveLength(1);
    expect(sentEvents()[0]).toMatchObject({ event: "sync", data: { Settings: { PauseStats: true }, Stats: { Wetness: { value: 5 } } } });
  });

  it("sends the data to the game's server", () => {
    const send = jest.spyOn(window, "ServerSend");
    syncData();
    syncData.flush();
    expect(send).toHaveBeenCalledWith("AccountUpdate", { "ExtensionSettings.ABCL": Player.ExtensionSettings.ABCL });
  });
});

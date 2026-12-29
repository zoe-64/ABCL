import { PermissionLevels } from "src/types/types";
import {
  Saver,
  Throttler,
  createRateLimiter,
  formatDiff,
  generateUniqueID,
  getColor,
  getCrafts,
  getDirectoryContents,
  getElement,
  getMyMaxPermissionLevel,
  getObjectDiff,
  getRandomInt,
  isColorable,
  isObject,
  sendChatLocal,
  sendWebhookReport,
  summarizeVersionRange,
  waitFor,
  waitForElement,
} from "src/core/utils";
import * as settings from "src/core/settings";
import { addCharacter, chatMessages, mockRandom } from "../utils/game";

const jsonResponse = (body: unknown, init?: ResponseInit) => new Response(JSON.stringify(body), init);

describe("isObject", () => {
  it.each([
    [{}, true],
    [{ a: 1 }, true],
    [[], false],
    [null, false],
    ["text", false],
    [undefined, false],
  ])("%j -> %s", (value, expected) => expect(isObject(value)).toBe(expected));
});

describe("Throttler", () => {
  it("allows a call only once per interval", () => {
    const throttler = new Throttler(1000);
    expect(throttler.check()).toBeTrue();
    expect(throttler.check()).toBeFalse();
    jest.advanceTimersByTime(1000);
    expect(throttler.check(), "the interval has to be exceeded").toBeFalse();
    jest.advanceTimersByTime(1);
    expect(throttler.check()).toBeTrue();
  });

  it("does not consume the cooldown when only asked whether it is ready", () => {
    const throttler = new Throttler(1000);
    expect(throttler.isReady()).toBeTrue();
    expect(throttler.isReady()).toBeTrue();
  });

  it("blocks while paused", () => {
    const throttler = new Throttler(1000);
    throttler.pause();
    jest.advanceTimersByTime(5000);
    expect(throttler.check()).toBeFalse();
  });

  it("is ready again after reset", () => {
    const throttler = new Throttler(1000);
    throttler.check();
    throttler.pause();
    throttler.reset();
    expect(throttler.check()).toBeTrue();
  });

  it("restarts the full cooldown with resetAllowedCallInterval", () => {
    const throttler = new Throttler(1000);
    throttler.resetAllowedCallInterval();
    jest.advanceTimersByTime(1000);
    expect(throttler.check()).toBeFalse();
    jest.advanceTimersByTime(1);
    expect(throttler.check()).toBeTrue();
  });

  it("only has the remaining cooldown left after a pause", () => {
    const throttler = new Throttler(1000);
    throttler.check();
    jest.advanceTimersByTime(600);
    throttler.pause();
    jest.advanceTimersByTime(60_000);
    throttler.resume();
    jest.advanceTimersByTime(401);
    expect(throttler.check()).toBeTrue();
  });

  it("is ready after a pause when it was never used before", () => {
    const throttler = new Throttler(1000);
    throttler.pause();
    throttler.resume();
    jest.advanceTimersByTime(24 * 60 * 60 * 1000);
    expect(throttler.check()).toBeTrue();
  });
});

describe("Saver", () => {
  it("syncs at most once per interval", () => {
    const sync = jest.spyOn(settings, "syncData").mockImplementation(() => undefined);
    const saver = new Saver(1000);
    saver.save();
    saver.save();
    expect(sync).toHaveBeenCalledTimes(1);
    jest.advanceTimersByTime(1001);
    saver.save();
    expect(sync).toHaveBeenCalledTimes(2);
  });
});

describe("createRateLimiter", () => {
  it("runs queued calls in order with the delay in between", async () => {
    const calls: number[] = [];
    const limited = createRateLimiter(async (value: number) => void calls.push(value), 1000);
    limited(1);
    limited(2);
    limited(3);
    await jest.advanceTimersByTimeAsync(0);
    expect(calls).toEqual([1]);
    await jest.advanceTimersByTimeAsync(1000);
    expect(calls).toEqual([1, 2]);
    await jest.advanceTimersByTimeAsync(1000);
    expect(calls).toEqual([1, 2, 3]);
  });

  it("accepts new calls once the queue has drained", async () => {
    const task = jest.fn(async () => {});
    const limited = createRateLimiter(task, 1000);
    limited();
    await jest.advanceTimersByTimeAsync(1000);
    limited();
    await jest.advanceTimersByTimeAsync(0);
    expect(task).toHaveBeenCalledTimes(2);
  });
});

describe("waitFor", () => {
  it("resolves true once the condition holds", async () => {
    let ready = false;
    const result = waitFor(() => ready);
    ready = true;
    await jest.advanceTimersByTimeAsync(10);
    await expect(result).resolves.toBeTrue();
  });

  it("resolves false when cancelled", async () => {
    await expect(
      waitFor(
        () => false,
        () => true,
      ),
    ).resolves.toBeFalse();
  });
});

describe("waitForElement", () => {
  const append = (id: string) => {
    const element = document.createElement("div");
    element.id = id;
    document.body.append(element);
    return element;
  };
  afterEach(() => document.querySelectorAll("[id^='wait-']").forEach(element => element.remove()));

  it("finds an element that already exists", async () => {
    const element = append("wait-now");
    await expect(waitForElement("#wait-now")).resolves.toBe(element);
  });

  it("finds an element that is added later", async () => {
    const result = waitForElement("#wait-later");
    const element = append("wait-later");
    await expect(result).resolves.toBe(element);
  });

  it("waits for children when asked to", async () => {
    let found = false;
    const result = waitForElement("#wait-children", { childCheck: true }).then(() => (found = true));
    const element = append("wait-children");
    await jest.advanceTimersByTimeAsync(0);
    expect(found).toBeFalse();
    element.append(document.createElement("span"));
    await result;
    expect(found).toBeTrue();
  });

  it("rejects when the element never appears", async () => {
    let settled = false;
    waitForElement("#wait-never", { timeout: 100 }).then(
      () => (settled = true),
      () => (settled = true),
    );
    await jest.advanceTimersByTimeAsync(200);
    expect(settled).toBeTrue();
  });
});

describe("getElement", () => {
  it("returns the element or throws", () => {
    const parent = document.createElement("div");
    parent.innerHTML = "<b></b>";
    expect(getElement(parent, "b")).toBe(parent.firstChild);
    expect(() => getElement(parent, "i")).toThrow('"i" not found');
  });
});

describe("sendChatLocal", () => {
  it("marks messages as local by default", () => {
    sendChatLocal("hello");
    sendChatLocal("hello", [], undefined, false);
    expect(chatMessages()).toEqual(["(local) hello", "hello"]);
  });

  it("applies classes and style", () => {
    sendChatLocal("hello", ["Extra"], "color: red");
    const message = document.querySelector<HTMLElement>(".ABCLLocalMessage")!;
    expect(message.classList.contains("Extra")).toBeTrue();
    expect(message.style.color).toBe("red");
  });

  it("does nothing outside of a chat room", () => {
    CurrentScreen = "MainHall";
    sendChatLocal("hello");
    expect(chatMessages()).toBeEmpty();
  });
});

describe("colors", () => {
  const asset = { DefaultColor: ["#112233", "Default"] } as unknown as Asset;

  it("falls back to the asset's defaults, with white for unspecified ones", () => {
    expect(getColor(null, asset)).toEqual(["#112233", "#FFFFFF"]);
    expect(getColor("Default", asset)).toEqual(["#112233", "#FFFFFF"]);
  });

  it("keeps given colors", () => {
    expect(getColor(["#abcdef", "Default"], asset)).toEqual(["#abcdef", "#FFFFFF"]);
    expect(getColor("#abcdef", asset)).toEqual(["#abcdef"]);
  });

  it("only treats actual colors as colorable", () => {
    expect(isColorable("#abcdef")).toBeTrue();
    expect(isColorable("Default")).toBeFalse();
  });
});

describe("random helpers", () => {
  it.each([
    [0, 0],
    [0.5, 5],
    [0.999, 9],
  ])("getRandomInt(10) with a roll of %d is %d", (roll, expected) => {
    mockRandom(roll);
    expect(getRandomInt(10)).toBe(expected);
  });

  it("prefixes unique ids", () => {
    mockRandom(0.1, 0.2);
    const ids = [generateUniqueID(), generateUniqueID()];
    expect(ids[0]).toStartWith("ABCL_");
    expect(ids[0]).not.toBe(ids[1]);
    expect(generateUniqueID("custom")).toStartWith("custom_");
  });
});

describe("getMyMaxPermissionLevel", () => {
  it("returns the highest level that applies", () => {
    const other = addCharacter();
    jest.spyOn(window, "ServerChatRoomGetAllowItem").mockReturnValue(false);
    expect(getMyMaxPermissionLevel(Player)).toBe(PermissionLevels.Self);
    expect(getMyMaxPermissionLevel(other)).toBe(PermissionLevels.Anyone);

    jest.spyOn(window, "ServerChatRoomGetAllowItem").mockReturnValue(true);
    expect(getMyMaxPermissionLevel(other)).toBe(PermissionLevels.ItemPermission);
    Player.FriendList = [other.MemberNumber!];
    expect(getMyMaxPermissionLevel(other)).toBe(PermissionLevels.Friends);
    other.IsLoverOfPlayer = () => true;
    expect(getMyMaxPermissionLevel(other)).toBe(PermissionLevels.Lovers);
    other.IsOwnedByPlayer = () => true;
    expect(getMyMaxPermissionLevel(other)).toBe(PermissionLevels.Owner);
  });
});

describe("settings diff", () => {
  it("only contains changed values, nested", () => {
    const diff = getObjectDiff({ same: 1, changed: 1, nested: { a: true, b: true } }, { same: 1, changed: 2, nested: { a: false, b: true }, added: "x" });
    expect(diff).toEqual({
      changed: { old: 1, new: 2 },
      nested: { a: { old: true, new: false } },
      added: { old: undefined, new: "x" },
    });
  });

  it("formats one line per change with its full path", () => {
    expect(formatDiff({ changed: { old: 1, new: 2 }, nested: { a: { old: true, new: false } } })).toEqual(["changed: 1 -> 2", "nested.a: true -> false"]);
  });

  it("is empty for equal objects", () => {
    expect(formatDiff(getObjectDiff({ a: { b: 1 } }, { a: { b: 1 } }))).toBeEmpty();
  });
});

describe("changelog", () => {
  const file = (name: string, type = "file") => ({ name, type, download_url: type === "file" ? `https://raw.test/${name}` : null });

  it("translates a repository url to the GitHub API", async () => {
    const fetch = jest.spyOn(window, "fetch").mockResolvedValue(jsonResponse([]));
    await getDirectoryContents("https://github.com/zoe-64/ABCL/src/changelog");
    expect(fetch.mock.calls[0]![0]).toBe("https://api.github.com/repos/zoe-64/ABCL/contents/src/changelog");
  });

  it("throws when GitHub answers with an error", async () => {
    jest.spyOn(window, "fetch").mockResolvedValue(jsonResponse({}, { status: 403, statusText: "rate limited" }));
    await expect(getDirectoryContents("https://github.com/a/b/c")).rejects.toThrow("403: rate limited");
  });

  it("combines the versions in range, oldest first", async () => {
    jest.spyOn(window, "fetch").mockImplementation(async (url: RequestInfo | URL) => {
      if (String(url).startsWith("https://api.github.com"))
        return jsonResponse(["2.4.10.txt", "2.4.2.txt", "2.3.9.txt", "2.5.0.txt", "notes.txt"].map(name => file(name)).concat(file("2.4.3", "dir") as any));
      return new Response(`text of ${String(url).split("/").pop()}`);
    });
    const { entries, combinedText } = await summarizeVersionRange("https://github.com/a/b/c", "2.4.0", "2.4.10");
    expect(entries.map(entry => entry.version)).toEqual(["2.4.2", "2.4.10"]);
    expect(combinedText).toBe("=== Version 2.4.2 ===\ntext of 2.4.2.txt\n\n=== Version 2.4.10 ===\ntext of 2.4.10.txt");
  });
});

describe("sendWebhookReport", () => {
  it("posts the message and the room name", async () => {
    const fetch = jest.spyOn(window, "fetch").mockResolvedValue(new Response(null, { status: 204 }));
    await sendWebhookReport("more ducks");
    const [, init] = fetch.mock.calls[0]!;
    const payload = JSON.parse(String(init!.body));
    expect(init!.method).toBe("POST");
    expect(payload.embeds[0].description).toBe("more ducks");
    expect(payload.embeds[1].fields[0].value).toBe("Test Room");
  });

  it("rejects when Discord refuses the message", async () => {
    jest.spyOn(window, "fetch").mockResolvedValue(new Response(null, { status: 500 }));
    await expect(sendWebhookReport("x")).rejects.toMatchObject({ status: 500 });
  });

  it("rejects when the network fails", async () => {
    jest.spyOn(window, "fetch").mockRejectedValue(new Error("offline"));
    await expect(sendWebhookReport("x")).rejects.toThrow("offline");
  });
});

describe("getCrafts", () => {
  const craft = (overrides = {}) =>
    ({ Item: "PoofyDiaper", Name: "Comfy", Description: "", Color: "Default", Lock: "", Private: false, ItemProperty: null, Effects: {}, ...overrides }) as any;

  it("returns usable crafts for the group", () => {
    Player.Crafting = [craft()];
    jest.spyOn(window, "DialogCanUseCraftedItem").mockReturnValue(true);
    const crafts = getCrafts("ItemPelvis");
    expect(crafts).toHaveLength(1);
    expect(crafts[0]!.Craft?.Name).toBe("Comfy");
    expect(crafts[0]!.Asset.Group.Name).toBe("ItemPelvis");
    expect(getCrafts("ItemArms")).toBeEmpty();
  });

  it("skips empty, disabled and unusable crafts", () => {
    Player.Crafting = [null, craft({ Disabled: true })] as any;
    jest.spyOn(window, "DialogCanUseCraftedItem").mockReturnValue(true);
    expect(getCrafts("ItemPelvis")).toBeEmpty();
    Player.Crafting = [craft()];
    jest.spyOn(window, "DialogCanUseCraftedItem").mockReturnValue(false);
    expect(getCrafts("ItemPelvis")).toBeEmpty();
  });
});

import { act, fireEvent, render } from "@testing-library/preact";
import { abclStatsWindow, overlay, resizeElements } from "src/core/player/ui";
import { inModSubscreen } from "src/screens/Settings";
import { Changelog } from "src/screens/Settings/pages/changelog";
import { syncData } from "src/core/settings";
import { ME, OTHER, addCharacter, clickButton, littlishClub } from "../utils/game";
import { leave } from "../utils/settingsUi";

const page = () => overlay.querySelector<HTMLElement>("#ABCL-settings-page")!;
const stats = () => overlay.querySelector<HTMLElement>("#ABCL-stats")!;

describe("settings screen", () => {
  afterEach(() => page().classList.add("ABCL-hidden"));

  it("is opened and closed by the game", () => {
    const { load, exit } = PreferenceExtensionsSettings.ABCL!;
    expect(inModSubscreen()).toBeFalse();
    load!();
    expect(inModSubscreen()).toBeTrue();
    Player.ExtensionSettings = {};
    exit!();
    syncData.flush();
    expect(inModSubscreen()).toBeFalse();
    expect(Player.ExtensionSettings.ABCL, "leaving saves the settings").toBeString();
  });

  it.each([
    ["Misc Page", "Visible Messages to Players"],
    ["Stats Page", "Wet and Soiling"],
    ["Cruel Page", "Cruel section of ABCL"],
    [`About ABCL ${modVersion}`, "Thanks to"],
  ])("the menu leads to %s and back", async (button, content) => {
    await act(() => clickButton(button, page()));
    expect(page().textContent).toContain(content);
    leave(page().querySelector(":scope > :last-child")!);
    await act(() => {});
    expect(page().textContent).toContain("Join our Discord");
  });

  it("opens the introduction on its own", async () => {
    await act(async () => {
      document.querySelector<HTMLElement>("#ABCL-intro-button")!.click();
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(CurrentScreen).toBe("Preference");
    expect(inModSubscreen()).toBeTrue();
    expect(page().textContent).toContain("Introduction to ABCL");
    jest.spyOn(window, "InformationSheetLoadCharacter").mockImplementation(() => {});
    leave(page().querySelector(":scope > :last-child")!);
    await act(() => {});
  });

  it("opens the settings of another player from their profile", async () => {
    littlishClub({ isCaregiverOf: () => true });
    InformationSheetSelection = addCharacter();
    await act(async () => {
      document.querySelector<HTMLElement>("#ABCL-shared-settings-button")!.click();
      await jest.advanceTimersByTimeAsync(1000);
    });
    expect(page().textContent).toContain("Can Change Diapers");
    jest.spyOn(window, "InformationSheetLoadCharacter").mockImplementation(() => {});
    leave(page().querySelector(":scope > :last-child")!);
    await act(() => {});
  });
});

describe("changelog", () => {
  const load = async (fetch: (url: string) => Promise<Response>) => {
    jest.spyOn(window, "fetch").mockImplementation((url: RequestInfo | URL) => fetch(String(url)));
    const { container } = render(<Changelog setPage={() => {}} />);
    expect(container.textContent).toContain("Loading changelogs...");
    await act(async () => void (await jest.advanceTimersByTimeAsync(100)));
    return container;
  };

  it("lists the versions", async () => {
    const files = [
      { name: "2.4.3.txt", type: "file", download_url: "https://raw.test/2.4.3" },
      { name: "images", type: "dir", download_url: null },
    ];
    const container = await load(async url => new Response(url.startsWith("https://api.github.com") ? JSON.stringify(files) : "shiny things"));
    expect([...container.querySelectorAll("h2, pre")].map(({ textContent }) => textContent)).toEqual(["2.4.3", "shiny things"]);
    expect(container.textContent).not.toContain("Loading");
  });

  it("tells when loading failed", async () => {
    const container = await load(async () => new Response(null, { status: 500 }));
    expect(container.textContent).toContain("Failed to load changelogs.");
  });
});

describe("stats panel", () => {
  const show = (memberNumber: number) => act(() => abclStatsWindow.setMemberNumber(memberNumber));
  const values = () =>
    Object.fromEntries([...stats().querySelectorAll(".ABCL-stats-container > div")].map(bar => [bar.children[0]!.textContent, bar.children[1]!.textContent]));
  afterEach(() => show(0));

  it("shows the stats of the selected player", async () => {
    const other = addCharacter();
    Object.assign(other.ABCL!.Stats, {
      Incontinence: { value: 0.25 },
      MentalRegression: { value: 0.5 },
      Bladder: { value: 150, size: 300 },
      Bowel: { value: 20, size: 200 },
    });
    await show(OTHER);
    expect(values()).toMatchObject({ Incontinence: "25%", "Mental Regression": "50%", "Bladder Fullness": "50%", "Bowel Fullness": "10%", Wetness: "0%" });
    expect(stats().textContent).toContain("Stats: Active");
    other.ABCL!.Settings.PauseStats = true;
    await show(ME);
    await show(OTHER);
    expect(stats().textContent).toContain("Stats: Paused");
  });

  it("lists only players with ABCL", async () => {
    addCharacter();
    addCharacter({ memberNumber: 3000, name: "Nobody", abcl: false });
    await act(() => void fireEvent.click(stats().querySelector("select")!));
    const options = [...stats().querySelectorAll("option")].map(({ textContent }) => textContent);
    expect(options).toEqual(["Tester", "Robin"]);
    await act(() => void fireEvent.change(stats().querySelector("select")!, { target: { value: String(ME) } }));
    Player.ABCL.Stats.Incontinence.value = 0.75;
    await act(() => void fireEvent.mouseEnter(stats()));
    expect(values()).toMatchObject({ Incontinence: "75%" });
  });

  it("can hide the player's own stats", async () => {
    Player.ABCL.Settings.HideStats = true;
    Player.ABCL.Stats.MentalRegression.value = Player.ABCL.Stats.Incontinence.value = 0.6;
    await show(ME);
    expect(values()).toBeEmptyObject();
    expect(stats().textContent).toMatch(/docile and relaxed.*forgotten how your bladder feels.*Your stats are hidden/);
  });

  it("closes when clicking beside it", () => {
    stats().classList.remove("ABCL-hidden");
    fireEvent.click(stats().querySelector(".ABCL-stats-overlay")!);
    expect(stats().classList.contains("ABCL-hidden")).toBeTrue();
  });
});

it("follows the size of the game", () => {
  const position = jest.spyOn(window, "ElementPositionFixed").mockImplementation(() => {});
  resizeElements();
  expect(position).toHaveBeenCalledWith("ABCL-overlay", 0, 0, 2000, 1000);
  expect(position).toHaveBeenCalledWith("ABCL-stats-panel", 1700, 0, 300, 1000);
  position.mockClear();
  window.dispatchEvent(new Event("resize"));
  expect(position).toHaveBeenCalled();
});

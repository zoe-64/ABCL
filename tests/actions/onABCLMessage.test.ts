import { addCharacter, chatMessages, receivePacket } from "../utils/game";

const played = () => (Audio as any).played as { src: string; volume: number }[];
beforeEach(() => {
  addCharacter();
  played().length = 0;
});

it("shows messages from other players", () => {
  receivePacket("onABCLMessage", { message: "Robin waves.", local: false });
  receivePacket("onABCLMessage", { message: "Robin whispers.", local: true });
  expect(chatMessages()).toEqual(["Robin waves.", "(local) Robin whispers."]);
});

it.each(["diaper_wetting", "diaper_soiling", "changing", "misc_wetting"])("plays the %s sound", type => {
  receivePacket("diaper-usage-sound", { type });
  expect(played()).toHaveLength(1);
  expect(played()[0]!.src).toContain(`/audio/diaper/${type}/`);
});

it.each<[string, () => void]>([
  ["the setting is off", () => (Player.ABCL.Settings.DiaperUsageSounds = false)],
  ["the game's item sounds are off", () => (Player.AudioSettings.PlayItem = false)],
])("stays quiet when %s", (_, change) => {
  change();
  receivePacket("diaper-usage-sound", { type: "changing" });
  expect(played()).toBeEmpty();
});

it.each([undefined, {}, { type: "unknown" }, { type: "constructor" }])("ignores invalid data: %j", data => {
  receivePacket("diaper-usage-sound", data);
  expect(played()).toBeEmpty();
});

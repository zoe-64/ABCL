import { cloneDeep } from "lodash-es";
import { defaultSettingPermissions, defaultSettings, defaultStats } from "src/core/settings";
import { incontinenceCheck } from "src/core/player/player";
import { overlay } from "src/core/player/ui";
import { ModVersion } from "src/types/definitions";

export const ME = 1000;
export const OTHER = 2000;

// loadOrGenerateData merges into these objects, so they have to be copied before the mod boots.
const pristine = cloneDeep({ Settings: defaultSettings, Stats: defaultStats, SettingPermissions: defaultSettingPermissions });

type DataOverrides = { Settings?: Partial<ModSettings>; SettingPermissions?: Partial<ModStorageModel["SettingPermissions"]> };

export const createData = ({ Settings, SettingPermissions }: DataOverrides = {}): ModStorageModel => {
  const data = cloneDeep(pristine);
  Object.assign(data.Settings, Settings);
  Object.assign(data.SettingPermissions, SettingPermissions);
  return { ...data, Version: ModVersion };
};

/** Logs in through the game's own handler, which is what starts ABCL. */
export const bootMod = async () => {
  ServerSocket = io("") as typeof ServerSocket;
  ServerIsConnected = true;
  CurrentModule = "Character";
  CurrentScreen = "Login";
  LoginResponse({ ID: "player-id", AccountName: "TESTER", Name: "Tester", MemberNumber: ME, ExtensionSettings: {} } as any);
  await jest.advanceTimersByTimeAsync(1000);
};

export const resetGame = async () => {
  jest.spyOn(Math, "random").mockReturnValue(0.5);

  for (const character of [...Character]) if (!character.IsPlayer()) CharacterDelete(character);
  Player.Name = "Tester";
  Player.Nickname = undefined;
  Player.Title = undefined;
  Player.FriendList = [];
  Player.Crafting = [];
  Player.ExtensionSettings = {};
  Player.AudioSettings.PlayItem = true;
  Player.AudioSettings.Volume = 1;
  Player.ABCL = createData();
  CharacterAppearanceSetDefault(Player);
  setPronouns(Player, "TheyThem");
  CharacterRefresh(Player, false);

  await enterRoom();
  incontinenceCheck.reset();
  overlay.querySelectorAll("[id^='abcl-']").forEach(element => element.remove());
  Timers.clear();
  ToastManager.queue = [];
  ToastManager.active = 0;
  document.querySelectorAll(".toast").forEach(toast => toast.remove());
  clearSent();
};

/** Advances the clock together with the game loop, which drives the game's own timers (e.g. toasts closing by themselves). */
export const runGame = (milliseconds: number) => {
  for (let elapsed = 0; elapsed < milliseconds; elapsed += 100) {
    jest.advanceTimersByTime(100);
    TimerProcess();
  }
};

const enterRoom = async () => {
  document.getElementById("chat-room-div")?.remove();
  ChatRoomData = { Name: "Test Room", Background: "Introduction", BlockCategory: [], Admin: [], Ban: [], Limit: 10, Character: [] } as any;
  ChatRoomCharacter = [Player];
  CurrentModule = "Online";
  CurrentScreen = "ChatRoom";
  ChatRoomCreateElement();
};

export const setPronouns = (character: Character, pronouns: CharacterPronouns) => {
  InventoryWear(character, pronouns, "Pronouns");
};

type CharacterOptions = { memberNumber?: number; name?: string; pronouns?: CharacterPronouns; abcl?: boolean | DataOverrides };

export const addCharacter = ({ memberNumber = OTHER, name = "Robin", pronouns = "TheyThem", abcl = true }: CharacterOptions = {}): Character => {
  const character = CharacterLoadOnline({ ID: `online-${memberNumber}`, MemberNumber: memberNumber, Name: name } as any, memberNumber);
  CharacterAppearanceSetDefault(character);
  setPronouns(character, pronouns);
  if (abcl) character.ABCL = createData(abcl === true ? {} : abcl);
  ChatRoomCharacter.push(character);
  return character;
};

export const wear = (name: string, group: AssetGroupName, character: Character = Player): Item => {
  const item = InventoryWear(character, name, group);
  if (!item) throw new Error(`The game has no asset "${group}/${name}"`);
  CharacterRefresh(character, false);
  return item;
};

export const wearDiaper = (character: Character = Player) => wear("PoofyDiaper", "ItemPelvis", character);
export const wearPacifier = (character: Character = Player) => wear("PacifierGag", "ItemMouth", character);

export const restrain = (character: Character = Player) => {
  wear("LeatherArmbinder", "ItemArms", character);
  expect(character.IsRestrained()).toBe(true);
};

/** Makes Math.random() return the given values in order, then keep returning the last one. */
export const mockRandom = (...values: number[]) => {
  const spy = jest.spyOn(Math, "random").mockReturnValue(values.at(-1)!);
  for (const value of values) spy.mockReturnValueOnce(value);
  return spy;
};

const socket = () => ServerSocket as unknown as SocketMock;

export const clearSent = () => {
  ServerSendRateLimitQueue.length = 0;
  ServerSendRateLimitTimes = [];
  socket().sent.length = 0;
};

type SentPacket = { type: string; data: any; target?: number };

/** ABCL packets that left this client, oldest first. */
export const sentPackets = (): SentPacket[] =>
  socket()
    .sent.filter(([event, message]) => event === "ChatRoomChat" && message.Content === "ABCLMsg")
    .map(([, message]) => ({ type: message.Dictionary[0].type, data: message.Dictionary[0].data, target: message.Target }));

export const publicMessages = (): string[] =>
  sentPackets()
    .filter(packet => packet.type === "onABCLMessage")
    .map(packet => packet.data.message);

export const receivePacket = (type: string, data?: unknown, sender: number = OTHER) => {
  ChatRoomMessage({ Sender: sender, Type: "Hidden", Content: "ABCLMsg", Dictionary: [{ type, data }] } as any);
};

type RemoteEvent = { event: string; data: any; target?: number };

/** Events sent through ChatRoomRemoteEventEmitter, which uses its own wire format. */
export const sentEvents = (): RemoteEvent[] =>
  socket()
    .sent.filter(([event, message]) => event === "ChatRoomChat" && message.Content.startsWith("ABCL:"))
    .map(([, message]) => ({ event: message.Content.slice("ABCL:".length), data: JSON.parse(message.Dictionary[0].rEventArg)[0], target: message.Target }));

export const receiveEvent = (event: string, data?: unknown, sender: number = OTHER) => {
  const rEventArg = JSON.stringify(data === undefined ? [] : [data]);
  ChatRoomMessage({ Sender: sender, Type: "Hidden", Content: `ABCL:${event}`, Dictionary: [{ rEventArg }] } as any);
};

/** The activities the game offers when clicking on the given zone. */
export const offeredActivities = (group: AssetGroupItemName, target: Character = Player): string[] =>
  ActivityAllowedForGroup(target, group).map(({ Activity }) => Activity.Name);

/** Performs an activity like the activity menu does, including the server echoing the message back to the sender. */
export const doActivity = (name: string, group: AssetGroupItemName, target: Character = Player) => {
  const activity = ActivityAllowedForGroup(target, group).find(({ Activity }) => Activity.Name === name);
  if (!activity) throw new Error(`The game does not offer "${name}" on ${group}`);
  ActivityRun(Player, target, AssetGroupGet("Female3DCG", group) as AssetItemGroup, activity);
  const [, message] = socket().sent.findLast(([event, data]) => event === "ChatRoomChat" && data.Type === "Activity")!;
  ChatRoomMessage({ ...message, Sender: Player.MemberNumber });
};

export const chatMessages = (): string[] => [...document.querySelectorAll<HTMLElement>("#TextAreaChatLog .ABCLLocalMessage")].map(element => element.innerText);

export const clearChat = () => document.querySelectorAll("#TextAreaChatLog .ABCLLocalMessage").forEach(element => element.remove());

export const toasts = (): Toasts.ToastElement[] => [...document.querySelectorAll<Toasts.ToastElement>(".toast")];

const labelOf = (button: HTMLButtonElement) => {
  const copy = button.cloneNode(true) as HTMLButtonElement;
  copy.querySelectorAll("[role='tooltip']").forEach(tooltip => tooltip.remove());
  return copy.textContent?.trim();
};

export const clickButton = (label: string, parent: ParentNode = document) => {
  const button = [...parent.querySelectorAll("button")].find(element => labelOf(element) === label);
  if (!button) throw new Error(`No button labelled "${label}"`);
  button.click();
};

export const runCommand = (tag: string, ...parsed: string[]) => {
  const command = Commands.find(candidate => candidate.Tag === tag);
  if (!command?.Action) throw new Error(`No command "/${tag}" is registered`);
  command.Action.call(command, parsed.join(" "), `/${tag} ${parsed.join(" ")}`, parsed);
};

export const expressionOf = (group: AssetGroupName, character: Character = Player) => InventoryGet(character, group)?.Property?.Expression ?? null;

export const littlishClub = (overrides: Partial<LITTLISH_CLUB_API> = {}): LITTLISH_CLUB_API => {
  const api: LITTLISH_CLUB_API = {
    inModSubscreen: () => false,
    getCaregiversOf: () => [],
    getMommyOf: () => null,
    isCaregiverOf: () => false,
    isMommyOf: () => false,
    hasAccessRightTo: () => false,
    isRuleActive: () => false,
    isSleeping: () => false,
    ...overrides,
  };
  window.LITTLISH_CLUB = api;
  return api;
};

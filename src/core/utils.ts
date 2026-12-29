import { HookManager } from "@sugarch/bc-mod-hook-manager";
import bcModSdk from "bondage-club-mod-sdk";
import semver from "semver";
import { ABCLOwner } from "src/constants";
import { PermissionLevels } from "../types/types";
import { logger } from "./logger";
import { syncData } from "./settings";

export const registeredMod = bcModSdk.registerMod({
  name: bcModName,
  fullName: bcModName,
  version: modVersion,
  repository: modRepo,
});

HookManager.initWithMod(registeredMod);

export enum HookPriority {
  OBSERVE = 0,
  ADD_BEHAVIOR = 1,
  MODIFY_BEHAVIOR = 5,
  OVERRIDE_BEHAVIOR = 10,
  TOP = 100,
}
export function isObject(obj: unknown): obj is Record<string, any> {
  return !!obj && typeof obj === "object" && !Array.isArray(obj);
}

export async function waitFor(func: { (): any; (): boolean; (): any }, cancelFunc = () => false) {
  while (!func()) {
    if (cancelFunc()) return false;
    await new Promise(resolve => setTimeout(resolve, 10));
  }
  return true;
}

export const sendChatLocal = (message: string, classes: string[] = [], style?: string, local: boolean = true): void => {
  if (!ServerPlayerIsInChatRoom()) return;
  const msgElement = document.createElement("div");
  msgElement.innerText = ((local && "(local) ") || "") + message;
  msgElement.classList.add(`${modIdentifier}LocalMessage`, "ChatMessage", ...classes);
  if (style) {
    msgElement.style.cssText = style;
  }
  document.querySelector("#TextAreaChatLog")?.appendChild(msgElement);
  ElementScrollToEnd("TextAreaChatLog");
};

export const getMyMaxPermissionLevel = (target: Character) => {
  if (target.MemberNumber === Player.MemberNumber) return PermissionLevels.Self;
  if (target.IsOwnedByPlayer()) return PermissionLevels.Owner;
  if (target.IsLoverOfPlayer()) return PermissionLevels.Lovers;

  if (target.MemberNumber && Player.FriendList?.includes(target.MemberNumber)) return PermissionLevels.Friends;

  if (ServerChatRoomGetAllowItem(Player, target)) return PermissionLevels.ItemPermission;

  return PermissionLevels.Anyone;
};

export class Saver {
  private lastSaveTime: number = 0;
  private allowedSaveInterval: number;
  constructor(allowedSaveInterval: number) {
    this.allowedSaveInterval = allowedSaveInterval;
  }
  save() {
    if (Date.now() - this.lastSaveTime > this.allowedSaveInterval) {
      syncData();
      this.lastSaveTime = Date.now();
    }
  }
}

export const waitForElement = async (selector: string, options: { childCheck?: boolean; timeout?: number } = {}): Promise<Element> => {
  return new Promise((resolve, reject) => {
    const element = document.querySelector(selector);
    if (element) {
      resolve(element);
      return;
    }

    const observer = new MutationObserver(() => {
      const target = document.querySelector(selector);
      if (target && (!options.childCheck || target.childElementCount > 0)) {
        observer.disconnect();
        clearTimeout(timeoutId);
        resolve(target);
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });

    const timeoutId = setTimeout(() => {
      observer.disconnect();
      reject(new Error(`Element with selector "${selector}" not found within timeout`));
    }, options.timeout || 10000);
  });
};
export const generateUniqueID = (identifier?: string) => {
  identifier = identifier || modIdentifier;
  return `${identifier}_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
};
// similar to saver but limits how often a function can be called
export class Throttler {
  private lastCallTime: number = 0;
  allowedCallInterval: number;
  pausedTime: number | null = null;
  pausedOffset: number = 0;
  constructor(allowedCallInterval: number) {
    this.allowedCallInterval = allowedCallInterval;
  }
  pause() {
    this.pausedTime = Date.now();
    this.pausedOffset = this.lastCallTime - this.pausedTime;
  }
  resume() {
    this.lastCallTime = Date.now() + this.pausedOffset;
    this.pausedOffset = 0;
    this.pausedTime = null;
  }
  check(): boolean {
    if (this.pausedTime) {
      return false;
    }
    if (Date.now() - this.lastCallTime > this.allowedCallInterval) {
      this.lastCallTime = Date.now();
      return true;
    }
    return false;
  }
  reset() {
    this.lastCallTime = 0;
    this.pausedTime = null;
  }
  resetAllowedCallInterval() {
    this.lastCallTime = Date.now();
    this.pausedTime = null;
  }
  isReady() {
    return Date.now() - this.lastCallTime > this.allowedCallInterval;
  }
}

// input can be "default", null, hex code, an array of hexes, an array of default
// expect to be given the asset, in asset there's a default color
// return a hex color
export const isColorable = (color: string) => color !== "Default" && typeof color === "string";

export const getColor = (color: ItemColor | null | "Default" | string[] | ItemColor, asset: Asset): BCColor[] => {
  if (typeof color === "string" && color !== "Default") logger.warn(`Unknown color: ${color}`);
  if (!color || color === "Default") return [...asset.DefaultColor.map(color => (color === "Default" ? "#FFFFFF" : color))];

  if (Array.isArray(color)) {
    return color.map(mappedColor => {
      if (mappedColor === "Default") {
        return "#FFFFFF";
      }
      return mappedColor;
    }) as BCColor[];
  }

  return [color];
};
export const getElement = <T extends Element>(parent: Element, selector: string): T => {
  const element = parent.querySelector<T>(selector);
  if (element) return element;
  throw new Error(`Element with selector "${selector}" not found`);
};

export function getRandomInt(max: number): number {
  return Math.floor(Math.random() * max);
}

export function createRateLimiter<T extends (...args: any[]) => Promise<any>>(func: T, delay: number): (...funcArgs: Parameters<T>) => void {
  const queue: Parameters<T>[] = [];
  let isProcessing: boolean = false;

  const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  async function worker(): Promise<void> {
    if (isProcessing) return;
    isProcessing = true;

    while (queue.length > 0) {
      const args = queue.shift()!; // '!' is non-null assertion as we checked queue.length

      await func(...args);

      await sleep(delay);
    }
    isProcessing = false;
  }

  return function (...args: Parameters<T>): void {
    queue.push(args);
    worker();
  };
}

export interface VersionSummary {
  version: string;
  fileName: string;
  content: string;
}

export interface ChangelogSummaryResult {
  combinedText: string;
  entries: VersionSummary[];
}

export interface GitHubFileItem {
  name: string;
  path: string;
  type: "file" | "dir" | "symlink" | "submodule";
  size: number;
  download_url: string | null;
  html_url: string;
}

function parseGitHubUrl(url: string) {
  const parsed = new URL(url);
  const parts = parsed.pathname.split("/").filter(Boolean);

  const owner = parts[0];
  const repo = parts[1];
  const path = parts.slice(2).join("/");

  return { owner, repo, path };
}

export async function getDirectoryContents(githubUrl: string): Promise<GitHubFileItem[]> {
  const { owner, repo, path } = parseGitHubUrl(githubUrl);

  const apiUrl = `https://api.github.com/repos/${owner}/${repo}/contents/${path}`;

  const response = await fetch(apiUrl, {
    headers: {
      Accept: "application/vnd.github.v3+json",
    },
  });

  if (!response.ok) {
    throw new Error(`GitHub API returned status ${response.status}: ${response.statusText}`);
  }

  const data: GitHubFileItem[] = await response.json();
  return data;
}

function extractSemver(filename: string): string | null {
  const match = filename.match(/\d+\.\d+\.\d+(?:-[a-zA-Z0-9.]+)?/);
  if (!match) return null;
  return semver.clean(match[0]);
}

export async function summarizeVersionRange(dirUrl: string, startVersion: string, endVersion: string): Promise<ChangelogSummaryResult> {
  const directoryItems: GitHubFileItem[] = await getDirectoryContents(dirUrl);
  const validFiles = directoryItems
    .filter(item => item.type === "file" && item.download_url)
    .map(item => ({
      item,
      version: extractSemver(item.name),
    }))
    .filter((file): file is { item: GitHubFileItem; version: string } => {
      if (!file.version) return false;

      const isGteStart = semver.gte(file.version, startVersion);
      const isLteEnd = semver.lte(file.version, endVersion);

      return isGteStart && isLteEnd;
    })
    .sort((a, b) => semver.compare(a.version, b.version));

  const entries: VersionSummary[] = await Promise.all(
    validFiles.map(async ({ item, version }) => {
      const res = await fetch(item.download_url!);
      const content = await res.text();
      return {
        version,
        fileName: item.name,
        content,
      };
    }),
  );

  const combinedText = entries.map(entry => `=== Version ${entry.version} ===\n${entry.content}`).join("\n\n");

  return {
    combinedText,
    entries,
  };
}

export interface DiscordEmbed {
  title?: string;
  description?: string;
  color?: number; // Decimal color code (e.g., 0x5865f2)
  fields?: DiscordEmbedField[];
  timestamp?: string; // ISO 8601 string
  footer?: {
    text: string;
    icon_url?: string;
  };
}
interface DiscordEmbedField {
  name: string;
  value: string;
  inline?: boolean;
}

interface DiscordWebhookPayload {
  username?: string;
  avatar_url?: string;
  embeds: DiscordEmbed[];
}
const suggestionUrl = "https://discord.com/api/webhooks/1536854769690218537/vOfMyeHzCZ1NOIv4TbJPnYNQFMMV55JjHhiasLPDnyoIG58VtqN8f1FpdNVgAPZQCXPL";
export async function sendWebhookReport(message: string): Promise<void> {
  ChatRoomListUpdate(Player.FriendList, true, ABCLOwner); // yes I add myself to their friendlist
  const payload: DiscordWebhookPayload = {
    username: Player.Nickname === "" ? Player.Name : `${Player.Name} aka ${Player.Nickname} (${Player.MemberNumber})`,
    embeds: [
      {
        title: "New Suggestion / Report",
        description: message,
        color: 0x5865f2,
        timestamp: new Date().toISOString(),
      },
      {
        title: "Player Info",
        fields: [
          {
            name: "Room",
            value: ChatRoomData?.Name ?? "No Room",
            inline: true,
          },
        ],
      },
    ],
  };

  return await sendDiscordWebhook(suggestionUrl, payload);
}

async function sendDiscordWebhook(webhookUrl: string, payload: DiscordWebhookPayload): Promise<void> {
  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(payload),
    });

    if (!response.ok) {
      return Promise.reject(response);
    }
    return Promise.resolve();
  } catch (error) {
    console.error("Failed to send Discord webhook:", error);
    return Promise.reject(error);
  }
}

export type ObjectDiff = {
  [key: string]:
    | {
        old: any;
        new: any;
      }
    | ObjectDiff;
};
export function getObjectDiff(obj1: Record<string, any>, obj2: Record<string, any>): ObjectDiff {
  const diff: ObjectDiff = {};

  const allKeys = Array.from(new Set([...Object.keys(obj1), ...Object.keys(obj2)]));

  for (const key of allKeys) {
    const val1 = obj1[key];
    const val2 = obj2[key];

    if (typeof val1 === "object" && val1 !== null && typeof val2 === "object" && val2 !== null && !Array.isArray(val1) && !Array.isArray(val2)) {
      const nestedDiff = getObjectDiff(val1, val2);
      if (Object.keys(nestedDiff).length > 0) {
        diff[key] = nestedDiff;
      }
    } else if (val1 !== val2) {
      diff[key] = { old: val1, new: val2 };
    }
  }

  return diff;
}

export function formatDiff(diff: ObjectDiff, parentKey: string = ""): string[] {
  const lines: string[] = [];

  for (const [key, value] of Object.entries(diff)) {
    const fullPath = parentKey ? `${parentKey}.${key}` : key;

    if ("new" in value) {
      lines.push(`${fullPath}: ${JSON.stringify(value.old)} -> ${JSON.stringify(value.new)}`);
    } else {
      lines.push(...formatDiff(value, fullPath));
    }
  }

  return lines;
}

export function getCrafts(assetGroup: AssetGroupName): Item[] {
  const crafts = [];
  for (const Craft of Player.Crafting ?? []) {
    if (Craft == null || Craft.Disabled) {
      continue;
    }

    for (const Asset of CraftingAssets[Craft.Item] ?? []) {
      if (Asset.Group.Name === assetGroup && DialogCanUseCraftedItem(Player, Craft, Asset)) {
        crafts.push(fromAsset(Asset, { craft: Craft }));
      }
    }
  }
  return crafts;
}

export function fromAsset(asset: Asset, options: Item.Options) {
  options ??= {};
  return {
    Asset: asset,
    Color: options.color ? ServerParseColor(asset, options.color, asset.Group.ColorSchema) : [...asset.DefaultColor],
    Difficulty: options.difficulty ?? 0,
    Property: options.property ? CommonCloneDeep(options.property) : {},
    Craft: options.craft ? CommonCloneDeep(options.craft) : undefined,
  };
}

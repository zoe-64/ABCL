import { ABCLdata, DIAPER_USAGE_SOUNDS } from "src/constants";

const itemKeys = new Set(Asset.map(asset => asset.Group.Name + asset.Name));
const missing = (keys: readonly string[]) =>
  keys
    .filter(key => !key.includes("_笨笨蛋")) // Items of another mod.
    .map(key => key.replace(/ \d+$/, "")) // Variants of an item, e.g. "ItemPelvisPoofyDiaper 1".
    .filter(key => !itemKeys.has(key));

const diapers = Object.entries(ABCLdata.Diapers) as [string, { gradients?: number[]; indicator?: number[] }][];

describe("dictionary.json", () => {
  it.each(Object.entries(ABCLdata.ItemDefinitions))("%s only lists items that exist in the game", (_, items) => {
    expect(missing(items)).toEqual([]);
  });

  it("only has diapers that exist in the game", () => {
    expect(missing(Object.keys(ABCLdata.Diapers))).toEqual([]);
  });

  it("only colors layers that the diapers have", () => {
    for (const [key, { gradients = [], indicator = [] }] of diapers) {
      const asset = Asset.find(candidate => candidate.Group.Name + candidate.Name === key);
      if (asset) for (const index of [...gradients, ...indicator]) expect(index, key).toBeLessThan(asset.ColorableLayerCount);
    }
  });
});

describe("usage sounds", () => {
  const isShipped = async (type: keyof typeof DIAPER_USAGE_SOUNDS) => {
    for (const clip of DIAPER_USAGE_SOUNDS[type].clips) {
      const { status } = await CommonFetch(`${publicURL}/audio/diaper/${type}/${clip}`);
      if (status !== 200) return false;
    }
    return true;
  };

  it.each(["diaper_wetting", "diaper_soiling", "changing", "misc_wetting"] as const)("%s is shipped", async type => {
    expect(await isShipped(type)).toBeTrue();
  });
});

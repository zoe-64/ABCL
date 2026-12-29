const allows = (property: string, group: AssetGroupName, name: string) =>
  CraftingPropertyMap.get(property as CraftingPropertyType)!(AssetGet("Female3DCG", group, name)!);

it.each([
  ["Laxative", 3],
  ["Diuretic", 3],
  ["Hollow", 1],
  ["DiaperDiscolorationProtection", 1],
  ["Catheterized", 1],
])("%s can be crafted up to level %d", (property, max) => {
  expect(CraftingEffectsPrerequisite[property as CraftingPropertyType]).toEqual({ max });
});

it.each([
  ["Laxative", "ItemArms", "LeatherArmbinder", true],
  ["Diuretic", "ItemArms", "LeatherArmbinder", true],
  ["Hollow", "ItemButt", "BlackButtPlug", true],
  ["Hollow", "ItemArms", "LeatherArmbinder", false],
  ["DiaperDiscolorationProtection", "Panties", "Diapers1", true],
  ["DiaperDiscolorationProtection", "Panties", "Panties1", false],
  ["Catheterized", "ItemPelvis", "PoofyDiaper", true],
  ["Catheterized", "ItemArms", "LeatherArmbinder", false],
] as const)("%s on %s/%s: %s", (property, group, name, expected) => {
  expect(allows(property, group, name)).toBe(expected);
});

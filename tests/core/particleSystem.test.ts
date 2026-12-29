import { Particle, ParticleSystem } from "src/core/particleSystem";
import { getPlayerDiaperSize } from "src/core/player/diaper";
import { addCharacter, mockRandom, wearDiaper } from "../utils/game";

const createContext = () => ({ save: jest.fn(), restore: jest.fn(), translate: jest.fn(), rotate: jest.fn(), drawImage: jest.fn(), globalAlpha: 1 }) as any;
const createParticle = (overrides = {}) =>
  new Particle({ x: 0, y: 0, xSpeed: 1, ySpeed: 2, life: 10, image: "x.svg", size: 10, maxSize: 20, alpha: 1, ...overrides });

describe("Particle", () => {
  it("moves, grows and fades over its life", () => {
    const particle = createParticle();
    const seen = Array.from({ length: 10 }, () => {
      particle.update();
      return { size: particle.size, alpha: particle.alpha };
    });
    expect([particle.x, particle.y, particle.life]).toEqual([10, 20, 0]);
    expect(Math.max(...seen.map(({ size }) => size))).toBeCloseTo(20);
    expect(seen[4]!.alpha).toBe(1);
    expect(seen.at(-1)).toEqual({ size: 0, alpha: 0 });
  });

  it("uses defaults for missing options", () => {
    const particle = new Particle({ x: 0, y: 0, xSpeed: 0, ySpeed: 0, life: 1, image: "x.svg" });
    expect([particle.size, particle.maxSize, particle.maxAlpha, particle.rotationSpeed]).toEqual([20, 40, 0.8, 0.01]);
  });

  it("is only drawn in the chat room", () => {
    const context = createContext();
    const particle = createParticle();
    particle.render(context, 100, 100, 2);
    expect(context.drawImage).toHaveBeenCalledExactlyOnceWith(particle.image, -10, -10, 20, 20);
    CurrentScreen = "MainHall";
    particle.render(context, 100, 100, 2);
    expect(context.drawImage).toHaveBeenCalledOnce();
  });

  it("remembers whether the image loaded", () => {
    const particle = createParticle();
    particle.image.onload!(new Event("load"));
    expect(particle.loaded).toBeTrue();
    (particle.image.onerror as () => void)();
    expect(particle.loaded).toBeFalse();
  });
});

describe("ParticleSystem", () => {
  const add = (system: ParticleSystem) => system.addParticle(1, 0, 0, 1, 10, 0, "x.svg");

  it("spawns by chance", () => {
    const system = new ParticleSystem({ spawnChance: 0.3, particlesPerSpawn: 3 });
    mockRandom(0.31);
    add(system);
    expect(system.playerParticles.get(1)).toBeEmpty();
    mockRandom(0.3);
    add(system);
    expect(system.playerParticles.get(1)).toHaveLength(1);
  });

  it("stops at the limit and removes dead particles", () => {
    mockRandom(0.1);
    const system = new ParticleSystem({ limit: 2, spawnChance: 1, particlesPerSpawn: 1 });
    for (let i = 0; i < 10; i++) add(system);
    expect(system.playerParticles.get(1)).toHaveLength(3);
    for (let i = 0; i < 12; i++) system.update();
    expect(system.playerParticles.get(1)).toBeEmpty();
  });

  it("draws only the particles of the given player", () => {
    mockRandom(0.1);
    const system = new ParticleSystem({ spawnChance: 1, particlesPerSpawn: 1 });
    add(system);
    const context = createContext();
    system.render(2, context, 0, 0);
    expect(context.drawImage).not.toHaveBeenCalled();
    system.render(1, context, 0, 0);
    expect(context.drawImage).toHaveBeenCalledOnce();
  });
});

describe("particles on characters", () => {
  let add: jest.SpyInstance;
  const spawned = () => add.mock.calls.map(call => String(call[6]).split("/").pop());
  const draw = (character: Character = Player) => {
    add.mockClear();
    DrawCharacter(character, 0, 0, 1);
    return spawned();
  };
  const fill = (wetness: number, soiliness: number) => {
    Player.ABCL.Stats.Wetness.value = getPlayerDiaperSize() * wetness;
    Player.ABCL.Stats.Soiliness.value = getPlayerDiaperSize() * soiliness;
  };

  beforeEach(() => {
    add = jest.spyOn(ParticleSystem.prototype, "addParticle");
    wearDiaper();
  });

  it("appear above 75% wetness and 50% soiliness", () => {
    fill(0.75, 0.5);
    expect(draw()).toBeEmpty();
    fill(0.76, 0.51);
    expect(draw()).toEqual(["pee_particle.svg", "stink_particle.svg"]);
  });

  it("do not appear when disabled, without a diaper, without ABCL, or where ABDL is blocked", () => {
    fill(1, 1);
    expect(draw()).toHaveLength(2);
    Player.ABCL.Settings.DisableParticles = true;
    expect(draw()).toBeEmpty();
    Player.ABCL.Settings.DisableParticles = false;
    ChatRoomData!.BlockCategory = ["ABDL"];
    expect(draw()).toBeEmpty();
    ChatRoomData!.BlockCategory = [];
    expect(draw(addCharacter({ abcl: false }))).toBeEmpty();
    for (const group of ["ItemPelvis", "Panties"] as const) InventoryRemove(Player, group, false);
    expect(draw()).toBeEmpty();
  });
});

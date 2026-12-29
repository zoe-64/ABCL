const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { TestEnvironment } = require("jest-environment-jsdom");
const pkg = require("../package.json");

const BC_PATH = path.resolve(process.env.BC_PATH ?? path.join(__dirname, "../../Bondage-College/BondageClub"));

if (!fs.existsSync(path.join(BC_PATH, "index.html"))) {
  throw new Error(
    `The tests run against the real Bondage Club code, but none was found at "${BC_PATH}".\n` +
      `Run tests/fetch-game.sh to download it next to this repository, or set BC_PATH to the BondageClub directory of an existing clone.`,
  );
}

const PUBLIC_URL = "http://localhost/assets";

const readGameFile = file => fs.readFileSync(path.join(BC_PATH, file), "utf8");

const scriptCache = new Map();
const gameScript = file => {
  if (!scriptCache.has(file)) scriptCache.set(file, new vm.Script(readGameFile(file), { filename: path.join(BC_PATH, file) }));
  return scriptCache.get(file);
};

const createCanvasContext = () => {
  const own = {
    measureText: text => ({ width: String(text).length * 10 }),
    getImageData: () => ({ data: new Uint8ClampedArray(4) }),
    createLinearGradient: () => ({ addColorStop() {} }),
  };
  return new Proxy(own, { get: (target, key) => (key in target ? target[key] : (target[key] = () => {})) });
};

class SocketMock {
  sent = [];
  io = this;
  on() {}
  once() {}
  off() {}
  emit(...args) {
    this.sent.push(args);
  }
}

class AudioMock {
  static played = [];
  volume = 1;
  playbackRate = 1;
  constructor(src) {
    this.src = src;
  }
  play() {
    AudioMock.played.push(this);
    return Promise.resolve();
  }
  pause() {}
  load() {}
  addEventListener() {}
  removeEventListener() {}
  cloneNode() {
    return new AudioMock(this.src);
  }
}

class BondageClubEnvironment extends TestEnvironment {
  async setup() {
    await super.setup();
    this.installBrowserShims();
    this.installBuildConstants();
    await this.bootGame();
  }

  installBrowserShims() {
    const { global } = this;
    const contexts = new WeakMap();
    global.HTMLCanvasElement.prototype.getContext = function (type) {
      if (type !== "2d") return null;
      if (!contexts.has(this)) contexts.set(this, createCanvasContext());
      return contexts.get(this);
    };
    // jsdom has no layout, and therefore no innerText.
    Object.defineProperty(global.HTMLElement.prototype, "innerText", {
      configurable: true,
      get() {
        return this.textContent;
      },
      set(text) {
        this.textContent = text;
      },
    });
    global.Element.prototype.scrollTo = () => {};
    global.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
    global.Audio = AudioMock;
    global.Worker = class {
      terminate() {}
    };
    Object.assign(global, { TextEncoder, TextDecoder, Request, Response, Headers, structuredClone });
    AudioMock.played = [];

    // ABCL reports errors and wishes to live Discord webhooks, so nothing in a test may reach the network.
    global.blockedRequests = [];
    global.fetch = url => {
      global.blockedRequests.push(String(url));
      return Promise.reject(new Error(`Unmocked network request: ${url}`));
    };
    global.XMLHttpRequest = class {
      open(_method, url) {
        global.blockedRequests.push(String(url));
        throw new Error(`Unmocked network request: ${url}`);
      }
    };
  }

  /** Stands in for the textual replacements in rollup.config.js. */
  installBuildConstants() {
    Object.assign(this.global, {
      bcModName: pkg.displayName,
      modVersion: pkg.version,
      modRepo: "https://github.com/zoe-64/ABCL",
      modIdentifier: pkg.buildSettings.identifier,
      publicURL: PUBLIC_URL,
    });
  }

  readGameFilesFromDisk() {
    const { global } = this;
    const respond = url => {
      const file = url.startsWith(PUBLIC_URL) ? path.join(__dirname, "../src/assets", url.slice(PUBLIC_URL.length)) : path.join(BC_PATH, url);
      const known = fs.existsSync(file);
      return { status: known ? 200 : 404, ok: known, responseText: known ? fs.readFileSync(file, "utf8") : "" };
    };
    global.CommonGet = (file, callback) => {
      const response = respond(file);
      callback.call(response, response);
    };
    global.CommonFetch = async file => {
      const response = respond(String(file));
      return { ...response, text: async () => response.responseText };
    };
  }

  async bootGame() {
    const { global } = this;
    const context = this.getVmContext();
    if (!process.env.VERBOSE) {
      for (const level of ["log", "info", "debug", "warn", "error"]) global.console[level] = () => {};
    }

    global.document.documentElement.innerHTML = readGameFile("index.html");
    for (const script of global.document.querySelectorAll("script[src]")) {
      const file = script.getAttribute("src");
      gameScript(file).runInContext(context);
      // Later scripts already fetch their texts while they load.
      if (file === "Scripts/Common.js") this.readGameFilesFromDisk();
    }

    global.CommonGetServer = () => "http://localhost";
    global.io = () => new SocketMock();

    const start = global.GameStart;
    // The game also starts itself on the page's load event, which would replace the logged-in player mid-test.
    global.GameStart = async () => {};
    await start(true);
    // The draw loop would otherwise keep running between assertions.
    global.cancelAnimationFrame(global.GameAnimationFrameId);
    global.GameRun = () => {};
  }
}

module.exports = BondageClubEnvironment;

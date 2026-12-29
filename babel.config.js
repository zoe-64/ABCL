// Only Jest reads this file; the shipped bundle is compiled by rollup + tsc.
module.exports = {
  presets: [
    ["@babel/preset-env", { targets: { node: "current" } }],
    ["@babel/preset-react", { runtime: "automatic", importSource: "preact" }],
    "@babel/preset-typescript",
  ],
};

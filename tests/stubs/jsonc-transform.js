const ts = require("typescript");

module.exports = {
  process(source, fileName) {
    const { config, error } = ts.parseConfigFileTextToJson(fileName, source);
    if (error) throw new Error(ts.flattenDiagnosticMessageText(error.messageText, "\n"));
    return { code: JSON.stringify(config) };
  },
};

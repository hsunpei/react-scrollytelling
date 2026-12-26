'use strict';

const createPreset = require('conventional-changelog-angular');
const gitmojiOpts = require('@gitmoji/parser-opts');

const parserOpts = {
  ...gitmojiOpts,
  // Without it, `fix!:` is not a breaking change
  breakingHeaderPattern: /^\S+\s(\w+)(?:\(([^)]*)\))?!:\s(.*)$/,
};

module.exports = createPreset().then(preset => {
  preset.parserOpts = parserOpts;
  if (preset.conventionalChangelog) {
    preset.conventionalChangelog.parserOpts = parserOpts;
  }
  if (preset.recommendedBumpOpts) {
    preset.recommendedBumpOpts.parserOpts = parserOpts;
  }
  return preset;
});

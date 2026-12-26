// The emojis that the commit hook adds. commitlint only accepts the ones on gitmoji.dev.
module.exports = {
  types: ["revert", "wip"],
  devmoji: [
    { code: "docs", emoji: "memo" },
    { code: "test", emoji: "white_check_mark" },
    { code: "chore-deps", emoji: "arrow_up" },
    { code: "revert", emoji: "rewind" },
    { code: "wip", emoji: "construction" },
  ],
};

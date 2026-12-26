module.exports = {
  extends: ["@hsunpei/commitlint-config"],
  rules: {
    // The shared config has this rule the wrong way round
    "type-empty": [2, "never"],
  },
};

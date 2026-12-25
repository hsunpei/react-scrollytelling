# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.6.2](https://github.com/hsunpei/react-scrollytelling/compare/v0.6.1...v0.6.2) (2026-12-25)


### Bug Fixes

* accept any React 19 ([b6d758b](https://github.com/hsunpei/react-scrollytelling/commit/b6d758ba83f072f0123f4e797d92f7450df06eb9))
* add use client to video and react-spring ([48974d7](https://github.com/hsunpei/react-scrollytelling/commit/48974d743de7626f7e475564fe298baac93c7aa8))
* **framer-motion:** accept motion 12 to 15 ([0470537](https://github.com/hsunpei/react-scrollytelling/commit/0470537d92d1085f6c42950855e7e7ee4f449895))
* **framer-motion:** type the motion values ([2bb21fc](https://github.com/hsunpei/react-scrollytelling/commit/2bb21fc7de3d2331e0570b9991e9f061257523ae))
* **grouped:** pass the final progress when a section leaves the viewport ([f9a6089](https://github.com/hsunpei/react-scrollytelling/commit/f9a608979eae6f7a6cc3ebd086574eb461bd4aee))
* let the packages be updated one at a time ([e439074](https://github.com/hsunpei/react-scrollytelling/commit/e439074548861b0493fd4e918844e5d9f646e3ba))
* **types:** accept React 19 refs ([570ff6a](https://github.com/hsunpei/react-scrollytelling/commit/570ff6a69dfa922753e6340f21788f6449afc1a9))





## [0.6.1](https://github.com/hsunpei/react-scrollytelling/compare/v0.6.0...v0.6.1) (2026-12-25)


### Bug Fixes

* **grouped:** measure the sections again when the page changes height ([eb15193](https://github.com/hsunpei/react-scrollytelling/commit/eb15193dcab6919ea2b17fd05fa7150904965c7f))





# [0.6.0](https://github.com/hsunpei/react-scrollytelling/compare/v0.5.0...v0.6.0) (2026-11-29)


### Bug Fixes

* **video:** load a new source in a new element ([548ca8d](https://github.com/hsunpei/react-scrollytelling/commit/548ca8dfa216449bacab4c292697ac5b85158a8b))


### Features

* **video:** seek to a time, and one seek at a time ([b3fb596](https://github.com/hsunpei/react-scrollytelling/commit/b3fb59652bac479fd0b4b938452a42816e15f62c))





# [0.5.0](https://github.com/hsunpei/react-scrollytelling/compare/v0.3.2...v0.5.0) (2026-10-03)


### Bug Fixes

* **core:** deliver the newest scroll sample, and stop leaking listeners ([539de02](https://github.com/hsunpei/react-scrollytelling/commit/539de0210a3eeb6c7907c3806709be9058d15877))
* **e2e:** fix Playwright install hang on Node 24 in CI ([c34bbb4](https://github.com/hsunpei/react-scrollytelling/commit/c34bbb4e3157e9b0dde55b38c19dcc5dbaefb75f))
* **e2e:** fix Playwright install timeout in CI ([457c169](https://github.com/hsunpei/react-scrollytelling/commit/457c1699ded41ace56d8d2caeb559654d83aa2bd))
* **grouped:** re-measure sections when the viewport resizes ([a16d2db](https://github.com/hsunpei/react-scrollytelling/commit/a16d2db6cdbcc815252cb0f1c8408e25c9affbf4))


### Features

* **core:** add useFrameLoop, an animation frame loop that can stop ([3ea9116](https://github.com/hsunpei/react-scrollytelling/commit/3ea911658b1d9164a8b57e4d2297971290631466))
* **grouped:** set activeSection as the closest section when sections are out of view ([5dac913](https://github.com/hsunpei/react-scrollytelling/commit/5dac913f286852ea1c05b8bb4434f6ec45003e12))
* **hooks:** expose active section tracking ID and viewport distance as animatable values ([08ba9eb](https://github.com/hsunpei/react-scrollytelling/commit/08ba9ebee2096662462d25bf7461097684ab9b64))
* **layout:** let the sticky range choose its viewport unit ([e1ff194](https://github.com/hsunpei/react-scrollytelling/commit/e1ff1942bd28937167a625b094be3003c4ff70ea))





## [0.4.1](https://github.com/hsunpei/react-scrollytelling/compare/v0.3.2...v0.4.1) (2026-06-09)


### Bug Fixes

* **e2e:** fix Playwright install hang on Node 24 in CI ([c34bbb4](https://github.com/hsunpei/react-scrollytelling/commit/c34bbb4e3157e9b0dde55b38c19dcc5dbaefb75f))
* **e2e:** fix Playwright install timeout in CI ([457c169](https://github.com/hsunpei/react-scrollytelling/commit/457c1699ded41ace56d8d2caeb559654d83aa2bd))


### Features

* **grouped:** set activeSection as the closest section when sections are out of view ([5dac913](https://github.com/hsunpei/react-scrollytelling/commit/5dac913f286852ea1c05b8bb4434f6ec45003e12))
* **hooks:** expose active section tracking ID and viewport distance as animatable values ([08ba9eb](https://github.com/hsunpei/react-scrollytelling/commit/08ba9ebee2096662462d25bf7461097684ab9b64))





# [0.4.0](https://github.com/hsunpei/react-scrollytelling/compare/v0.3.2...v0.4.0) (2026-05-31)


### Bug Fixes

* **e2e:** fix Playwright install hang on Node 24 in CI ([c34bbb4](https://github.com/hsunpei/react-scrollytelling/commit/c34bbb4e3157e9b0dde55b38c19dcc5dbaefb75f))
* **e2e:** fix Playwright install timeout in CI ([457c169](https://github.com/hsunpei/react-scrollytelling/commit/457c1699ded41ace56d8d2caeb559654d83aa2bd))


### Features

* **grouped:** set activeSection as the closest section when sections are out of view ([5dac913](https://github.com/hsunpei/react-scrollytelling/commit/5dac913f286852ea1c05b8bb4434f6ec45003e12))





## 0.3.2 (2026-05-24)

**Note:** Version bump only for package react-scrollytelling

## 0.3.1 (2026-05-24)

**Note:** Version bump only for package react-scrollytelling

# 0.3.0 (2026-02-22)

**Note:** Version bump only for package react-scrollytelling

# 0.2.0 (2026-02-22)

**Note:** Version bump only for package react-scrollytelling

## 0.1.1 (2025-01-05)

**Note:** Version bump only for package react-scrollytelling

# 0.1.0 (2024-11-17)

**Note:** Version bump only for package react-scrollytelling

## 0.0.1 (2024-09-29)

**Note:** Version bump only for package react-scrollytelling

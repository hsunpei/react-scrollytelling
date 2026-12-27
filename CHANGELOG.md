# Change Log

All notable changes to this project will be documented in this file.
See [Conventional Commits](https://conventionalcommits.org) for commit guidelines.

## [0.6.3](https://github.com/hsunpei/react-scrollytelling/compare/v0.6.2...v0.6.3) (2026-12-26)


### Bug Fixes

* **core:** do not pass on the progress of a removed section ([65e71f7](https://github.com/hsunpei/react-scrollytelling/commit/65e71f7e4423cee98d5ce6035bc20c4c87e4d42a))
* **core:** give a section without a height the progress 0 ([b441f25](https://github.com/hsunpei/react-scrollytelling/commit/b441f25aecac8bbe2a42d36f70c318434f3d0fee))
* **core:** keep an element revealed with trackOnce ([1b0dcb0](https://github.com/hsunpei/react-scrollytelling/commit/1b0dcb075b1d7ef78af82a9c5e775882300537b9))
* **core:** observe elements that appear after the first render ([31a6027](https://github.com/hsunpei/react-scrollytelling/commit/31a602791059412d715a466fa3837b5cd58191dc))
* **core:** render without IntersectionObserver ([e710e9c](https://github.com/hsunpei/react-scrollytelling/commit/e710e9cd415969fcc3547135d2f23cd0d21f0587))
* **core:** stop the endless renders with an inline onObserve ([ebc3c36](https://github.com/hsunpei/react-scrollytelling/commit/ebc3c369f66d1ea721f2139f1a890bf3f28ceb17))
* **core:** update the progress after a resize ([3dca225](https://github.com/hsunpei/react-scrollytelling/commit/3dca225fcb7e296427fc9234544deea15a895b32))
* **core:** use every report about an element ([9268754](https://github.com/hsunpei/react-scrollytelling/commit/92687544a2686b33818f71718a8cac37aeee1eb8))
* **core:** use the newest entry of the observer ([de9b275](https://github.com/hsunpei/react-scrollytelling/commit/de9b275d3e325b6943bdc7321dfdf4d9d1dab418))
* **grouped:** follow the sections on a page with a fixed height ([5555cd8](https://github.com/hsunpei/react-scrollytelling/commit/5555cd88ae8a7e0fe1a70af7147dbb76971e7357))
* **grouped:** leave out sections that are switched off ([062dade](https://github.com/hsunpei/react-scrollytelling/commit/062dadeac643920e64030436f174ddb482adfbad))
* **grouped:** pass the right distance to a component that mounts later ([7881dcd](https://github.com/hsunpei/react-scrollytelling/commit/7881dcdb690697e6829f0cd725fb18293244ce3e))
* **grouped:** stop the endless renders with inline callbacks ([1cb5f4c](https://github.com/hsunpei/react-scrollytelling/commit/1cb5f4c4f9de18a67cd0bb93ff79d8cdd573a055))
* **grouped:** track sections that appear after the first render ([ba60437](https://github.com/hsunpei/react-scrollytelling/commit/ba60437bdb865f3bd94333156ee0b2d2388e68c8))
* **layout:** measure elements that appear after the first render ([8c768b1](https://github.com/hsunpei/react-scrollytelling/commit/8c768b1e1f0969904a82d3ba66f771398133126e))
* **layout:** remove the repeated id from StickyContainerTailwind ([1edeedc](https://github.com/hsunpei/react-scrollytelling/commit/1edeedc09ace4ad7a97b8d60602d2542c84c12d7))
* **video:** hide the loading overlay when nothing is loading ([a7100f7](https://github.com/hsunpei/react-scrollytelling/commit/a7100f7c3d48f0e2e348940a9f6416d547e248ea))
* **video:** keep the start position in Safari ([0b263af](https://github.com/hsunpei/react-scrollytelling/commit/0b263afc9d172cd5a955be7f3e721a257652aeda))
* **video:** show the right frame of a WebM in Safari ([ec61147](https://github.com/hsunpei/react-scrollytelling/commit/ec611475b93ac014c7df530128740db0258f0586))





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

# react-scrollytelling

The react-scrollytelling library is designed to seamlessly integrate with React and optimize the scroll tracking performance.

You can effortlessly monitor which sections your readers are engaging with.
It's perfectly suited for content with multiple sections, like visual news, and it also provides a smooth and engaging user experience.

## To develop

Copy `.env.example` to `.env` and set up the variables.

```bash
pnpm dev
```

Open http://localhost:3600/react-scrollytelling to develop. `pnpm docs` starts only the docs site and the packages it uses, each rebuilt as it changes.

## E2E test app

A simple Vite app at `apps/e2e` renders a grouped scrolling demo for e2e testing.

```bash
pnpm --filter e2e dev
```

Open http://localhost:3456 to view the app.

### Running E2E tests

To run the Playwright end-to-end tests:

```bash
pnpm test:e2e
```

To run the tests with Playwright UI:

```bash
pnpm test:e2e:ui
```

## README examples

To type-check the examples in the package READMEs:

```bash
pnpm build
pnpm test:readmes
```

## Commits

A commit title starts with a type, like `fix(core): measure again`.
The commit hook adds the emoji.
For a breaking change, add a `!` after the type, like `fix(core)!: remove the old hook`.

The version number and the changelog come from these titles.
CI checks every commit in a pull request, and `main` only accepts pull requests that pass.

## Releases

Run `pnpm versionup` on a branch, commit the changes and merge the branch.
CI publishes the new version to npm.
It then creates the tag and the GitHub release, with the text from the changelog.

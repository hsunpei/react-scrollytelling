// Type-checks the tsx examples in the package READMEs and the types in each `dist`.
// Run `pnpm build` first.
import { globSync, readFileSync } from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = path.resolve(import.meta.dirname, "..");
const packagesDir = path.join(root, "packages");

// The docs app depends on every package, so imports are resolved from its folder.
const examplesDir = path.join(root, "apps/docs");

// Components that some examples use without defining them.
const placeholders = ["TrackedSection", "StickyBackground"];

const compilerOptions = {
  strict: true,
  noEmit: true,
  jsx: ts.JsxEmit.ReactJSX,
  target: ts.ScriptTarget.ES2022,
  module: ts.ModuleKind.ESNext,
  moduleResolution: ts.ModuleResolutionKind.Bundler,
  moduleDetection: ts.ModuleDetectionKind.Force,
  types: ["react"],
};

const examples = new Map();

for (const readme of globSync("packages/*/README.md", { cwd: root })) {
  const text = readFileSync(path.join(root, readme), "utf8");

  for (const { index, 1: code } of text.matchAll(
    /^```tsx\b[^\n]*\n(.*?)^```/gms
  )) {
    const line = text.slice(0, index).split("\n").length;
    const name = `${readme.replaceAll("/", "-")}-${line}.tsx`;
    const declarations = placeholders
      .filter((id) => code.includes(`<${id}`) && !code.includes(`const ${id}`))
      .map((id) => `declare const ${id}: React.ComponentType<any>;\n`);

    examples.set(path.join(examplesDir, name), {
      readme,
      // The blank lines keep the line numbers of the README.
      source: "\n".repeat(line) + code + declarations.join(""),
    });
  }
}

if (examples.size === 0) {
  throw new Error("No tsx examples found in the package READMEs");
}

const host = ts.createCompilerHost(compilerOptions);
const { fileExists, readFile } = host;
host.fileExists = (file) => examples.has(file) || fileExists(file);
host.readFile = (file) => examples.get(file)?.source ?? readFile(file);

const program = ts.createProgram([...examples.keys()], compilerOptions, host);

// Type errors inside other libraries are left out.
const errors = program
  .getSourceFiles()
  .filter(
    ({ fileName }) =>
      examples.has(fileName) || fileName.startsWith(`${packagesDir}/`)
  )
  .flatMap((file) => [
    ...program.getSyntacticDiagnostics(file),
    ...program.getSemanticDiagnostics(file),
  ])
  .map(({ file, start, messageText }) => {
    const name =
      examples.get(file.fileName)?.readme ?? path.relative(root, file.fileName);
    const { line } = file.getLineAndCharacterOfPosition(start);
    return `${name}:${line + 1} ${ts.flattenDiagnosticMessageText(messageText, "\n")}`;
  });

if (errors.length > 0) {
  console.error(errors.join("\n"));
  process.exitCode = 1;
} else {
  console.log(`${examples.size} README examples pass the type check`);
}

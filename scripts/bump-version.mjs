import fs from "node:fs";
import path from "node:path";

const propsPath = path.resolve(process.cwd(), "android/version.properties");
const runNumberArg = Number(process.argv[2] || 0);

let currentCode = 10065;
let currentName = "1.0.65";

if (fs.existsSync(propsPath)) {
  const raw = fs.readFileSync(propsPath, "utf8");
  const codeMatch = raw.match(/VERSION_CODE\s*=\s*(\d+)/);
  const nameMatch = raw.match(/VERSION_NAME\s*=\s*([^\r\n]+)/);
  if (codeMatch?.[1]) currentCode = parseInt(codeMatch[1], 10) || currentCode;
  if (nameMatch?.[1]) currentName = nameMatch[1].trim();
}

const parts = currentName.split(".").map((n) => parseInt(n, 10) || 0);
const major = parts[0] ?? 1;
const minor = parts[1] ?? 0;
const basePatch = parts[2] ?? 65;

const nextPatch = runNumberArg > 0 ? basePatch + runNumberArg : basePatch + 1;
const nextCode = runNumberArg > 0 ? currentCode + runNumberArg : currentCode + 1;
const nextName = `${major}.${minor}.${nextPatch}`;

fs.writeFileSync(
  propsPath,
  `VERSION_CODE=${nextCode}\nVERSION_NAME=${nextName}\n`,
  "utf8",
);

console.log(`VERSION_CODE=${nextCode}`);
console.log(`VERSION_NAME=${nextName}`);

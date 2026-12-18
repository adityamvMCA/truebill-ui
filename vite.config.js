import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const readBuildInfo = () => {
  let version = "1.0.0";
  let buildNumber = 1;

  try {
    const propsPath = path.resolve(process.cwd(), "android/version.properties");
    if (fs.existsSync(propsPath)) {
      const content = fs.readFileSync(propsPath, "utf8");
      const nameMatch = content.match(/VERSION_NAME\s*=\s*([^\r\n]+)/);
      const codeMatch = content.match(/VERSION_CODE\s*=\s*(\d+)/);
      if (nameMatch?.[1]) version = nameMatch[1].trim();
      if (codeMatch?.[1]) buildNumber = parseInt(codeMatch[1], 10) || 1;
    }
  } catch {
    // ignore version.properties read issues in container builds
  }

  let commit = "";
  try {
    commit = execSync("git rev-parse --short HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim();
  } catch {
    commit = "";
  }

  const builtAt = new Date().toISOString();
  const stamp = builtAt.replace(/[-:TZ.]/g, "").slice(0, 14);
  const buildId = commit ? `${version}+${commit}.${stamp}` : `${version}+${stamp}`;

  return {
    version,
    buildNumber,
    commit,
    builtAt,
    buildId,
  };
};

const buildInfo = readBuildInfo();

const emitVersionJsonPlugin = () => ({
  name: "truebill-emit-version-json",
  generateBundle() {
    this.emitFile({
      type: "asset",
      fileName: "version.json",
      source: JSON.stringify(buildInfo, null, 2),
    });
  },
});

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), emitVersionJsonPlugin()],
  define: {
    __TRUEBILL_BUILD_INFO__: JSON.stringify(buildInfo),
  },
});

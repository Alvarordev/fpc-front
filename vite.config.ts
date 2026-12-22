import { loadEnv } from "vite"
import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"
import path from "node:path"
import { readFileSync } from "node:fs"

function normalizeTarget(rawUrl?: string): string | undefined {
  const value = rawUrl?.trim()

  if (!value || value === "/") {
    return undefined
  }

  return value.replace(/\/+$/, "")
}

function apiPathPrefixes(): string[] {
  const schema = readFileSync(path.resolve(__dirname, "src/api/schema.d.ts"), "utf8")
  const prefixes = new Set<string>()
  for (const match of schema.matchAll(/^ {4}"\/([A-Za-z0-9-]+)[/"]/gm)) prefixes.add(`/${match[1]}`)
  return [...prefixes].sort()
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "")
  const apiTarget = normalizeTarget(
    env.VITE_API_PROXY_TARGET ?? env.VITE_API_URL,
  )

  const proxy = apiTarget
    ? Object.fromEntries(
        apiPathPrefixes().map((prefix) => [prefix, { target: apiTarget, changeOrigin: true }]),
      )
    : undefined

  return {
    plugins: [react()],
    resolve: {
      alias: {
        "@": path.resolve(__dirname, "./src"),
      },
    },
    server: {
      ...(proxy ? { proxy } : {}),
      watch: {
        ignored: ["**/.pnpm-store/**"],
      },
    },
    test: {
      exclude: ["**/node_modules/**", "**/dist/**", "**/e2e/**"],
    },
  }
})

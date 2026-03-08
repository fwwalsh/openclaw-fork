import { describe, expect, it } from "vitest";
import { getDefaultConfig, classifyTask, type ClassifierConfig } from "./classifier.js";

describe("config validation", () => {
  it("default config has all required categories in modelMap", () => {
    const config = getDefaultConfig();
    expect(config.modelMap.admin).toBeDefined();
    expect(config.modelMap.chat).toBeDefined();
    expect(config.modelMap.technical).toBeDefined();
    expect(config.modelMap.analysis).toBeDefined();
  });

  it("default config has rules for core categories", () => {
    const config = getDefaultConfig();
    expect(config.rules.technical?.patterns.length).toBeGreaterThan(0);
    expect(config.rules.admin?.patterns.length).toBeGreaterThan(0);
  });

  it("classifier works with minimal config", () => {
    const minConfig: ClassifierConfig = {
      enabled: true,
      confidenceThreshold: 0.8,
      rules: {},
      modelMap: {
        admin: "google/gemini-2.5-flash",
        chat: "google/gemini-2.5-flash",
        technical: "anthropic/claude-sonnet-4-6",
        analysis: "anthropic/claude-opus-4-6",
        repetitive: "mlx/mlx-community/Qwen3.5-9B-MLX-4bit",
      },
    };
    const result = classifyTask("anything", minConfig);
    expect(result.category).toBe("chat");
    expect(result.confidence).toBeLessThan(0.8);
  });

  it("classifier handles empty rules gracefully", () => {
    const config = getDefaultConfig();
    config.rules = {};
    const result = classifyTask("fix the bug", config);
    expect(result).toBeDefined();
    expect(result.category).toBe("chat");
  });

  it("existing openclaw config + taskClassifier fields merge cleanly", () => {
    const existingConfig = {
      agents: { defaults: { model: { primary: "mlx/mlx-community/Qwen3.5-9B-MLX-4bit" } } },
      plugins: { entries: { discord: { enabled: true } } },
    };
    const withClassifier = {
      ...existingConfig,
      plugins: {
        ...existingConfig.plugins,
        taskClassifier: getDefaultConfig(),
      },
    };
    expect(withClassifier.plugins.entries.discord.enabled).toBe(true);
    expect(withClassifier.plugins.taskClassifier.enabled).toBe(true);
  });
});

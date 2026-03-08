import { describe, expect, it } from "vitest";
import {
  classifyTask,
  resolveModelFromClassification,
  getDefaultConfig,
  type ClassifierConfig,
  type TaskClassification,
} from "./classifier.js";

const testConfig: ClassifierConfig = {
  enabled: true,
  confidenceThreshold: 0.8,
  rules: {
    technical: {
      patterns: ["```", "error:", "stack trace", "fix ", "debug", "\\.ts", "\\.py", "\\.js"],
      fileExtensions: [".ts", ".py", ".js", ".rs", ".go"],
      toolHistory: ["exec"],
    },
    admin: {
      patterns: ["status", "heartbeat", "memory", "schedule", "cron", "restart"],
    },
    analysis: {
      patterns: ["review", "architect", "refactor", "design", "explain the codebase"],
    },
    chat: {
      patterns: ["hello", "how are you", "what do you think", "tell me about"],
    },
  },
  modelMap: {
    admin: "google/gemini-2.5-flash",
    chat: "google/gemini-2.5-flash",
    technical: "anthropic/claude-sonnet-4-6",
    analysis: "anthropic/claude-opus-4-6",
    repetitive: "mlx/mlx-community/Qwen3.5-9B-MLX-4bit",
  },
};

describe("classifyTask", () => {
  describe("technical tasks", () => {
    it("classifies messages with code blocks as technical", () => {
      const result = classifyTask(
        "Here's my code:\n```ts\nconst x = 1;\n```\nWhy doesn't it work?",
        testConfig,
      );
      expect(result.category).toBe("technical");
      expect(result.confidence).toBeGreaterThanOrEqual(0.8);
      expect(result.suggestedMode).toBe("subagent");
    });

    it("classifies error messages as technical", () => {
      const result = classifyTask("I'm getting error: Cannot find module 'foo'", testConfig);
      expect(result.category).toBe("technical");
      expect(result.confidence).toBeGreaterThanOrEqual(0.8);
    });

    it("classifies debug requests as technical", () => {
      const result = classifyTask("debug why the server crashes on startup", testConfig);
      expect(result.category).toBe("technical");
    });

    it("classifies fix requests as technical", () => {
      const result = classifyTask("fix the login page CSS", testConfig);
      expect(result.category).toBe("technical");
    });

    it("boosts confidence with tool history context", () => {
      const withoutHistory = classifyTask("check that file", testConfig, { toolHistory: [] });
      const withHistory = classifyTask("check that file", testConfig, {
        toolHistory: ["exec", "exec"],
      });
      expect(withHistory.confidence).toBeGreaterThanOrEqual(withoutHistory.confidence);
    });

    it("detects file extensions in messages", () => {
      const result = classifyTask("look at src/main.ts and fix the import", testConfig);
      expect(result.category).toBe("technical");
    });
  });

  describe("admin tasks", () => {
    it("classifies status checks as admin", () => {
      const result = classifyTask("what's the system status?", testConfig);
      expect(result.category).toBe("admin");
      expect(result.suggestedMode).toBe("direct");
    });

    it("classifies heartbeat queries as admin", () => {
      const result = classifyTask("check the heartbeat", testConfig);
      expect(result.category).toBe("admin");
    });

    it("classifies memory operations as admin", () => {
      const result = classifyTask("save this to memory for later", testConfig);
      expect(result.category).toBe("admin");
    });
  });

  describe("chat tasks", () => {
    it("classifies greetings as chat", () => {
      const result = classifyTask("hello, how are you today?", testConfig);
      expect(result.category).toBe("chat");
      expect(result.suggestedMode).toBe("direct");
    });

    it("classifies opinion requests as chat", () => {
      const result = classifyTask("what do you think about AI regulation?", testConfig);
      expect(result.category).toBe("chat");
    });
  });

  describe("analysis tasks", () => {
    it("classifies architecture review as analysis", () => {
      const result = classifyTask("review the architecture of this project", testConfig);
      expect(result.category).toBe("analysis");
      expect(result.suggestedMode).toBe("subagent");
    });

    it("classifies refactor requests as analysis", () => {
      const result = classifyTask(
        "refactor the authentication module for better separation",
        testConfig,
      );
      expect(result.category).toBe("analysis");
    });
  });

  describe("ambiguous tasks", () => {
    it("returns lower confidence for ambiguous messages", () => {
      const result = classifyTask("can you help me with something?", testConfig);
      expect(result.confidence).toBeLessThan(0.8);
    });

    it("defaults to chat for unclassifiable messages", () => {
      const result = classifyTask("hmm", testConfig);
      expect(result.category).toBe("chat");
      expect(result.suggestedMode).toBe("direct");
    });
  });

  describe("multi-signal classification", () => {
    it("increases confidence with multiple matching patterns", () => {
      const single = classifyTask("fix it", testConfig);
      const multi = classifyTask("fix the error: stack trace in main.ts", testConfig);
      expect(multi.confidence).toBeGreaterThan(single.confidence);
    });
  });
});

describe("resolveModelFromClassification", () => {
  it("returns gemini flash for admin tasks", () => {
    const classification: TaskClassification = {
      category: "admin",
      confidence: 0.9,
      suggestedModel: "google/gemini-2.5-flash",
      suggestedMode: "direct",
      reasoning: "status check",
    };
    const result = resolveModelFromClassification(classification, testConfig);
    expect(result.model).toBe("google/gemini-2.5-flash");
    expect(result.mode).toBe("direct");
  });

  it("returns claude sonnet for technical tasks", () => {
    const classification: TaskClassification = {
      category: "technical",
      confidence: 0.9,
      suggestedModel: "anthropic/claude-sonnet-4-6",
      suggestedMode: "subagent",
      reasoning: "code fix",
    };
    const result = resolveModelFromClassification(classification, testConfig);
    expect(result.model).toBe("anthropic/claude-sonnet-4-6");
    expect(result.mode).toBe("subagent");
  });

  it("returns claude opus for analysis tasks", () => {
    const classification: TaskClassification = {
      category: "analysis",
      confidence: 0.9,
      suggestedModel: "anthropic/claude-opus-4-6",
      suggestedMode: "subagent",
      reasoning: "architecture review",
    };
    const result = resolveModelFromClassification(classification, testConfig);
    expect(result.model).toBe("anthropic/claude-opus-4-6");
    expect(result.mode).toBe("subagent");
  });
});

describe("getDefaultConfig", () => {
  it("returns a valid config with all required fields", () => {
    const config = getDefaultConfig();
    expect(config.enabled).toBe(true);
    expect(config.confidenceThreshold).toBeGreaterThan(0);
    expect(config.confidenceThreshold).toBeLessThanOrEqual(1);
    expect(config.rules).toBeDefined();
    expect(config.modelMap).toBeDefined();
    expect(config.modelMap.admin).toBeDefined();
    expect(config.modelMap.chat).toBeDefined();
    expect(config.modelMap.technical).toBeDefined();
    expect(config.modelMap.analysis).toBeDefined();
  });
});

import { describe, expect, it } from "vitest";
import { classifyTask, getDefaultConfig, resolveModelFromClassification } from "./classifier.js";

describe("task-classifier integration", () => {
  const config = getDefaultConfig();

  describe("full pipeline: classify → resolve model", () => {
    it("routes a code fix request to claude sonnet via subagent", () => {
      const classification = classifyTask("fix the bug in src/auth.ts where login fails", config);
      const resolution = resolveModelFromClassification(classification, config);
      expect(resolution.model).toBe("anthropic/claude-sonnet-4-6");
      expect(resolution.mode).toBe("subagent");
    });

    it("routes a greeting to gemini flash directly", () => {
      const classification = classifyTask("hello! how are you doing today?", config);
      const resolution = resolveModelFromClassification(classification, config);
      expect(resolution.model).toBe("google/gemini-2.5-flash");
      expect(resolution.mode).toBe("direct");
    });

    it("routes an architecture review to claude opus via subagent", () => {
      const classification = classifyTask(
        "review the architecture and suggest how to refactor the auth module",
        config,
      );
      const resolution = resolveModelFromClassification(classification, config);
      expect(resolution.model).toBe("anthropic/claude-opus-4-6");
      expect(resolution.mode).toBe("subagent");
    });

    it("routes a status check to gemini flash directly", () => {
      const classification = classifyTask("what's the heartbeat status?", config);
      const resolution = resolveModelFromClassification(classification, config);
      expect(resolution.model).toBe("google/gemini-2.5-flash");
      expect(resolution.mode).toBe("direct");
    });
  });

  describe("confidence threshold behavior", () => {
    it("high confidence tasks exceed threshold", () => {
      const result = classifyTask(
        "fix the error: stack trace in main.ts ```\nconsole.log()\n```",
        config,
      );
      expect(result.confidence).toBeGreaterThanOrEqual(config.confidenceThreshold);
    });

    it("ambiguous tasks fall below threshold", () => {
      const result = classifyTask("help me", config);
      expect(result.confidence).toBeLessThan(config.confidenceThreshold);
    });
  });

  describe("context enrichment", () => {
    it("exec-heavy sessions boost technical classification", () => {
      const noContext = classifyTask("check this", config);
      const execContext = classifyTask("check this", config, {
        toolHistory: ["exec", "exec", "exec", "exec"],
      });
      expect(
        execContext.category === "technical" || execContext.confidence > noContext.confidence,
      ).toBe(true);
    });
  });
});

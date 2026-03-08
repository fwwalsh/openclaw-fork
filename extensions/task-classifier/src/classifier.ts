export type TaskCategory = "admin" | "chat" | "technical" | "analysis" | "repetitive";

export type TaskClassification = {
  category: TaskCategory;
  confidence: number;
  suggestedModel: string;
  suggestedMode: "direct" | "subagent";
  reasoning: string;
};

export type ClassifierRule = {
  patterns: string[];
  fileExtensions?: string[];
  toolHistory?: string[];
};

export type ClassifierConfig = {
  enabled: boolean;
  confidenceThreshold: number;
  rules: Partial<Record<TaskCategory, ClassifierRule>>;
  modelMap: Record<TaskCategory, string>;
};

export function classifyTask(
  message: string,
  config: ClassifierConfig,
  context?: { toolHistory?: string[]; attachments?: string[] },
): TaskClassification {
  const lowerMessage = message.toLowerCase();
  const scores: Record<string, number> = {};

  for (const [category, rule] of Object.entries(config.rules)) {
    if (!rule) continue;
    let score = 0;

    // Count pattern matches (case-insensitive)
    for (const pattern of rule.patterns) {
      if (lowerMessage.includes(pattern.toLowerCase())) {
        score += 1;
      }
    }

    // Check file extensions with regex, weighted 1.5x
    if (rule.fileExtensions) {
      for (const ext of rule.fileExtensions) {
        const escaped = ext.replace(".", "\\.");
        const regex = new RegExp(`\\w+${escaped}\\b`, "i");
        if (regex.test(message)) {
          score += 1.5;
        }
      }
    }

    // Boost from tool history, 0.5 per occurrence
    if (rule.toolHistory && context?.toolHistory) {
      for (const tool of rule.toolHistory) {
        for (const historyItem of context.toolHistory) {
          if (historyItem === tool) {
            score += 0.5;
          }
        }
      }
    }

    scores[category] = score;
  }

  // Find winning category
  const sortedCategories = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  const bestCategory =
    sortedCategories.length > 0 && sortedCategories[0][1] > 0 ? sortedCategories[0][0] : "chat";
  const bestScore = sortedCategories.length > 0 ? sortedCategories[0][1] : 0;
  const secondBestScore = sortedCategories.length > 1 ? sortedCategories[1][1] : 0;

  // Calculate confidence
  let confidence: number;
  if (bestScore === 0) {
    confidence = 0.3;
  } else {
    const margin = bestScore - secondBestScore;
    const absoluteBonus = Math.min(bestScore / 5, 0.3);
    const marginBonus = Math.min(margin / 3, 0.4);
    confidence = Math.min(0.3 + absoluteBonus + marginBonus, 1.0);
  }

  // Determine mode
  const suggestedMode: "direct" | "subagent" =
    bestCategory === "technical" || bestCategory === "analysis" ? "subagent" : "direct";

  const suggestedModel = config.modelMap[bestCategory as TaskCategory] || config.modelMap.chat;

  return {
    category: bestCategory as TaskCategory,
    confidence,
    suggestedModel,
    suggestedMode,
    reasoning: `Classified as ${bestCategory} with score ${bestScore.toFixed(1)}, confidence ${confidence.toFixed(2)}`,
  };
}

export function resolveModelFromClassification(
  classification: TaskClassification,
  config: ClassifierConfig,
): { model: string; mode: "direct" | "subagent" } {
  return {
    model: config.modelMap[classification.category] || config.modelMap.chat,
    mode: classification.suggestedMode,
  };
}

export function getDefaultConfig(): ClassifierConfig {
  return {
    enabled: true,
    confidenceThreshold: 0.8,
    rules: {
      technical: {
        patterns: ["```", "error:", "stack trace", "fix ", "debug"],
        fileExtensions: [".ts", ".py", ".js", ".rs", ".go", ".c", ".cpp", ".java", ".rb", ".sh"],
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
}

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
  _message: string,
  _config: ClassifierConfig,
  _context?: { toolHistory?: string[]; attachments?: string[] },
): TaskClassification {
  throw new Error("Not implemented");
}

export function resolveModelFromClassification(
  _classification: TaskClassification,
  _config: ClassifierConfig,
): { model: string; mode: "direct" | "subagent" } {
  throw new Error("Not implemented");
}

export function getDefaultConfig(): ClassifierConfig {
  throw new Error("Not implemented");
}

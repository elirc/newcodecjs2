import type { ID, Issue } from "./types";

export type RuleAction =
  | { type: "assign_to_member"; params: { memberId: ID } }
  | { type: "post_to_slack"; params: { webhookUrl: string; message: string } }
  | { type: "add_label"; params: { labelId: ID } };

export interface WorkflowRule {
  id: ID;
  teamId: ID;
  name: string;
  enabled: boolean;
  trigger: { field: keyof Issue; value: unknown };
  action: RuleAction;
}

export interface WorkflowEffect {
  issuePatch?: Partial<Issue>;
  webhookCall?: { url: string; body: Record<string, unknown> };
}

export function evaluateRules(before: Issue, after: Issue, rules: WorkflowRule[]): WorkflowEffect[] {
  return rules.flatMap((rule) => {
    if (!rule.enabled) return [];
    const changed = before[rule.trigger.field] !== after[rule.trigger.field];
    const matches = after[rule.trigger.field] === rule.trigger.value;
    if (!changed || !matches) return [];
    return [actionToEffect(after, rule.action)];
  });
}

function actionToEffect(issue: Issue, action: RuleAction): WorkflowEffect {
  switch (action.type) {
    case "assign_to_member":
      return { issuePatch: { assigneeMemberId: action.params.memberId } };
    case "add_label":
      return { issuePatch: { labelIds: Array.from(new Set([...issue.labelIds, action.params.labelId])) } };
    case "post_to_slack":
      return { webhookCall: { url: action.params.webhookUrl, body: { text: action.params.message, issue } } };
  }
}


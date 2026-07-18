import type { Agent, Conversation, Team } from "./types";

export function assignRoundRobin(input: {
  conversation: Conversation;
  team: Team;
  agents: Agent[];
}): { conversation: Conversation; team: Team } {
  if (!input.team.autoAssignEnabled || input.team.agentIds.length === 0) {
    return { conversation: { ...input.conversation, assignedTeamId: input.team.id }, team: input.team };
  }

  const availableAgents = input.team.agentIds
    .map((agentId) => input.agents.find((agent) => agent.id === agentId))
    .filter((agent): agent is Agent => Boolean(agent && agent.isOnline));

  if (availableAgents.length === 0) {
    return { conversation: { ...input.conversation, assignedTeamId: input.team.id }, team: input.team };
  }

  const agent = availableAgents[input.team.roundRobinIndex % availableAgents.length];
  return {
    conversation: { ...input.conversation, assignedTeamId: input.team.id, assignedAgentId: agent.id },
    team: { ...input.team, roundRobinIndex: input.team.roundRobinIndex + 1 }
  };
}

export function snoozeConversation(conversation: Conversation, until: string): Conversation {
  return { ...conversation, status: "snoozed", snoozedUntil: until };
}

export function resurfaceSnoozed(conversations: Conversation[], now: string): Conversation[] {
  return conversations.map((conversation) =>
    conversation.status === "snoozed" && conversation.snoozedUntil && conversation.snoozedUntil <= now
      ? { ...conversation, status: "open", snoozedUntil: null }
      : conversation
  );
}


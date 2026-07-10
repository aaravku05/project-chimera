/**
 * Project Chimera — Frontend TypeScript Interfaces
 * =================================================
 * Mirrors the backend Pydantic models for type-safe API calls.
 */

// ── Enums ────────────────────────────────────────────────────────────────

export type CognitionStatus = 'idle' | 'reasoning' | 'executing' | 'waiting' | 'completed' | 'error';

export type NodeType = 'concept' | 'fact' | 'memory' | 'goal' | 'task' | 'observation' | 'artifact';

export type EdgeRelation =
  | 'relates_to'
  | 'causes'
  | 'supports'
  | 'contradicts'
  | 'depends_on'
  | 'derived_from'
  | 'part_of'
  | 'precedes'
  | 'instance_of';

export type AgentStatus = 'pending' | 'streaming' | 'success' | 'failed' | 'cancelled';

// ── Domain Entities ──────────────────────────────────────────────────────

export interface GraphNode {
  id: string;
  label: string;
  node_type: NodeType;
  content: string;
  metadata: Record<string, unknown>;
  embedding_ref: string | null;
  weight: number;
  created_at: string;
  updated_at: string;
}

export interface GraphEdge {
  id: string;
  source_id: string;
  target_id: string;
  relation: EdgeRelation;
  weight: number;
  metadata: Record<string, unknown>;
  created_at: string;
}

export interface CognitionState {
  id: string;
  session_id: string;
  status: CognitionStatus;
  current_goal: string | null;
  active_context: string;
  working_memory: string[];
  reasoning_trace: string[];
  turn_count: number;
  token_budget_remaining: number;
  metadata: Record<string, unknown>;
  created_at: string;
  updated_at: string;
}

export interface ToolCall {
  name: string;
  arguments: Record<string, unknown>;
  result: string | null;
}

export interface AgentResponse {
  id: string;
  agent_id: string;
  cognition_state_id: string;
  status: AgentStatus;
  response_text: string;
  reasoning_trace: string[];
  tool_calls: ToolCall[];
  confidence: number;
  tokens_used: number;
  latency_ms: number;
  error_message: string | null;
  created_at: string;
}

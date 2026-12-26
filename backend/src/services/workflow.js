// The DAG workflow engine: resolves a student's route and drives node approvals/corrections.
// It only mutates the in-memory application document; callers save it.
import { APPLICATION_STATUS as STATUS, DECISIONS, END_NODE_ID, START_NODE_ID } from '../constants.js';
import { User } from '../models/User.js';
import { badRequest, conflict } from '../utils/httpError.js';
import {
  annotateEdges,
  getReadyNodeIds,
  normalizeWorkflowToGraph,
  resolveActiveSubgraph,
  topologicalSort,
} from './workflowGraph.js';

const toId = (value) => String(value?._id ?? value ?? '');

// Synthesizes linear active edges for legacy pre-Level-3 applications without stored edges.
export function effectiveEdges(application) {
  if (Array.isArray(application.edges) && application.edges.length > 0) return application.edges;
  const stages = application.stages || [];
  if (stages.length === 0) return [];
  const edges = [];
  let prev = START_NODE_ID;
  stages.forEach((stage, i) => {
    const id = stage.nodeId || `n_${i + 1}`;
    edges.push({ id: `e_${prev}_${id}`, from: prev, to: id, active: true, conditionLabel: 'Always', conditionColor: '#64748b' });
    prev = id;
  });
  edges.push({ id: `e_${prev}_${END_NODE_ID}`, from: prev, to: END_NODE_ID, active: true, conditionLabel: 'Always', conditionColor: '#64748b' });
  return edges;
}

// Ensures every stage has a nodeId (for legacy docs created before Level 3).
function stageNodeId(stage, index) {
  return stage.nodeId || `n_${index + 1}`;
}

// Resolves the form's DAG into concrete stages and active/skipped edges for one student.
export async function buildApplicationWorkflow(form, student) {
  const graph = normalizeWorkflowToGraph(form.workflow, form.issuer);
  const resolved = resolveActiveSubgraph(graph, { year: student.year, department: student.department });
  if (!resolved.reachesEnd || resolved.activeNodeIds.size === 0 || resolved.deadEndNodeIds.length > 0) {
    throw conflict('This form has no valid approval path matching your department and year.');
  }

  const stageNodes = graph.nodes.filter((n) => n.kind !== 'start' && n.kind !== 'end');
  const sortResult = topologicalSort(graph.nodes, graph.edges);
  const orderIndex = sortResult.ok
    ? new Map(sortResult.order.map((id, i) => [id, i]))
    : new Map(graph.nodes.map((n, i) => [n.id, i]));
  stageNodes.sort((a, b) => (orderIndex.get(a.id) ?? 0) - (orderIndex.get(b.id) ?? 0));

  const officeIds = [
    ...new Set(stageNodes.map((n) => toId(n.kind === 'student_department' ? student.department : n.office)).filter(Boolean)),
  ];
  const conditionDeptIds = [
    ...new Set(
      graph.edges.flatMap((e) =>
        (e.condition?.rules || []).filter((r) => r.field === 'department').flatMap((r) => r.values.map(toId))
      )
    ),
  ];
  const lookupIds = [...new Set([...officeIds, ...conditionDeptIds])];
  const users = await User.find({ _id: { $in: lookupIds } }).select('_id name isActive').lean();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const deptNames = new Map(users.map((u) => [String(u._id), u.name]));

  const stages = stageNodes.map((node) => {
    const officeId = toId(node.kind === 'student_department' ? student.department : node.office);
    const office = byId.get(officeId);
    const isActive = resolved.activeNodeIds.has(node.id);
    if (isActive && (!office || !office.isActive)) {
      throw conflict('This form cannot be submitted: an office in your approval path is no longer active.');
    }
    return {
      nodeId: node.id,
      kind: node.kind,
      office: office?._id ?? node.office ?? student.department,
      officeName: office?.name ?? 'Removed office',
      position: node.position ?? { x: 0, y: 0 },
      status: isActive ? 'waiting' : 'skipped',
    };
  });

  const annotated = annotateEdges(graph.edges, deptNames).map((edge) => ({
    id: edge.id,
    from: edge.from,
    to: edge.to,
    active: resolved.activeEdgeIds.has(edge.id),
    conditionLabel: edge.conditionLabel,
    conditionColor: edge.conditionColor,
  }));

  const ready = new Set(getReadyNodeIds(stages, annotated));
  for (const stage of stages) {
    if (ready.has(stage.nodeId)) stage.status = 'pending';
  }

  return { stages, edges: annotated };
}

// Appends one entry to the application's history.
function record(application, action, actorName, at, extra = {}) {
  application.history.push({ action, actorName, at, ...extra });
}

function finish(application, status) {
  application.status = status;
  application.activeKey = undefined;
}

export function recordSubmission(application, studentName, at = new Date()) {
  record(application, 'submitted', studentName, at);
}

// Returns true if approving `nodeId` finishes the entire application (no other pending/waiting stages remain).
export function willCompleteOnApprove(application, nodeId) {
  return application.stages.every((stage, idx) => {
    const id = stageNodeId(stage, idx);
    if (id === nodeId) return true;
    return stage.status !== 'pending' && stage.status !== 'waiting' && stage.status !== 'correction_requested';
  });
}

// Finds the exact pending stage an office is acting on.
export function findPendingStage(application, { nodeId, officeId }) {
  const candidates = application.stages
    .map((stage, index) => ({ stage, index, id: stageNodeId(stage, index) }))
    .filter((entry) => entry.stage.status === 'pending' && (!officeId || toId(entry.stage.office) === toId(officeId)));

  if (nodeId) {
    return candidates.find((entry) => entry.id === nodeId) ?? null;
  }
  return candidates.length === 1 ? candidates[0] : candidates[0] ?? null;
}

export function applyDecision(application, { decision, remarks, actorName, nodeId, officeId, at = new Date() }) {
  if (application.status !== STATUS.IN_REVIEW) throw conflict('This application is not waiting for a decision.');
  if (!DECISIONS.includes(decision)) throw badRequest('Unknown decision.');
  if (decision !== 'approve' && !remarks) throw badRequest('Please add remarks explaining your decision.');

  const target = findPendingStage(application, { nodeId, officeId });
  if (!target) throw conflict('This stage is not currently waiting for a decision.');

  const { stage, index, id: targetId } = target;
  stage.remarks = remarks;
  stage.decidedAt = at;

  if (decision === 'reject') {
    stage.status = 'rejected';
    for (const other of application.stages) {
      if (other !== stage && (other.status === 'pending' || other.status === 'waiting')) {
        other.status = 'cancelled';
      }
    }
    record(application, 'rejected', actorName, at, { stageIndex: index, nodeId: targetId, officeName: stage.officeName, remarks });
    finish(application, STATUS.REJECTED);
    return { unlockedNodeIds: [], completed: false };
  }

  if (decision === 'request_correction') {
    // Already-approved nodes stay approved; downstream waiting nodes remain paused.
    // Application status flips to correction_requested so pending siblings cannot approve stale edits.
    stage.status = 'correction_requested';
    record(application, 'correction_requested', actorName, at, {
      stageIndex: index,
      nodeId: targetId,
      officeName: stage.officeName,
      remarks,
    });
    application.status = STATUS.CORRECTION;
    return { unlockedNodeIds: [], completed: false };
  }

  stage.status = 'approved';
  record(application, 'approved', actorName, at, { stageIndex: index, nodeId: targetId, officeName: stage.officeName, remarks });

  const edges = effectiveEdges(application);
  const normalizedStages = application.stages.map((s, i) => ({ nodeId: stageNodeId(s, i), status: s.status }));
  const readyIds = new Set(getReadyNodeIds(normalizedStages, edges));
  const unlockedNodeIds = [];
  application.stages.forEach((s, i) => {
    const id = stageNodeId(s, i);
    if (readyIds.has(id)) {
      s.status = 'pending';
      unlockedNodeIds.push(id);
    }
  });

  const stillOpen = application.stages.some((s) => s.status === 'pending' || s.status === 'waiting');
  if (!stillOpen) {
    record(application, 'completed', actorName, at, { stageIndex: index, nodeId: targetId, officeName: stage.officeName });
    finish(application, STATUS.COMPLETED);
    application.completedAt = at;
    return { unlockedNodeIds, completed: true };
  }

  return { unlockedNodeIds, completed: false };
}

// After a correction, the application returns to the stage(s) that asked for it;
// already-approved stages stay approved, and paused sibling pending stages resume.
export function applyResubmission(application, { answers, studentName, at = new Date() }) {
  if (application.status !== STATUS.CORRECTION) throw conflict('No correction has been requested.');
  record(application, 'resubmitted', studentName, at, { previousAnswers: application.toObject().answers });
  application.answers = answers;
  application.status = STATUS.IN_REVIEW;
  for (const stage of application.stages) {
    if (stage.status === 'correction_requested') {
      stage.status = 'pending';
      stage.decidedAt = undefined;
      stage.remarks = undefined;
    }
  }
}

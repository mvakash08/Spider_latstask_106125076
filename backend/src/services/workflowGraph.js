// Pure DAG representation, cycle detection, reachability, cohort verification, layout, and resolution.
import { END_NODE_ID, NODE_KINDS, START_NODE_ID, YEARS } from '../constants.js';
import {
  assignConditionColors,
  evaluateCondition,
  formatConditionLabel,
  normalizeCondition,
  validateCondition,
} from './workflowCondition.js';

export const MAX_WORKFLOW_NODES = 15; // excluding start/end
export const MAX_WORKFLOW_EDGES = 40;

const toId = (value) => String(value?._id ?? value ?? '');

export function isGraphWorkflow(workflow) {
  return Boolean(workflow && !Array.isArray(workflow) && Array.isArray(workflow.nodes) && Array.isArray(workflow.edges));
}

// Computes readable x/y coordinates layered by topological depth.
// Works even when edges contain a cycle (places leftover nodes in a trailing column).
export function computeLayout(nodes, edges) {
  const ids = new Set(nodes.map((n) => n.id));
  const outgoing = new Map([...ids].map((id) => [id, []]));
  const inDegree = new Map([...ids].map((id) => [id, 0]));

  for (const edge of edges) {
    if (!ids.has(edge.from) || !ids.has(edge.to)) continue;
    outgoing.get(edge.from).push(edge.to);
    inDegree.set(edge.to, inDegree.get(edge.to) + 1);
  }

  const depth = new Map();
  const queue = [];
  for (const node of nodes) {
    if (inDegree.get(node.id) === 0) {
      queue.push(node.id);
      depth.set(node.id, 0);
    }
  }
  const visited = [];
  while (queue.length > 0) {
    const id = queue.shift();
    visited.push(id);
    for (const next of outgoing.get(id)) {
      depth.set(next, Math.max(depth.get(next) ?? 0, depth.get(id) + 1));
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) queue.push(next);
    }
  }

  const fallbackDepth = visited.length ? Math.max(...depth.values()) + 1 : 1;
  for (const node of nodes) {
    if (!depth.has(node.id)) {
      depth.set(node.id, node.kind === 'start' ? 0 : node.kind === 'end' ? fallbackDepth + 1 : fallbackDepth);
    }
  }

  // Push END strictly to the rightmost column.
  if (depth.has(END_NODE_ID)) {
    const maxNonEnd = Math.max(0, ...[...depth.entries()].filter(([id]) => id !== END_NODE_ID).map(([, d]) => d));
    depth.set(END_NODE_ID, Math.max(depth.get(END_NODE_ID), maxNonEnd + 1));
  }

  const columns = new Map();
  for (const node of nodes) {
    const col = depth.get(node.id);
    if (!columns.has(col)) columns.set(col, []);
    columns.get(col).push(node.id);
  }

  const positions = new Map();
  for (const [col, colIds] of columns.entries()) {
    const totalHeight = (colIds.length - 1) * 140;
    colIds.forEach((id, row) => {
      positions.set(id, { x: col * 280, y: Math.round(row * 140 - totalHeight / 2) + 180 });
    });
  }

  return nodes.map((node) => ({ ...node, position: positions.get(node.id) }));
}

// Converts a legacy linear stage list into an equivalent DAG.
export function linearToGraph(stages = []) {
  const nodes = [{ id: START_NODE_ID, kind: 'start' }];
  const edges = [];
  let prev = START_NODE_ID;

  stages.forEach((stage, index) => {
    const nodeId = `n_${index + 1}`;
    const kind = stage.type === 'student_department' || stage.kind === 'student_department' ? 'student_department' : 'office';
    nodes.push(kind === 'office' ? { id: nodeId, kind, office: stage.office } : { id: nodeId, kind });
    edges.push({ id: `e_${prev}_${nodeId}`, from: prev, to: nodeId, condition: null });
    prev = nodeId;
  });

  nodes.push({ id: END_NODE_ID, kind: 'end' });
  edges.push({ id: `e_${prev}_${END_NODE_ID}`, from: prev, to: END_NODE_ID, condition: null });

  return { nodes: computeLayout(nodes, edges), edges };
}

export function normalizeWorkflowToGraph(workflow, issuerId) {
  if (isGraphWorkflow(workflow)) {
    return {
      nodes: workflow.nodes.map((n) => ({
        id: String(n.id),
        kind: n.kind,
        ...(n.kind === 'office' ? { office: n.office } : {}),
        ...(n.position ? { position: { x: Number(n.position.x) || 0, y: Number(n.position.y) || 0 } } : {}),
      })),
      edges: workflow.edges.map((e) => ({
        id: String(e.id),
        from: String(e.from),
        to: String(e.to),
        condition: normalizeCondition(e.condition),
      })),
    };
  }
  const list = Array.isArray(workflow) && workflow.length > 0 ? workflow : [{ type: 'office', office: issuerId }];
  return linearToGraph(list);
}

// Kahn's topological sort; when cyclic, peels zero-in-degree and zero-out-degree nodes
// so only nodes and edges genuinely participating in cycle(s) are highlighted.
export function topologicalSort(nodes, edges) {
  const ids = new Set(nodes.map((n) => n.id));
  const validEdges = edges.filter((e) => ids.has(e.from) && ids.has(e.to));
  const outgoing = new Map([...ids].map((id) => [id, []]));
  const incoming = new Map([...ids].map((id) => [id, []]));
  const inDegree = new Map([...ids].map((id) => [id, 0]));

  for (const edge of validEdges) {
    outgoing.get(edge.from).push(edge.to);
    incoming.get(edge.to).push(edge.from);
    inDegree.set(edge.to, inDegree.get(edge.to) + 1);
  }

  const queue = [...ids].filter((id) => inDegree.get(id) === 0);
  const order = [];
  while (queue.length > 0) {
    const id = queue.shift();
    order.push(id);
    for (const next of outgoing.get(id)) {
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) queue.push(next);
    }
  }

  if (order.length === ids.size) return { ok: true, order, cycleNodeIds: [], cycleEdgeIds: [] };

  // Bidirectional peeling leaves only the cyclic core.
  const remaining = new Set(ids);
  let changed = true;
  while (changed) {
    changed = false;
    for (const id of [...remaining]) {
      const hasIn = incoming.get(id).some((src) => remaining.has(src));
      const hasOut = outgoing.get(id).some((dst) => remaining.has(dst));
      if (!hasIn || !hasOut) {
        remaining.delete(id);
        changed = true;
      }
    }
  }

  const cycleNodeIds = [...remaining];
  const cycleEdgeIds = validEdges.filter((e) => remaining.has(e.from) && remaining.has(e.to)).map((e) => e.id);
  return { ok: false, order: [], cycleNodeIds, cycleEdgeIds };
}

function bfsReachable(startId, adj) {
  const visited = new Set([startId]);
  const queue = [startId];
  while (queue.length > 0) {
    const current = queue.shift();
    for (const next of adj.get(current) || []) {
      if (!visited.has(next)) {
        visited.add(next);
        queue.push(next);
      }
    }
  }
  return visited;
}

function buildAdjacency(nodeIds, edges, reverse = false) {
  const adj = new Map([...nodeIds].map((id) => [id, []]));
  for (const edge of edges) {
    const a = reverse ? edge.to : edge.from;
    const b = reverse ? edge.from : edge.to;
    if (adj.has(a) && adj.has(b)) adj.get(a).push(b);
  }
  return adj;
}

function nodeDisplayName(node, officeNames) {
  if (!node) return 'Unknown node';
  if (node.kind === 'start') return 'Start';
  if (node.kind === 'end') return 'Completed';
  if (node.kind === 'student_department') return "Student's department";
  return officeNames.get(toId(node.office)) || 'Office';
}

function formatCohortSummary(cohorts) {
  const years = [...new Set(cohorts.map((c) => c.year))].sort((a, b) => a - b);
  const yearLabel =
    years.length === 4
      ? 'All years'
      : years.length === 1
        ? `Year ${years[0]}`
        : `Years ${years.join(', ')}`;
  const depts = [...new Set(cohorts.map((c) => c.deptName))];
  const deptLabel = depts.length === 1 ? depts[0] : `${depts.length} dept group(s)`;
  return `${yearLabel} · ${deptLabel}`;
}

export function resolveActiveSubgraph(graph, student) {
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  const matchedEdges = graph.edges.filter(
    (e) => nodeIds.has(e.from) && nodeIds.has(e.to) && evaluateCondition(e.condition, student)
  );
  const forward = buildAdjacency(nodeIds, matchedEdges, false);
  const reachableFromStart = nodeIds.has(START_NODE_ID) ? bfsReachable(START_NODE_ID, forward) : new Set();

  const backward = buildAdjacency(
    nodeIds,
    matchedEdges.filter((e) => reachableFromStart.has(e.from)),
    true
  );
  const reachesEnd = reachableFromStart.has(END_NODE_ID);
  const canReachEnd = nodeIds.has(END_NODE_ID) ? bfsReachable(END_NODE_ID, backward) : new Set();

  // Active edges: condition matched AND source was reached from START.
  const activeEdgeIds = new Set();
  const deadEndNodeIds = [];
  for (const id of reachableFromStart) {
    if (id !== START_NODE_ID && id !== END_NODE_ID && !canReachEnd.has(id)) deadEndNodeIds.push(id);
  }
  for (const edge of matchedEdges) {
    if (reachableFromStart.has(edge.from) && (edge.to === END_NODE_ID || reachableFromStart.has(edge.to))) {
      activeEdgeIds.add(edge.id);
    }
  }

  const activeNodeIds = new Set(
    [...reachableFromStart].filter((id) => id !== START_NODE_ID && id !== END_NODE_ID)
  );

  return { matchedEdges, activeEdgeIds, activeNodeIds, reachableFromStart, deadEndNodeIds, reachesEnd };
}

// Full static + per-cohort verification before a form can be saved or issued.
export function validateWorkflowGraph(graph, options = {}) {
  const {
    audience = { departments: [], years: [] },
    activeOfficeIds = null,
    activeDepartmentIds = null,
    officeNames = new Map(),
    departmentNames = new Map(),
  } = options;

  const errors = [];
  const errorNodeIds = new Set();
  const errorEdgeIds = new Set();

  if (!isGraphWorkflow(graph)) {
    return { valid: false, errors: ['Workflow must contain nodes and edges.'], errorNodeIds: [], errorEdgeIds: [], order: [] };
  }

  const { nodes, edges } = graph;
  const starts = nodes.filter((n) => n?.kind === 'start');
  const ends = nodes.filter((n) => n?.kind === 'end');
  const stageNodes = nodes.filter((n) => n && n.kind !== 'start' && n.kind !== 'end');

  if (starts.length !== 1 || starts[0].id !== START_NODE_ID) {
    errors.push('Workflow must have exactly one Start node.');
  }
  if (ends.length !== 1 || ends[0].id !== END_NODE_ID) {
    errors.push('Workflow must have exactly one Completed (End) node.');
  }
  if (stageNodes.length === 0) {
    errors.push('Add at least one department or office stage to the workflow.');
  }
  if (stageNodes.length > MAX_WORKFLOW_NODES) {
    errors.push(`Workflow can have at most ${MAX_WORKFLOW_NODES} stage nodes.`);
  }
  if (edges.length > MAX_WORKFLOW_EDGES) {
    errors.push(`Workflow can have at most ${MAX_WORKFLOW_EDGES} edges.`);
  }

  const nodeMap = new Map();
  const seenStageKeys = new Map();
  for (const node of nodes) {
    if (!node || typeof node.id !== 'string' || !node.id.trim()) {
      errors.push('Every node must have a valid ID.');
      continue;
    }
    if (!NODE_KINDS.includes(node.kind)) {
      errors.push(`Node "${node.id}" has an unsupported kind "${node.kind}".`);
      errorNodeIds.add(node.id);
      continue;
    }
    if (nodeMap.has(node.id)) {
      errors.push(`Duplicate node ID "${node.id}".`);
      errorNodeIds.add(node.id);
      continue;
    }
    nodeMap.set(node.id, node);

    if (node.kind === 'office') {
      const officeId = toId(node.office);
      if (!officeId) {
        errors.push(`Stage node "${node.id}" is missing its office.`);
        errorNodeIds.add(node.id);
      } else if (activeOfficeIds && !activeOfficeIds.has(officeId)) {
        errors.push(`Stage "${nodeDisplayName(node, officeNames)}" references an inactive or unknown office.`);
        errorNodeIds.add(node.id);
      } else {
        const key = `office:${officeId}`;
        if (seenStageKeys.has(key)) {
          errors.push(`"${nodeDisplayName(node, officeNames)}" appears more than once in the workflow.`);
          errorNodeIds.add(node.id);
          errorNodeIds.add(seenStageKeys.get(key));
        } else {
          seenStageKeys.set(key, node.id);
        }
      }
    } else if (node.kind === 'student_department') {
      const key = 'student_department';
      if (seenStageKeys.has(key)) {
        errors.push("Student's department can only appear once in the workflow.");
        errorNodeIds.add(node.id);
        errorNodeIds.add(seenStageKeys.get(key));
      } else {
        seenStageKeys.set(key, node.id);
      }
    }
  }

  const edgeIds = new Set();
  const pairs = new Set();
  const validatedEdges = [];
  const referencedDeptIds = new Set();

  for (const edge of edges) {
    if (!edge || typeof edge.id !== 'string' || !edge.id.trim()) {
      errors.push('Every edge must have a valid ID.');
      continue;
    }
    if (edgeIds.has(edge.id)) {
      errors.push(`Duplicate edge ID "${edge.id}".`);
      errorEdgeIds.add(edge.id);
      continue;
    }
    edgeIds.add(edge.id);

    if (!nodeMap.has(edge.from) || !nodeMap.has(edge.to)) {
      errors.push(`Connection "${edge.id}" references a missing node.`);
      errorEdgeIds.add(edge.id);
      continue;
    }
    if (edge.from === edge.to) {
      errors.push(`Self-loop detected on "${nodeDisplayName(nodeMap.get(edge.from), officeNames)}".`);
      errorNodeIds.add(edge.from);
      errorEdgeIds.add(edge.id);
      continue;
    }
    if (edge.to === START_NODE_ID) {
      errors.push('Nothing can connect back into Start.');
      errorEdgeIds.add(edge.id);
      continue;
    }
    if (edge.from === END_NODE_ID) {
      errors.push('Completed (End) cannot have outgoing connections.');
      errorEdgeIds.add(edge.id);
      continue;
    }
    if (edge.from === START_NODE_ID && edge.to === END_NODE_ID) {
      errors.push('Connect Start through at least one office stage before Completed.');
      errorEdgeIds.add(edge.id);
      continue;
    }

    const pairKey = `${edge.from}->${edge.to}`;
    if (pairs.has(pairKey)) {
      errors.push(
        `Duplicate connection from "${nodeDisplayName(nodeMap.get(edge.from), officeNames)}" to "${nodeDisplayName(nodeMap.get(edge.to), officeNames)}". Combine conditions using ANY/ALL on one edge.`
      );
      errorEdgeIds.add(edge.id);
      continue;
    }
    pairs.add(pairKey);

    try {
      const condition = validateCondition(edge.condition, { activeDepartmentIds });
      if (condition) {
        for (const rule of condition.rules) {
          if (rule.field === 'department') rule.values.forEach((id) => referencedDeptIds.add(String(id)));
        }
      }
      validatedEdges.push({ ...edge, condition });
    } catch (err) {
      errors.push(err.message);
      errorEdgeIds.add(edge.id);
    }
  }

  // Structural DAG checks: cycle detection + reachability from Start and to End.
  const sortResult = topologicalSort(nodes, validatedEdges);
  if (!sortResult.ok) {
    const names = sortResult.cycleNodeIds.map((id) => nodeDisplayName(nodeMap.get(id), officeNames)).join(', ');
    errors.push(`Cycle detected involving: ${names}. Workflows must not contain loops.`);
    sortResult.cycleNodeIds.forEach((id) => errorNodeIds.add(id));
    sortResult.cycleEdgeIds.forEach((id) => errorEdgeIds.add(id));
  }

  if (nodeMap.has(START_NODE_ID)) {
    const fromStart = bfsReachable(START_NODE_ID, buildAdjacency(nodeMap.keys(), validatedEdges, false));
    for (const node of stageNodes) {
      if (nodeMap.has(node.id) && !fromStart.has(node.id)) {
        errors.push(`"${nodeDisplayName(node, officeNames)}" is unreachable from Start.`);
        errorNodeIds.add(node.id);
      }
    }
  }

  if (nodeMap.has(END_NODE_ID)) {
    const toEnd = bfsReachable(END_NODE_ID, buildAdjacency(nodeMap.keys(), validatedEdges, true));
    for (const node of stageNodes) {
      if (nodeMap.has(node.id) && !toEnd.has(node.id)) {
        errors.push(`"${nodeDisplayName(node, officeNames)}" has no path to Completed.`);
        errorNodeIds.add(node.id);
      }
    }
  }

  // Per-cohort completeness check across every distinct eligible (year, department) profile.
  if (sortResult.ok && errors.length === 0) {
    const eligibleYears = audience.years?.length ? [...new Set(audience.years.map(Number))] : YEARS;
    const deptClasses = audience.departments?.length
      ? [...new Set(audience.departments.map(toId))].map((id) => ({
          id,
          name: departmentNames.get(id) || 'Selected dept',
        }))
      : [
          ...[...referencedDeptIds].map((id) => ({ id, name: departmentNames.get(id) || 'Dept' })),
          {
            id: '__other__',
            name: referencedDeptIds.size > 0 ? 'other departments' : 'all departments',
          },
        ];

    const noPathCohorts = [];
    const deadEndByNode = new Map();

    for (const year of eligibleYears) {
      for (const dept of deptClasses) {
        const res = resolveActiveSubgraph({ nodes, edges: validatedEdges }, { year, department: dept.id });
        if (!res.reachesEnd || res.activeNodeIds.size === 0) {
          noPathCohorts.push({ year, deptName: dept.name });
        }
        for (const nodeId of res.deadEndNodeIds) {
          errorNodeIds.add(nodeId);
          if (!deadEndByNode.has(nodeId)) deadEndByNode.set(nodeId, []);
          deadEndByNode.get(nodeId).push({ year, deptName: dept.name });
        }
      }
    }

    if (noPathCohorts.length > 0) {
      errors.push(`No complete approval path for ${formatCohortSummary(noPathCohorts)}. Check edge conditions from Start.`);
    }
    for (const [nodeId, cohorts] of deadEndByNode.entries()) {
      errors.push(
        `Dead end at "${nodeDisplayName(nodeMap.get(nodeId), officeNames)}" for ${formatCohortSummary(cohorts)}: no matching outgoing path reaches Completed.`
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
    errorNodeIds: [...errorNodeIds],
    errorEdgeIds: [...errorEdgeIds],
    order: sortResult.ok ? sortResult.order.filter((id) => id !== START_NODE_ID && id !== END_NODE_ID) : [],
  };
}

// Returns edges annotated with labels and deterministic colors for UI and application snapshots.
export function annotateEdges(edges, departmentNames = new Map()) {
  const colors = assignConditionColors(edges);
  return edges.map((edge) => ({
    ...edge,
    conditionLabel: formatConditionLabel(edge.condition, departmentNames),
    conditionColor: colors.get(edge.id),
  }));
}

// Finds active waiting stages whose active incoming dependencies are all satisfied.
export function getReadyNodeIds(stages, edges) {
  const statusById = new Map(stages.map((s) => [s.nodeId, s.status]));
  const activeEdges = edges.filter((e) => e.active !== false);
  const incomingByTarget = new Map();

  for (const edge of activeEdges) {
    if (!incomingByTarget.has(edge.to)) incomingByTarget.set(edge.to, []);
    incomingByTarget.get(edge.to).push(edge.from);
  }

  return stages
    .filter((stage) => stage.status === 'waiting')
    .filter((stage) => {
      const parents = incomingByTarget.get(stage.nodeId) || [];
      if (parents.length === 0) return false;
      return parents.every((parentId) => parentId === START_NODE_ID || statusById.get(parentId) === 'approved');
    })
    .map((stage) => stage.nodeId);
}

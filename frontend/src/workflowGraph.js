// Client-side DAG utilities: layout, condition evaluation, colors, cohort validation, and path previews.
// Mirrors backend workflowCondition.js and workflowGraph.js so the builder validates live before publishing.

export const START_NODE_ID = 'start';
export const END_NODE_ID = 'end';
export const DEFAULT_EDGE_COLOR = '#64748b';
export const CONDITION_COLORS = ['#4f46e5', '#0891b2', '#d97706', '#be185d', '#059669', '#7c3aed', '#ea580c', '#0284c7'];
export const YEARS = [1, 2, 3, 4];

const toId = (value) => String(value?._id ?? value ?? '');

export function isGraphWorkflow(workflow) {
  return Boolean(workflow && !Array.isArray(workflow) && Array.isArray(workflow.nodes) && Array.isArray(workflow.edges));
}

const SHORT_DEPT = {
  'Civil Engineering': 'Civil',
  'Chemical Engineering': 'Chem',
  'Metallurgical and Materials Engineering': 'MME',
  'Computer Science and Engineering': 'CSE',
  'Electrical and Electronics Engineering': 'EEE',
  'Electronics and Communication Engineering': 'ECE',
  'Instrumentation and Control Engineering': 'ICE',
  'Mechanical Engineering': 'Mech',
  'Production Engineering': 'Prod',
};

export function shortDeptLabel(name) {
  const trimmed = String(name || 'Dept').trim();
  return SHORT_DEPT[trimmed] || trimmed;
}

export function normalizeCondition(raw) {
  if (!raw || !Array.isArray(raw.rules) || raw.rules.length === 0) return null;
  const rules = raw.rules
    .map((r) => ({
      field: r.field,
      op: r.op === 'not_in' ? 'not_in' : 'in',
      values: [...new Set((r.values || []).map((v) => (r.field === 'year' ? Number(v) : toId(v))).filter((v) => (r.field === 'year' ? YEARS.includes(v) : Boolean(v))))],
    }))
    .filter((r) => r.values.length > 0);
  if (rules.length === 0) return null;
  return { match: raw.match === 'any' ? 'any' : 'all', rules };
}

function evaluateRule(rule, student) {
  if (rule.field === 'year') {
    const has = rule.values.map(Number).includes(Number(student.year));
    return rule.op === 'not_in' ? !has : has;
  }
  if (rule.field === 'department') {
    const has = rule.values.map(toId).includes(toId(student.department));
    return rule.op === 'not_in' ? !has : has;
  }
  return false;
}

export function evaluateCondition(condition, student) {
  if (!condition || !Array.isArray(condition.rules) || condition.rules.length === 0) return true;
  return condition.match === 'any'
    ? condition.rules.some((r) => evaluateRule(r, student))
    : condition.rules.every((r) => evaluateRule(r, student));
}

function formatYearValues(values) {
  const sorted = [...new Set(values.map(Number))].sort((a, b) => a - b);
  if (sorted.length === 1) return `Year ${sorted[0]}`;
  const isRange = sorted.every((v, i) => i === 0 || v === sorted[i - 1] + 1);
  return isRange && sorted.length >= 2 ? `Years ${sorted[0]}–${sorted[sorted.length - 1]}` : `Years ${sorted.join(', ')}`;
}

export function formatConditionLabel(condition, departmentNames = {}) {
  if (!condition || !Array.isArray(condition.rules) || condition.rules.length === 0) return 'Always';
  const lookup = (id) => (departmentNames instanceof Map ? departmentNames.get(id) : departmentNames?.[id]);
  const parts = condition.rules.map((rule) => {
    if (!rule.values?.length) return 'Incomplete';
    if (rule.field === 'year') {
      const label = formatYearValues(rule.values);
      return rule.op === 'not_in' ? `Not ${label}` : label;
    }
    const names = rule.values.map((id) => shortDeptLabel(lookup(toId(id)) || 'Dept'));
    const list = names.length <= 3 ? names.join(', ') : `${names.slice(0, 2).join(', ')} +${names.length - 2}`;
    return rule.op === 'not_in' ? `Not ${list}` : list;
  });
  return parts.join(condition.match === 'any' ? ' OR ' : ' & ');
}

export function conditionSignature(condition) {
  const norm = normalizeCondition(condition);
  if (!norm) return '';
  const rules = norm.rules
    .map((r) => `${r.field}:${r.op}:${[...r.values].map(String).sort().join(',')}`)
    .sort()
    .join('|');
  return `${norm.match}(${rules})`;
}

export function annotateEdges(edges, departmentNames = {}) {
  const colorBySig = new Map();
  return edges.map((edge) => {
    const sig = conditionSignature(edge.condition);
    let color = DEFAULT_EDGE_COLOR;
    if (sig) {
      if (!colorBySig.has(sig)) colorBySig.set(sig, CONDITION_COLORS[colorBySig.size % CONDITION_COLORS.length]);
      color = colorBySig.get(sig);
    }
    return {
      ...edge,
      conditionLabel: edge.condition ? formatConditionLabel(edge.condition, departmentNames) : edge.conditionLabel || 'Always',
      conditionColor: edge.condition ? color : edge.conditionColor || DEFAULT_EDGE_COLOR,
    };
  });
}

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
  let seen = 0;
  while (queue.length > 0) {
    const id = queue.shift();
    seen += 1;
    for (const next of outgoing.get(id)) {
      depth.set(next, Math.max(depth.get(next) ?? 0, depth.get(id) + 1));
      inDegree.set(next, inDegree.get(next) - 1);
      if (inDegree.get(next) === 0) queue.push(next);
    }
  }

  const fallbackDepth = seen ? Math.max(...depth.values()) + 1 : 1;
  for (const node of nodes) {
    if (!depth.has(node.id)) {
      depth.set(node.id, node.kind === 'start' ? 0 : node.kind === 'end' ? fallbackDepth + 1 : fallbackDepth);
    }
  }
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

export function directWorkflow(issuerId) {
  const nodes = [
    { id: START_NODE_ID, kind: 'start' },
    { id: 'n_direct', kind: 'office', office: String(issuerId) },
    { id: END_NODE_ID, kind: 'end' },
  ];
  const edges = [
    { id: 'e_start_direct', from: START_NODE_ID, to: 'n_direct', condition: null },
    { id: 'e_direct_end', from: 'n_direct', to: END_NODE_ID, condition: null },
  ];
  return { nodes: computeLayout(nodes, edges), edges };
}

export function normalizeWorkflow(rawWorkflow, issuerId) {
  if (isGraphWorkflow(rawWorkflow)) {
    const nodes = rawWorkflow.nodes.map((n) => ({
      id: String(n.id),
      kind: n.kind,
      ...(n.kind === 'office' ? { office: toId(n.office) } : {}),
      ...(n.position ? { position: { x: Number(n.position.x) || 0, y: Number(n.position.y) || 0 } } : {}),
    }));
    const edges = rawWorkflow.edges.map((e) => ({
      id: String(e.id),
      from: String(e.from),
      to: String(e.to),
      condition: normalizeCondition(e.condition),
    }));
    const hasPos = nodes.every((n) => n.position);
    return { nodes: hasPos ? nodes : computeLayout(nodes, edges), edges };
  }
  return directWorkflow(issuerId);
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

export function resolveActiveSubgraph(graph, student) {
  const nodeIds = new Set(graph.nodes.map((n) => n.id));
  const matchedEdges = graph.edges.filter(
    (e) => nodeIds.has(e.from) && nodeIds.has(e.to) && evaluateCondition(e.condition, student)
  );
  const reachableFromStart = nodeIds.has(START_NODE_ID)
    ? bfsReachable(START_NODE_ID, buildAdjacency(nodeIds, matchedEdges, false))
    : new Set();
  const canReachEnd = nodeIds.has(END_NODE_ID)
    ? bfsReachable(END_NODE_ID, buildAdjacency(nodeIds, matchedEdges.filter((e) => reachableFromStart.has(e.from)), true))
    : new Set();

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
  const activeNodeIds = new Set([...reachableFromStart].filter((id) => id !== START_NODE_ID && id !== END_NODE_ID));
  return { activeEdgeIds, activeNodeIds, reachableFromStart, deadEndNodeIds, reachesEnd: reachableFromStart.has(END_NODE_ID) };
}

function formatCohortSummary(cohorts) {
  const years = [...new Set(cohorts.map((c) => c.year))].sort((a, b) => a - b);
  const yearLabel = years.length === 4 ? 'All years' : years.length === 1 ? `Year ${years[0]}` : `Years ${years.join(', ')}`;
  const depts = [...new Set(cohorts.map((c) => c.deptName))];
  const deptLabel = depts.length === 1 ? depts[0] : `${depts.length} dept group(s)`;
  return `${yearLabel} · ${deptLabel}`;
}

export function validateWorkflowGraph(graph, { audience = { departments: [], years: [] }, officeNames = new Map(), departmentNames = new Map() } = {}) {
  const errors = [];
  const errorNodeIds = new Set();
  const errorEdgeIds = new Set();
  const { nodes, edges } = graph;
  const stageNodes = nodes.filter((n) => n.kind !== 'start' && n.kind !== 'end');
  const nodeMap = new Map(nodes.map((n) => [n.id, n]));
  const nameOf = (node) =>
    !node
      ? 'Unknown'
      : node.kind === 'start'
        ? 'Start'
        : node.kind === 'end'
          ? 'Completed'
          : node.kind === 'student_department'
            ? "Student's department"
            : officeNames.get(toId(node.office)) || 'Office';

  if (stageNodes.length === 0) errors.push('Add at least one department or office stage.');

  const pairs = new Set();
  const referencedDeptIds = new Set();
  for (const edge of edges) {
    if (!nodeMap.has(edge.from) || !nodeMap.has(edge.to)) {
      errors.push('A connection references a missing node.');
      errorEdgeIds.add(edge.id);
      continue;
    }
    if (edge.from === edge.to) {
      errors.push(`Self-loop on "${nameOf(nodeMap.get(edge.from))}".`);
      errorNodeIds.add(edge.from);
      errorEdgeIds.add(edge.id);
    } else if (edge.to === START_NODE_ID) {
      errors.push('Nothing can connect back into Start.');
      errorEdgeIds.add(edge.id);
    } else if (edge.from === END_NODE_ID) {
      errors.push('Completed cannot have outgoing connections.');
      errorEdgeIds.add(edge.id);
    } else if (edge.from === START_NODE_ID && edge.to === END_NODE_ID) {
      errors.push('Connect Start through at least one office stage before Completed.');
      errorEdgeIds.add(edge.id);
    }
    const pairKey = `${edge.from}->${edge.to}`;
    if (pairs.has(pairKey)) {
      errors.push(`Duplicate arrow from "${nameOf(nodeMap.get(edge.from))}" to "${nameOf(nodeMap.get(edge.to))}".`);
      errorEdgeIds.add(edge.id);
    }
    pairs.add(pairKey);

    if (edge.condition?.rules?.length) {
      for (const r of edge.condition.rules) {
        if (!r.values?.length) {
          errors.push(`Incomplete condition on arrow "${nameOf(nodeMap.get(edge.from))} → ${nameOf(nodeMap.get(edge.to))}". Pick at least one value or switch to Always.`);
          errorEdgeIds.add(edge.id);
        } else if (r.field === 'department') {
          r.values.forEach((id) => referencedDeptIds.add(toId(id)));
        }
      }
    }
  }

  const sort = topologicalSort(nodes, edges);
  if (!sort.ok) {
    const names = sort.cycleNodeIds.map((id) => nameOf(nodeMap.get(id))).join(', ');
    errors.push(`Cycle detected involving: ${names}. Remove the loop before publishing.`);
    sort.cycleNodeIds.forEach((id) => errorNodeIds.add(id));
    sort.cycleEdgeIds.forEach((id) => errorEdgeIds.add(id));
  }

  const fromStart = bfsReachable(START_NODE_ID, buildAdjacency(nodeMap.keys(), edges, false));
  for (const node of stageNodes) {
    if (!fromStart.has(node.id)) {
      errors.push(`"${nameOf(node)}" is unreachable from Start.`);
      errorNodeIds.add(node.id);
    }
  }
  const toEnd = bfsReachable(END_NODE_ID, buildAdjacency(nodeMap.keys(), edges, true));
  for (const node of stageNodes) {
    if (!toEnd.has(node.id)) {
      errors.push(`"${nameOf(node)}" has no path to Completed.`);
      errorNodeIds.add(node.id);
    }
  }

  if (sort.ok && errors.length === 0) {
    const eligibleYears = audience.years?.length ? [...new Set(audience.years.map(Number))] : YEARS;
    const deptClasses = audience.departments?.length
      ? [...new Set(audience.departments.map(toId))].map((id) => ({ id, name: shortDeptLabel(departmentNames.get(id) || 'Dept') }))
      : [
          ...[...referencedDeptIds].map((id) => ({ id, name: shortDeptLabel(departmentNames.get(id) || 'Dept') })),
          { id: '__other__', name: referencedDeptIds.size > 0 ? 'other departments' : 'all departments' },
        ];

    const noPath = [];
    const deadEnds = new Map();
    for (const year of eligibleYears) {
      for (const dept of deptClasses) {
        const res = resolveActiveSubgraph(graph, { year, department: dept.id });
        if (!res.reachesEnd || res.activeNodeIds.size === 0) noPath.push({ year, deptName: dept.name });
        for (const nid of res.deadEndNodeIds) {
          errorNodeIds.add(nid);
          if (!deadEnds.has(nid)) deadEnds.set(nid, []);
          deadEnds.get(nid).push({ year, deptName: dept.name });
        }
      }
    }
    if (noPath.length > 0) errors.push(`No complete approval path for ${formatCohortSummary(noPath)}. Check conditions from Start.`);
    for (const [nid, cohorts] of deadEnds.entries()) {
      errors.push(`Dead end at "${nameOf(nodeMap.get(nid))}" for ${formatCohortSummary(cohorts)}: no matching outgoing path reaches Completed.`);
    }
  }

  return { valid: errors.length === 0, errors, errorNodeIds: [...errorNodeIds], errorEdgeIds: [...errorEdgeIds] };
}

// Human-readable summary of a student's active route (groups parallel stages cleanly by topological layer).
export function summarizeRouteForStudent(graph, student, officeNames) {
  if (!isGraphWorkflow(graph)) return [];
  const res = resolveActiveSubgraph(graph, student);
  if (!res.reachesEnd || res.activeNodeIds.size === 0) return [];
  const activeNodes = graph.nodes.filter((n) => n.id === START_NODE_ID || n.id === END_NODE_ID || res.activeNodeIds.has(n.id));
  const activeEdges = graph.edges.filter((e) => res.activeEdgeIds.has(e.id));

  const depth = new Map();
  const inDeg = new Map(activeNodes.map((n) => [n.id, 0]));
  const out = new Map(activeNodes.map((n) => [n.id, []]));
  for (const e of activeEdges) {
    if (!inDeg.has(e.from) || !inDeg.has(e.to)) continue;
    out.get(e.from).push(e.to);
    inDeg.set(e.to, inDeg.get(e.to) + 1);
  }
  const q = [...inDeg.entries()].filter(([, d]) => d === 0).map(([id]) => {
    depth.set(id, 0);
    return id;
  });
  while (q.length > 0) {
    const id = q.shift();
    for (const next of out.get(id)) {
      depth.set(next, Math.max(depth.get(next) ?? 0, depth.get(id) + 1));
      inDeg.set(next, inDeg.get(next) - 1);
      if (inDeg.get(next) === 0) q.push(next);
    }
  }

  const byLayer = new Map();
  const nodeMap = new Map(activeNodes.map((n) => [n.id, n]));
  for (const id of res.activeNodeIds) {
    const d = depth.get(id) ?? 1;
    if (!byLayer.has(d)) byLayer.set(d, []);
    const node = nodeMap.get(id);
    const label =
      node.kind === 'student_department'
        ? officeNames?.get('student_department') ?? 'Your department'
        : node.office?.name ?? officeNames?.get(toId(node.office)) ?? 'Office';
    byLayer.get(d).push(label);
  }

  return [...byLayer.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, labels]) => (labels.length === 1 ? labels[0] : `(${labels.join(' & ')})`));
}

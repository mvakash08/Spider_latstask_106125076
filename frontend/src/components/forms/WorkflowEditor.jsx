// Interactive n8n-style DAG workflow editor powered by React Flow (@xyflow/react).
// Supports drag-to-connect edges, Year/Department condition rules, colored routes,
// live student path simulation, auto-layout, and pre-publish validation.
import '@xyflow/react/dist/style.css';
import {
  Background,
  Controls,
  MarkerType,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import { useCallback, useMemo, useState } from 'react';
import {
  annotateEdges,
  computeLayout,
  directWorkflow,
  END_NODE_ID,
  resolveActiveSubgraph,
  shortDeptLabel,
  START_NODE_ID,
  summarizeRouteForStudent,
  YEARS,
} from '../../workflowGraph.js';
import { WORKFLOW_EDGE_TYPES, WORKFLOW_NODE_TYPES } from './WorkflowNodes.jsx';

const newId = (prefix) => `${prefix}_${crypto.randomUUID?.().slice(0, 8) ?? Math.random().toString(36).slice(2, 10)}`;

function ConditionInspector({ edge, sourceLabel, targetLabel, departments, onUpdate, onDelete }) {
  const condition = edge.condition;
  const isConditional = Boolean(condition && Array.isArray(condition.rules) && condition.rules.length > 0);
  const rules = condition?.rules || [];

  const setMode = (conditional) => {
    if (!conditional) return onUpdate(null);
    onUpdate({ match: 'all', rules: [{ field: 'year', op: 'in', values: [1] }] });
  };

  const setRule = (idx, patch) => {
    const nextRules = rules.map((r, i) => (i === idx ? { ...r, ...patch } : r));
    onUpdate({ match: condition?.match || 'all', rules: nextRules });
  };

  const toggleValue = (idx, value) => {
    const cur = rules[idx].values || [];
    const exists = cur.some((v) => String(v) === String(value));
    const next = exists ? cur.filter((v) => String(v) !== String(value)) : [...cur, value];
    setRule(idx, { values: next });
  };

  const addRule = () => {
    onUpdate({ match: condition?.match || 'all', rules: [...rules, { field: 'year', op: 'in', values: [1] }] });
  };

  const removeRule = (idx) => {
    const next = rules.filter((_, i) => i !== idx);
    onUpdate(next.length > 0 ? { match: condition?.match || 'all', rules: next } : null);
  };

  return (
    <div className="space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold text-slate-900">
          Arrow condition: <span className="text-indigo-700">{sourceLabel}</span> → <span className="text-indigo-700">{targetLabel}</span>
        </p>
        <button type="button" className="btn-danger px-2.5 py-1 text-xs" onClick={onDelete}>
          Delete arrow
        </button>
      </div>

      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" checked={!isConditional} onChange={() => setMode(false)} />
          Always (unconditional)
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" checked={isConditional} onChange={() => setMode(true)} />
          Conditional (only when student matches)
        </label>
      </div>

      {isConditional && (
        <div className="space-y-3">
          {rules.length > 1 && (
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>Match</span>
              <select
                className="input w-auto py-1 text-xs"
                value={condition.match || 'all'}
                onChange={(e) => onUpdate({ ...condition, match: e.target.value })}
              >
                <option value="all">ALL rules (AND)</option>
                <option value="any">ANY rule (OR)</option>
              </select>
            </div>
          )}

          {rules.map((rule, idx) => (
            <div key={idx} className="space-y-2 rounded-lg border border-slate-200 bg-white p-3">
              <div className="flex flex-wrap items-center gap-2">
                <select
                  className="input w-auto py-1 text-xs"
                  value={rule.field}
                  onChange={(e) => {
                    const field = e.target.value;
                    setRule(idx, { field, op: 'in', values: field === 'year' ? [1] : departments[0] ? [departments[0].id] : [] });
                  }}
                >
                  <option value="year">Academic year</option>
                  <option value="department">Department</option>
                </select>
                <select
                  className="input w-auto py-1 text-xs"
                  value={rule.op}
                  onChange={(e) => setRule(idx, { op: e.target.value })}
                >
                  <option value="in">is in</option>
                  <option value="not_in">is NOT in</option>
                </select>
                <button
                  type="button"
                  className="ml-auto text-xs font-medium text-red-600 hover:underline"
                  onClick={() => removeRule(idx)}
                >
                  Remove rule
                </button>
              </div>

              {rule.field === 'year' ? (
                <div className="flex flex-wrap gap-2">
                  {YEARS.map((y) => {
                    const active = rule.values.map(Number).includes(y);
                    return (
                      <button
                        key={y}
                        type="button"
                        onClick={() => toggleValue(idx, y)}
                        className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                          active ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        Year {y}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {departments.map((d) => {
                    const active = rule.values.map(String).includes(String(d.id));
                    return (
                      <button
                        key={d.id}
                        type="button"
                        title={d.name}
                        onClick={() => toggleValue(idx, d.id)}
                        className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                          active ? 'border-indigo-600 bg-indigo-600 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {shortDeptLabel(d.name)}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}

          <button type="button" className="btn-secondary px-3 py-1 text-xs" onClick={addRule}>
            + Add condition rule
          </button>
        </div>
      )}
    </div>
  );
}

function EditorInner({ workflow, offices, issuerId, validation, onChange }) {
  const { fitView } = useReactFlow();
  const [selectedEdgeId, setSelectedEdgeId] = useState(null);
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [connectNotice, setConnectNotice] = useState('');
  const [previewYear, setPreviewYear] = useState('');
  const [previewDeptId, setPreviewDeptId] = useState('');
  const [dragPositions, setDragPositions] = useState({});

  const departments = useMemo(() => offices.filter((o) => o.officeType === 'department'), [offices]);
  const officeById = useMemo(() => new Map(offices.map((o) => [String(o.id), o])), [offices]);
  const officeNames = useMemo(() => new Map(offices.map((o) => [String(o.id), o.name])), [offices]);
  const departmentNames = useMemo(() => new Map(departments.map((d) => [String(d.id), d.name])), [departments]);

  const usedKeys = useMemo(
    () =>
      new Set(
        workflow.nodes
          .filter((n) => n.kind === 'office' || n.kind === 'student_department')
          .map((n) => (n.kind === 'student_department' ? 'student_department' : String(n.office)))
      ),
    [workflow.nodes]
  );

  const availableStages = useMemo(
    () => ['student_department', ...offices.map((o) => String(o.id))].filter((k) => !usedKeys.has(k)),
    [offices, usedKeys]
  );

  const nameOfNode = useCallback(
    (node) => {
      if (!node) return 'Unknown';
      if (node.kind === 'start') return 'Student Submits';
      if (node.kind === 'end') return 'Completed';
      if (node.kind === 'student_department') return "Student's department";
      return officeNames.get(String(node.office)) || 'Office';
    },
    [officeNames]
  );

  const annotatedEdges = useMemo(() => annotateEdges(workflow.edges, departmentNames), [workflow.edges, departmentNames]);

  // Student simulator preview
  const previewStudent = useMemo(() => {
    if (!previewYear) return null;
    return { year: Number(previewYear), department: previewDeptId || departments[0]?.id || '' };
  }, [previewYear, previewDeptId, departments]);

  const previewSubgraph = useMemo(
    () => (previewStudent ? resolveActiveSubgraph(workflow, previewStudent) : null),
    [workflow, previewStudent]
  );

  const previewRoute = useMemo(
    () => (previewStudent ? summarizeRouteForStudent(workflow, previewStudent, officeNames) : []),
    [workflow, previewStudent, officeNames]
  );

  const errorNodeSet = useMemo(() => new Set(validation.errorNodeIds || []), [validation.errorNodeIds]);
  const errorEdgeSet = useMemo(() => new Set(validation.errorEdgeIds || []), [validation.errorEdgeIds]);

  const legendItems = useMemo(() => {
    const seen = new Map();
    for (const edge of annotatedEdges) {
      const label = edge.conditionLabel || 'Always';
      if (!seen.has(label)) seen.set(label, edge.conditionColor);
    }
    return [...seen.entries()].map(([label, color]) => ({ label, color }));
  }, [annotatedEdges]);

  const rfNodes = useMemo(
    () =>
      workflow.nodes.map((node) => {
        const office = node.kind === 'office' ? officeById.get(String(node.office)) : null;
        const dimmed =
          previewSubgraph &&
          node.kind !== 'start' &&
          node.kind !== 'end' &&
          !previewSubgraph.activeNodeIds.has(node.id);
        const highlighted =
          previewSubgraph &&
          node.kind !== 'start' &&
          node.kind !== 'end' &&
          previewSubgraph.activeNodeIds.has(node.id);

        return {
          id: node.id,
          type: node.kind,
          position: dragPositions[node.id] ?? node.position ?? { x: 0, y: 0 },
          selected: node.id === selectedNodeId,
          deletable: node.kind !== 'start' && node.kind !== 'end',
          data: {
            kind: node.kind,
            officeType: office?.officeType,
            label: nameOfNode(node),
            isIssuer: node.kind === 'office' && String(node.office) === String(issuerId),
            hasError: errorNodeSet.has(node.id),
            dimmed: Boolean(dimmed),
            highlighted: Boolean(highlighted),
            completed: Boolean(previewSubgraph?.reachesEnd),
          },
        };
      }),
    [workflow.nodes, officeById, nameOfNode, issuerId, errorNodeSet, previewSubgraph, selectedNodeId, dragPositions]
  );

  const rfEdges = useMemo(
    () =>
      annotatedEdges.map((edge) => {
        const hasError = errorEdgeSet.has(edge.id);
        const activeInPreview = previewSubgraph ? previewSubgraph.activeEdgeIds.has(edge.id) : false;
        const dimmed = Boolean(previewSubgraph && !activeInPreview);
        const color = hasError ? '#dc2626' : edge.conditionColor;
        return {
          id: edge.id,
          source: edge.from,
          target: edge.to,
          type: 'condition',
          selected: edge.id === selectedEdgeId,
          animated: Boolean(activeInPreview),
          markerEnd: { type: MarkerType.ArrowClosed, color, width: 17, height: 17 },
          data: {
            label: edge.conditionLabel,
            color,
            hasError,
            dimmed,
            highlighted: Boolean(activeInPreview),
            interactive: true,
            showAlwaysLabel: false,
          },
        };
      }),
    [annotatedEdges, errorEdgeSet, previewSubgraph, selectedEdgeId]
  );

  const addNode = (stageKey) => {
    if (!stageKey) return;
    setConnectNotice('');
    const node =
      stageKey === 'student_department'
        ? { id: newId('n'), kind: 'student_department' }
        : { id: newId('n'), kind: 'office', office: stageKey };
    const nextNodes = [...workflow.nodes, { ...node, position: { x: 260, y: 80 + workflow.nodes.length * 40 } }];
    onChange({ nodes: nextNodes, edges: workflow.edges });
    setSelectedNodeId(node.id);
    setSelectedEdgeId(null);
  };

  const removeNode = (nodeId) => {
    const node = workflow.nodes.find((n) => n.id === nodeId);
    if (!node || node.kind === 'start' || node.kind === 'end') return;
    onChange({
      nodes: workflow.nodes.filter((n) => n.id !== nodeId),
      edges: workflow.edges.filter((e) => e.from !== nodeId && e.to !== nodeId),
    });
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const removeEdge = (edgeId) => {
    onChange({ nodes: workflow.nodes, edges: workflow.edges.filter((e) => e.id !== edgeId) });
    if (selectedEdgeId === edgeId) setSelectedEdgeId(null);
  };

  const updateEdgeCondition = (edgeId, condition) => {
    onChange({
      nodes: workflow.nodes,
      edges: workflow.edges.map((e) => (e.id === edgeId ? { ...e, condition: condition ? condition : null } : e)),
    });
  };

  const handleConnect = useCallback(
    (params) => {
      setConnectNotice('');
      const { source, target } = params;
      if (!source || !target) return;
      if (source === target) return setConnectNotice('A node cannot connect to itself.');
      if (target === START_NODE_ID) return setConnectNotice('Nothing can connect back into Start.');
      if (source === END_NODE_ID) return setConnectNotice('Completed cannot have outgoing arrows.');
      if (source === START_NODE_ID && target === END_NODE_ID) {
        return setConnectNotice('Route Start through at least one office stage before Completed.');
      }
      if (workflow.edges.some((e) => e.from === source && e.to === target)) {
        return setConnectNotice('That connection already exists. Click it to add OR/AND conditions.');
      }
      const edge = { id: newId('e'), from: source, to: target, condition: null };
      onChange({ nodes: workflow.nodes, edges: [...workflow.edges, edge] });
      setSelectedEdgeId(edge.id);
      setSelectedNodeId(null);
    },
    [workflow, onChange]
  );

  const handleNodesChange = useCallback((changes) => {
    const posUpdates = changes.filter((c) => c.type === 'position' && c.position);
    if (posUpdates.length === 0) return;
    setDragPositions((prev) => {
      const next = { ...prev };
      for (const c of posUpdates) next[c.id] = c.position;
      return next;
    });
  }, []);

  const handleNodeDragStop = useCallback(
    (_, draggedNode) => {
      setDragPositions((prev) => {
        const next = { ...prev };
        delete next[draggedNode.id];
        return next;
      });
      onChange({
        nodes: workflow.nodes.map((n) =>
          n.id === draggedNode.id
            ? { ...n, position: { x: Math.round(draggedNode.position.x), y: Math.round(draggedNode.position.y) } }
            : n
        ),
        edges: workflow.edges,
      });
    },
    [workflow, onChange]
  );

  const autoLayout = () => {
    const laidOut = computeLayout(workflow.nodes, workflow.edges);
    onChange({ nodes: laidOut, edges: workflow.edges });
    window.requestAnimationFrame(() => fitView({ padding: 0.22, duration: 250 }));
  };

  const resetDirect = () => {
    setSelectedEdgeId(null);
    setSelectedNodeId(null);
    onChange(directWorkflow(issuerId));
    window.requestAnimationFrame(() => fitView({ padding: 0.25, duration: 250 }));
  };

  const selectedEdge = workflow.edges.find((e) => e.id === selectedEdgeId) || null;
  const selectedNode = workflow.nodes.find((n) => n.id === selectedNodeId && n.kind !== 'start' && n.kind !== 'end') || null;
  const nodeMap = useMemo(() => new Map(workflow.nodes.map((n) => [n.id, n])), [workflow.nodes]);

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2">
        <select
          className="input w-auto py-1.5 text-sm"
          aria-label="Add stage node"
          value=""
          onChange={(e) => addNode(e.target.value)}
        >
          <option value="">+ Add office / dept node…</option>
          {availableStages.map((key) => (
            <option key={key} value={key}>
              {key === 'student_department' ? "Student's own department" : officeNames.get(key)}
            </option>
          ))}
        </select>
        <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={autoLayout}>
          Auto-layout
        </button>
        <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={() => fitView({ padding: 0.22, duration: 200 })}>
          Fit view
        </button>
        <button type="button" className="btn-secondary px-3 py-1.5 text-xs" onClick={resetDirect}>
          Reset to direct
        </button>
      </div>

      {/* Student path simulator */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
        <span className="font-semibold text-slate-700">Simulate path:</span>
        <select className="input w-auto py-1 text-xs" aria-label="Preview year" value={previewYear} onChange={(e) => setPreviewYear(e.target.value)}>
          <option value="">Show all paths</option>
          {YEARS.map((y) => (
            <option key={y} value={y}>Year {y}</option>
          ))}
        </select>
        {previewYear && (
          <select
            className="input w-auto py-1 text-xs"
            aria-label="Preview department"
            value={previewDeptId || departments[0]?.id || ''}
            onChange={(e) => setPreviewDeptId(e.target.value)}
          >
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
        )}
        {previewStudent && (
          <span className={previewSubgraph?.reachesEnd && previewSubgraph?.deadEndNodeIds.length === 0 ? 'font-medium text-emerald-700' : 'font-medium text-red-700'}>
            {previewRoute.length > 0 && previewSubgraph?.deadEndNodeIds.length === 0
              ? `Student → ${previewRoute.join(' → ')} → Completed`
              : 'No valid path to Completed for this student!'}
          </span>
        )}
      </div>

      {/* Condition color legend */}
      {legendItems.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
          {legendItems.map(({ label, color }) => (
            <span key={label} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-2.5 py-0.5">
              <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: color }} />
              {label}
            </span>
          ))}
        </div>
      )}

      {connectNotice && <p className="text-xs font-medium text-amber-700">{connectNotice}</p>}

      {/* Interactive React Flow Canvas */}
      <div className="h-[440px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50 shadow-inner">
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={WORKFLOW_NODE_TYPES}
          edgeTypes={WORKFLOW_EDGE_TYPES}
          onNodesChange={handleNodesChange}
          onConnect={handleConnect}
          onNodeDragStop={handleNodeDragStop}
          onEdgeClick={(_, edge) => {
            setSelectedEdgeId(edge.id);
            setSelectedNodeId(null);
            setConnectNotice('');
          }}
          onNodeClick={(_, node) => {
            setSelectedNodeId(node.type === 'start' || node.type === 'end' ? null : node.id);
            setSelectedEdgeId(null);
            setConnectNotice('');
          }}
          onPaneClick={() => {
            setSelectedEdgeId(null);
            setSelectedNodeId(null);
          }}
          onNodesDelete={(deleted) => {
            const ids = new Set(deleted.filter((n) => n.type !== 'start' && n.type !== 'end').map((n) => n.id));
            if (ids.size === 0) return;
            onChange({
              nodes: workflow.nodes.filter((n) => !ids.has(n.id)),
              edges: workflow.edges.filter((e) => !ids.has(e.from) && !ids.has(e.to)),
            });
            setSelectedNodeId(null);
          }}
          onEdgesDelete={(deleted) => {
            const ids = new Set(deleted.map((e) => e.id));
            onChange({ nodes: workflow.nodes, edges: workflow.edges.filter((e) => !ids.has(e.id)) });
            setSelectedEdgeId(null);
          }}
          fitView
          fitViewOptions={{ padding: 0.22 }}
          deleteKeyCode={['Backspace', 'Delete']}
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={18} size={1.2} color="#cbd5e1" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      {/* Contextual Inspector */}
      {selectedEdge ? (
        <ConditionInspector
          edge={selectedEdge}
          sourceLabel={nameOfNode(nodeMap.get(selectedEdge.from))}
          targetLabel={nameOfNode(nodeMap.get(selectedEdge.to))}
          departments={departments}
          onUpdate={(cond) => updateEdgeCondition(selectedEdge.id, cond)}
          onDelete={() => removeEdge(selectedEdge.id)}
        />
      ) : selectedNode ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <div>
            <p className="font-semibold text-slate-900">{nameOfNode(selectedNode)}</p>
            <p className="text-xs text-slate-500">
              {workflow.edges.filter((e) => e.to === selectedNode.id).length} incoming ·{' '}
              {workflow.edges.filter((e) => e.from === selectedNode.id).length} outgoing connection(s)
            </p>
          </div>
          <button type="button" className="btn-danger px-3 py-1.5 text-xs" onClick={() => removeNode(selectedNode.id)}>
            Remove node
          </button>
        </div>
      ) : (
        <p className="text-xs text-slate-500">
          Drag from a node&apos;s right dot to another node&apos;s left dot to connect. Click any arrow to add Year/Department conditions, or press Delete to remove a selection.
        </p>
      )}

      {/* Live pre-publish DAG validation status */}
      {validation.valid ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          ✓ Workflow is a valid DAG for all eligible student cohorts (no cycles, orphans, or dead ends).
        </div>
      ) : (
        <div className="space-y-1 rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-xs text-red-800">
          <p className="font-semibold">Fix these workflow issues before publishing:</p>
          <ul className="list-disc space-y-0.5 pl-4">
            {validation.errors.map((err, i) => (
              <li key={i}>{err}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export default function WorkflowEditor(props) {
  return (
    <ReactFlowProvider>
      <EditorInner {...props} />
    </ReactFlowProvider>
  );
}

// Read-only interactive DAG progress tracker + accessible stage status list.
import '@xyflow/react/dist/style.css';
import { Background, Controls, MarkerType, ReactFlow } from '@xyflow/react';
import { useMemo } from 'react';
import { formatDateTime } from '../../utils.js';
import { computeLayout, END_NODE_ID, START_NODE_ID } from '../../workflowGraph.js';
import { WORKFLOW_EDGE_TYPES, WORKFLOW_NODE_TYPES } from '../forms/WorkflowNodes.jsx';

const STYLE = {
  approved: ['✓', 'bg-emerald-600 text-white', 'Approved'],
  pending: ['●', 'bg-blue-600 text-white', 'Waiting for review'],
  waiting: ['', 'border-2 border-slate-300 bg-white text-slate-600', 'Waiting on dependencies'],
  rejected: ['✕', 'bg-red-600 text-white', 'Rejected'],
  correction_requested: ['!', 'bg-amber-500 text-white', 'Correction requested'],
  skipped: ['–', 'border border-dashed border-slate-300 bg-slate-50 text-slate-400', 'Skipped (condition not met)'],
  cancelled: ['⊘', 'bg-slate-200 text-slate-500', 'Cancelled'],
};

export default function ProgressTracker({ stages = [], edges = [], applicationStatus }) {
  const { rfNodes, rfEdges } = useMemo(() => {
    const normalizedStages = stages.map((stage, i) => ({
      ...stage,
      nodeId: stage.nodeId || `n_${i + 1}`,
    }));
    const rawEdges =
      edges.length > 0
        ? edges
        : (() => {
            const list = [];
            let prev = START_NODE_ID;
            normalizedStages.forEach((s) => {
              list.push({ id: `e_${prev}_${s.nodeId}`, from: prev, to: s.nodeId, active: true, conditionLabel: 'Always', conditionColor: '#64748b' });
              prev = s.nodeId;
            });
            list.push({ id: `e_${prev}_${END_NODE_ID}`, from: prev, to: END_NODE_ID, active: true, conditionLabel: 'Always', conditionColor: '#64748b' });
            return list;
          })();

    const rawNodes = [
      { id: START_NODE_ID, kind: 'start' },
      ...normalizedStages.map((s) => ({
        id: s.nodeId,
        kind: s.kind || 'office',
        position: s.position,
        stage: s,
      })),
      { id: END_NODE_ID, kind: 'end' },
    ];

    const hasPos = normalizedStages.every((s) => s.position && (s.position.x !== 0 || s.position.y !== 0));
    const laidOut = hasPos ? rawNodes : computeLayout(rawNodes, rawEdges);
    const statusById = new Map(normalizedStages.map((s) => [s.nodeId, s.status]));

    const flowNodes = laidOut.map((n) => {
      if (n.kind === 'start') {
        return { id: n.id, type: 'start', position: n.position, draggable: false, selectable: false, data: {} };
      }
      if (n.kind === 'end') {
        return {
          id: n.id,
          type: 'end',
          position: n.position,
          draggable: false,
          selectable: false,
          data: { completed: applicationStatus === 'completed' },
        };
      }
      const s = n.stage;
      return {
        id: n.id,
        type: s.kind === 'student_department' ? 'student_department' : 'office',
        position: n.position,
        draggable: false,
        selectable: false,
        data: {
          kind: s.kind || 'office',
          label: s.officeName,
          status: s.status,
          dimmed: s.status === 'skipped',
          decidedAt: s.decidedAt ? formatDateTime(s.decidedAt) : '',
        },
      };
    });

    const flowEdges = rawEdges.map((edge) => {
      const targetStatus = statusById.get(edge.to);
      const sourceStatus = edge.from === START_NODE_ID ? 'approved' : statusById.get(edge.from);
      const active = edge.active !== false;
      const satisfied = active && sourceStatus === 'approved' && (targetStatus === 'approved' || targetStatus === 'pending' || (edge.to === END_NODE_ID && applicationStatus === 'completed'));
      const leadingToPending = active && sourceStatus === 'approved' && targetStatus === 'pending';
      const color = !active
        ? '#94a3b8'
        : leadingToPending
          ? '#2563eb'
          : satisfied
            ? '#059669'
            : edge.conditionColor || '#64748b';

      return {
        id: edge.id,
        source: edge.from,
        target: edge.to,
        type: 'condition',
        animated: leadingToPending,
        markerEnd: { type: MarkerType.ArrowClosed, color, width: 16, height: 16 },
        data: {
          label: edge.conditionLabel && edge.conditionLabel !== 'Always' ? edge.conditionLabel : '',
          color,
          dimmed: !active,
          highlighted: leadingToPending,
          interactive: false,
        },
      };
    });

    return { rfNodes: flowNodes, rfEdges: flowEdges };
  }, [stages, edges, applicationStatus]);

  return (
    <div className="space-y-4">
      <div className="h-[260px] w-full overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
        <ReactFlow
          nodes={rfNodes}
          edges={rfEdges}
          nodeTypes={WORKFLOW_NODE_TYPES}
          edgeTypes={WORKFLOW_EDGE_TYPES}
          fitView
          fitViewOptions={{ padding: 0.25 }}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          panOnScroll
          proOptions={{ hideAttribution: true }}
        >
          <Background gap={18} size={1} color="#cbd5e1" />
          <Controls showInteractive={false} />
        </ReactFlow>
      </div>

      <ol className="space-y-3">
        {stages.map((stage, index) => {
          const [icon, style, label] = STYLE[stage.status] || STYLE.waiting;
          return (
            <li key={stage.nodeId || index} className={`flex gap-3 ${stage.status === 'skipped' ? 'opacity-60' : ''}`}>
              <span className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-bold ${style}`}>
                {icon || index + 1}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-slate-900">{stage.officeName}</p>
                <p className="text-xs text-slate-500">
                  {label}
                  {stage.decidedAt && ` · ${formatDateTime(stage.decidedAt)}`}
                </p>
                {stage.remarks && <p className="mt-0.5 text-sm text-slate-600">“{stage.remarks}”</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

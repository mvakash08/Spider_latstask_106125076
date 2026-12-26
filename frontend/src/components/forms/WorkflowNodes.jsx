// Custom n8n-style React Flow nodes and colored conditional edges shared by
// the interactive WorkflowEditor and read-only ProgressTracker.
import { BaseEdge, EdgeLabelRenderer, getSmoothStepPath, Handle, Position } from '@xyflow/react';

const STATUS_BADGE = {
  approved: { icon: '✓', label: 'Approved', bar: 'bg-emerald-500', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', ring: 'border-emerald-300' },
  pending: { icon: '●', label: 'Awaiting review', bar: 'bg-blue-500', badge: 'bg-blue-50 text-blue-700 border-blue-200', ring: 'border-blue-400 ring-2 ring-blue-100' },
  waiting: { icon: '○', label: 'Waiting on deps', bar: 'bg-slate-300', badge: 'bg-slate-50 text-slate-600 border-slate-200', ring: 'border-slate-200' },
  rejected: { icon: '✕', label: 'Rejected', bar: 'bg-red-500', badge: 'bg-red-50 text-red-700 border-red-200', ring: 'border-red-300' },
  correction_requested: { icon: '!', label: 'Correction needed', bar: 'bg-amber-500', badge: 'bg-amber-50 text-amber-800 border-amber-200', ring: 'border-amber-400 ring-2 ring-amber-100' },
  skipped: { icon: '–', label: 'Skipped', bar: 'bg-slate-200', badge: 'bg-slate-50 text-slate-400 border-slate-200', ring: 'border-dashed border-slate-300' },
  cancelled: { icon: '⊘', label: 'Cancelled', bar: 'bg-slate-300', badge: 'bg-slate-100 text-slate-500 border-slate-200', ring: 'border-slate-200' },
};

const handleClass =
  '!h-3 !w-3 !border-2 !border-white !bg-slate-400 hover:!bg-indigo-600 transition-colors';

export function StartNode({ data }) {
  const dimmed = data.dimmed;
  return (
    <div
      className={`flex items-center gap-2 rounded-full border-2 border-emerald-500 bg-white px-4 py-2.5 shadow-sm transition-opacity ${
        dimmed ? 'opacity-35' : 'opacity-100'
      }`}
    >
      <span className="grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-xs font-bold text-white">▶</span>
      <div className="leading-tight">
        <p className="text-xs font-semibold text-slate-900">Student Submits</p>
        <p className="text-[10px] text-slate-500">Start</p>
      </div>
      <Handle type="source" position={Position.Right} className={handleClass} />
    </div>
  );
}

export function EndNode({ data }) {
  const dimmed = data.dimmed;
  const completed = data.completed;
  return (
    <div
      className={`flex items-center gap-2 rounded-full border-2 px-4 py-2.5 shadow-sm transition-opacity ${
        completed ? 'border-emerald-500 bg-emerald-50' : 'border-indigo-500 bg-white'
      } ${dimmed ? 'opacity-35' : 'opacity-100'}`}
    >
      <Handle type="target" position={Position.Left} className={handleClass} />
      <span
        className={`grid h-6 w-6 place-items-center rounded-full text-xs font-bold text-white ${
          completed ? 'bg-emerald-600' : 'bg-indigo-600'
        }`}
      >
        ✓
      </span>
      <div className="leading-tight">
        <p className="text-xs font-semibold text-slate-900">Completed</p>
        <p className="text-[10px] text-slate-500">{completed ? 'Finished' : 'End'}</p>
      </div>
    </div>
  );
}

export function OfficeNode({ data, selected }) {
  const statusMeta = data.status ? STATUS_BADGE[data.status] : null;
  const isDept = data.kind === 'student_department' || data.officeType === 'department';
  const accentBar = statusMeta ? statusMeta.bar : data.hasError ? 'bg-red-500' : isDept ? 'bg-indigo-500' : 'bg-teal-500';
  const borderClass = data.hasError
    ? 'border-red-400 ring-2 ring-red-100'
    : selected
      ? 'border-indigo-500 ring-2 ring-indigo-200'
      : statusMeta
        ? statusMeta.ring
        : data.highlighted
          ? 'border-indigo-400 ring-2 ring-indigo-100'
          : 'border-slate-200 hover:border-slate-300';

  return (
    <div
      className={`w-[196px] overflow-hidden rounded-xl border bg-white shadow-sm transition-all ${borderClass} ${
        data.dimmed ? 'opacity-35' : 'opacity-100'
      }`}
    >
      <div className={`h-1.5 w-full ${accentBar}`} />
      <div className="px-3 py-2.5">
        <div className="flex items-center justify-between gap-1">
          <span
            className={`inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide uppercase ${
              data.kind === 'student_department'
                ? 'bg-violet-50 text-violet-700'
                : isDept
                  ? 'bg-indigo-50 text-indigo-700'
                  : 'bg-teal-50 text-teal-700'
            }`}
          >
            {data.kind === 'student_department' ? "Student's Dept" : isDept ? 'Department' : 'Office'}
          </span>
          {data.hasError && (
            <span className="grid h-4 w-4 place-items-center rounded-full bg-red-600 text-[10px] font-bold text-white" title="Validation issue">
              !
            </span>
          )}
          {data.isIssuer && !data.hasError && (
            <span className="text-[10px] font-medium text-slate-400">you</span>
          )}
        </div>
        <p className={`mt-1.5 text-xs font-semibold leading-snug text-slate-900 ${data.status === 'cancelled' ? 'line-through text-slate-400' : ''}`}>
          {data.label}
        </p>
        {statusMeta && (
          <div className={`mt-2 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium ${statusMeta.badge}`}>
            <span>{statusMeta.icon}</span>
            <span>{statusMeta.label}</span>
          </div>
        )}
        {data.decidedAt && <p className="mt-1 text-[10px] text-slate-400">{data.decidedAt}</p>}
      </div>
      <Handle type="target" position={Position.Left} className={handleClass} />
      <Handle type="source" position={Position.Right} className={handleClass} />
    </div>
  );
}

export function ConditionEdge({
  id,
  sourceX,
  sourceY,
  targetX,
  targetY,
  sourcePosition,
  targetPosition,
  data,
  markerEnd,
  selected,
}) {
  const [edgePath, labelX, labelY] = getSmoothStepPath({
    sourceX,
    sourceY,
    targetX,
    targetY,
    sourcePosition,
    targetPosition,
    borderRadius: 14,
  });

  const strokeColor = data?.hasError ? '#dc2626' : data?.color || '#64748b';
  const dimmed = Boolean(data?.dimmed);
  const strokeWidth = selected || data?.highlighted ? 3 : 2;

  return (
    <>
      <BaseEdge
        id={id}
        path={edgePath}
        markerEnd={markerEnd}
        style={{
          stroke: strokeColor,
          strokeWidth,
          strokeDasharray: dimmed ? '6 5' : data?.animatedDash ? '7 5' : undefined,
          opacity: dimmed ? 0.25 : 1,
          transition: 'opacity 0.15s ease, stroke-width 0.15s ease',
        }}
      />
      {data?.label && (data.label !== 'Always' || selected || data.showAlwaysLabel) && (
        <EdgeLabelRenderer>
          <div
            style={{
              position: 'absolute',
              transform: `translate(-50%, -50%) translate(${labelX}px, ${labelY}px)`,
              pointerEvents: 'none',
              borderColor: strokeColor,
              color: data?.hasError ? '#b91c1c' : strokeColor,
              opacity: dimmed ? 0.35 : 1,
            }}
            className={`nodrag nopan rounded-full border bg-white px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap shadow-sm transition-all ${
              selected ? 'ring-2 ring-indigo-200' : ''
            } ${data?.interactive ? 'cursor-pointer hover:scale-105' : ''}`}
          >
            {data.label}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  );
}

export const WORKFLOW_NODE_TYPES = {
  start: StartNode,
  end: EndNode,
  office: OfficeNode,
  student_department: OfficeNode,
};

export const WORKFLOW_EDGE_TYPES = {
  condition: ConditionEdge,
};

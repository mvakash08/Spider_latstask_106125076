// Pure unit tests for DAG condition evaluation, validation, cohort verification, and runtime engine.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { evaluateCondition, formatConditionLabel } from '../src/services/workflowCondition.js';
import {
  annotateEdges,
  linearToGraph,
  resolveActiveSubgraph,
  validateWorkflowGraph,
} from '../src/services/workflowGraph.js';
import { applyDecision, applyResubmission, willCompleteOnApprove } from '../src/services/workflow.js';

const CSE = '640000000000000000000001';
const CIVIL = '640000000000000000000002';
const MECH = '640000000000000000000003';
const HOSTEL = '640000000000000000000010';
const DEAN = '640000000000000000000011';
const ACADEMIC = '640000000000000000000012';

const deptNames = new Map([
  [CSE, 'Computer Science and Engineering'],
  [CIVIL, 'Civil Engineering'],
  [MECH, 'Mechanical Engineering'],
]);
const officeNames = new Map([
  ...deptNames,
  [HOSTEL, 'Hostel Office'],
  [DEAN, 'Dean (Students Welfare) Office'],
  [ACADEMIC, 'Academic Office'],
]);
const activeOfficeIds = new Set([...officeNames.keys()]);
const activeDepartmentIds = new Set([...deptNames.keys()]);
const valOpts = { activeOfficeIds, activeDepartmentIds, officeNames, departmentNames: deptNames };

const hostelVacationGraph = {
  nodes: [
    { id: 'start', kind: 'start' },
    { id: 'n_dept', kind: 'student_department' },
    { id: 'n_hostel', kind: 'office', office: HOSTEL },
    { id: 'end', kind: 'end' },
  ],
  edges: [
    { id: 'e1', from: 'start', to: 'n_dept', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [1] }] } },
    { id: 'e2', from: 'n_dept', to: 'n_hostel', condition: null },
    { id: 'e3', from: 'start', to: 'n_hostel', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [2, 3, 4] }] } },
    { id: 'e4', from: 'n_hostel', to: 'end', condition: null },
  ],
};

const workshopDiamondGraph = {
  nodes: [
    { id: 'start', kind: 'start' },
    { id: 'n_dept', kind: 'student_department' },
    { id: 'n_hostel', kind: 'office', office: HOSTEL },
    { id: 'n_dean', kind: 'office', office: DEAN },
    { id: 'n_acad', kind: 'office', office: ACADEMIC },
    { id: 'end', kind: 'end' },
  ],
  edges: [
    { id: 'e1', from: 'start', to: 'n_dept', condition: null },
    { id: 'e2', from: 'n_dept', to: 'n_hostel', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [1, 2] }] } },
    { id: 'e3', from: 'n_dept', to: 'n_dean', condition: null },
    { id: 'e4', from: 'n_hostel', to: 'n_acad', condition: null },
    { id: 'e5', from: 'n_dean', to: 'n_acad', condition: null },
    { id: 'e6', from: 'n_acad', to: 'end', condition: null },
  ],
};

describe('workflow conditions', () => {
  test('evaluates year and department rules with all/any and not_in', () => {
    const c1 = { match: 'all', rules: [{ field: 'year', op: 'in', values: [1] }, { field: 'department', op: 'not_in', values: [CSE] }] };
    assert.equal(evaluateCondition(c1, { year: 1, department: CIVIL }), true);
    assert.equal(evaluateCondition(c1, { year: 1, department: CSE }), false);
    assert.equal(evaluateCondition(c1, { year: 2, department: CIVIL }), false);

    const c2 = { match: 'any', rules: [{ field: 'year', op: 'in', values: [1] }, { field: 'department', op: 'in', values: [CSE] }] };
    assert.equal(evaluateCondition(c2, { year: 3, department: CSE }), true);
    assert.equal(evaluateCondition(c2, { year: 1, department: CIVIL }), true);
    assert.equal(evaluateCondition(c2, { year: 3, department: CIVIL }), false);

    assert.equal(formatConditionLabel(null, deptNames), 'Always');
    assert.equal(formatConditionLabel({ match: 'all', rules: [{ field: 'year', op: 'in', values: [2, 3, 4] }] }, deptNames), 'Years 2–4');
    assert.equal(formatConditionLabel({ match: 'all', rules: [{ field: 'department', op: 'not_in', values: [CSE] }] }, deptNames), 'Not CSE');
  });

  test('assigns deterministic colors per condition signature', () => {
    const annotated = annotateEdges(
      [
        { id: 'a', from: 'start', to: 'n1', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [1] }] } },
        { id: 'b', from: 'n1', to: 'n2', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [1] }] } },
        { id: 'c', from: 'start', to: 'n2', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [2, 3, 4] }] } },
        { id: 'd', from: 'n2', to: 'end', condition: null },
      ],
      deptNames
    );
    assert.equal(annotated[0].conditionColor, annotated[1].conditionColor);
    assert.notEqual(annotated[0].conditionColor, annotated[2].conditionColor);
    assert.equal(annotated[3].conditionColor, '#64748b');
  });
});

describe('workflow DAG validation', () => {
  test('accepts valid linear, conditional bypass, and diamond DAGs', () => {
    const linear = linearToGraph([{ type: 'student_department' }, { type: 'office', office: HOSTEL }]);
    assert.equal(validateWorkflowGraph(linear, valOpts).valid, true);
    assert.equal(validateWorkflowGraph(hostelVacationGraph, valOpts).valid, true);
    assert.equal(validateWorkflowGraph(workshopDiamondGraph, valOpts).valid, true);
  });

  test('detects cycles and highlights only cycle core nodes', () => {
    const cyclic = {
      nodes: [
        { id: 'start', kind: 'start' },
        { id: 'n_a', kind: 'office', office: HOSTEL },
        { id: 'n_b', kind: 'office', office: DEAN },
        { id: 'n_c', kind: 'office', office: ACADEMIC },
        { id: 'end', kind: 'end' },
      ],
      edges: [
        { id: 'e1', from: 'start', to: 'n_a', condition: null },
        { id: 'e2', from: 'n_a', to: 'n_b', condition: null },
        { id: 'e3', from: 'n_b', to: 'n_a', condition: null },
        { id: 'e4', from: 'n_b', to: 'n_c', condition: null },
        { id: 'e5', from: 'n_c', to: 'end', condition: null },
      ],
    };
    const res = validateWorkflowGraph(cyclic, valOpts);
    assert.equal(res.valid, false);
    assert.ok(res.errors.some((e) => /cycle/i.test(e)));
    assert.deepEqual(res.errorNodeIds.sort(), ['n_a', 'n_b']);
    assert.deepEqual(res.errorEdgeIds.sort(), ['e2', 'e3']);
  });

  test('rejects unreachable nodes, dead ends, self-loops, duplicate stages, and stranded cohorts', () => {
    const orphan = {
      nodes: [
        { id: 'start', kind: 'start' },
        { id: 'n1', kind: 'office', office: HOSTEL },
        { id: 'n2', kind: 'office', office: DEAN },
        { id: 'end', kind: 'end' },
      ],
      edges: [
        { id: 'e1', from: 'start', to: 'n1', condition: null },
        { id: 'e2', from: 'n1', to: 'end', condition: null },
      ],
    };
    assert.ok(validateWorkflowGraph(orphan, valOpts).errorNodeIds.includes('n2'));

    const missingYear = {
      nodes: hostelVacationGraph.nodes,
      edges: [
        hostelVacationGraph.edges[0], // year 1 only
        hostelVacationGraph.edges[1],
        { id: 'e3', from: 'start', to: 'n_hostel', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [2, 3] }] } }, // year 4 stranded!
        hostelVacationGraph.edges[3],
      ],
    };
    const cohortRes = validateWorkflowGraph(missingYear, valOpts);
    assert.equal(cohortRes.valid, false);
    assert.ok(cohortRes.errors.some((e) => e.includes('Year 4')));

    // Audience restricted to years 1..3 makes missingYear valid!
    assert.equal(validateWorkflowGraph(missingYear, { ...valOpts, audience: { departments: [], years: [1, 2, 3] } }).valid, true);

    const deadEndForCohort = {
      nodes: [
        { id: 'start', kind: 'start' },
        { id: 'n1', kind: 'office', office: HOSTEL },
        { id: 'n2', kind: 'office', office: ACADEMIC },
        { id: 'end', kind: 'end' },
      ],
      edges: [
        { id: 'e1', from: 'start', to: 'n1', condition: null },
        { id: 'e2', from: 'n1', to: 'n2', condition: { match: 'all', rules: [{ field: 'year', op: 'in', values: [1] }] } },
        { id: 'e3', from: 'n2', to: 'end', condition: null },
      ],
    };
    const deadRes = validateWorkflowGraph(deadEndForCohort, valOpts);
    assert.equal(deadRes.valid, false);
    assert.ok(deadRes.errors.some((e) => /dead end/i.test(e)));
  });
});

describe('active subgraph resolution and runtime decisions', () => {
  test('Year 2 skips department and does not get stuck at Hostel Office', () => {
    const yr1 = resolveActiveSubgraph(hostelVacationGraph, { year: 1, department: CSE });
    assert.deepEqual([...yr1.activeNodeIds].sort(), ['n_dept', 'n_hostel']);

    const yr2 = resolveActiveSubgraph(hostelVacationGraph, { year: 2, department: CSE });
    assert.deepEqual([...yr2.activeNodeIds], ['n_hostel']);
    assert.equal(yr2.activeEdgeIds.has('e2'), false); // dept->hostel inactive even though its condition is Always
  });

  test('diamond fan-out, AND-join, correction pausing pending sibling without resetting approved node, and final completion', () => {
    const makeApp = (edges) => ({
      status: 'in_review',
      activeKey: 'f:s',
      history: [],
      stages: [
        { nodeId: 'n_dept', office: CSE, officeName: 'CSE', status: 'pending' },
        { nodeId: 'n_hostel', office: HOSTEL, officeName: 'Hostel', status: 'waiting' },
        { nodeId: 'n_dean', office: DEAN, officeName: 'Dean SW', status: 'waiting' },
        { nodeId: 'n_acad', office: ACADEMIC, officeName: 'Academic', status: 'waiting' },
      ],
      edges,
      toObject() { return { answers: [{ fieldKey: 'q1', value: 'v1' }] }; },
      answers: [{ fieldKey: 'q1', value: 'v1' }],
    });

    const yr1Resolved = resolveActiveSubgraph(workshopDiamondGraph, { year: 1, department: CSE });
    const app = makeApp(workshopDiamondGraph.edges.map((e) => ({ ...e, active: yr1Resolved.activeEdgeIds.has(e.id) })));

    assert.equal(willCompleteOnApprove(app, 'n_dept'), false);
    const step1 = applyDecision(app, { decision: 'approve', remarks: '', actorName: 'CSE', nodeId: 'n_dept', officeId: CSE });
    assert.deepEqual(step1.unlockedNodeIds.sort(), ['n_dean', 'n_hostel']);
    assert.equal(app.stages.find((s) => s.nodeId === 'n_hostel').status, 'pending');
    assert.equal(app.stages.find((s) => s.nodeId === 'n_dean').status, 'pending');

    // Hostel requests correction while Dean SW is pending and Dept is approved.
    applyDecision(app, { decision: 'request_correction', remarks: 'Fix date', actorName: 'Hostel', nodeId: 'n_hostel', officeId: HOSTEL });
    assert.equal(app.status, 'correction_requested');
    assert.equal(app.stages.find((s) => s.nodeId === 'n_dept').status, 'approved'); // stays approved
    assert.equal(app.stages.find((s) => s.nodeId === 'n_dean').status, 'pending'); // paused until resubmission
    assert.equal(app.stages.find((s) => s.nodeId === 'n_acad').status, 'waiting'); // downstream paused

    applyResubmission(app, { answers: [{ fieldKey: 'q1', value: 'v2' }], studentName: 'Alice' });
    assert.equal(app.status, 'in_review');
    assert.equal(app.stages.find((s) => s.nodeId === 'n_hostel').status, 'pending');
    assert.equal(app.stages.find((s) => s.nodeId === 'n_dean').status, 'pending');

    // Hostel approves first — Academic must still wait for Dean SW!
    const step2 = applyDecision(app, { decision: 'approve', remarks: '', actorName: 'Hostel', nodeId: 'n_hostel', officeId: HOSTEL });
    assert.deepEqual(step2.unlockedNodeIds, []);
    assert.equal(app.stages.find((s) => s.nodeId === 'n_acad').status, 'waiting');

    // Dean SW approves — now Academic unlocks!
    const step3 = applyDecision(app, { decision: 'approve', remarks: '', actorName: 'Dean SW', nodeId: 'n_dean', officeId: DEAN });
    assert.deepEqual(step3.unlockedNodeIds, ['n_acad']);
    assert.equal(willCompleteOnApprove(app, 'n_acad'), true);

    const step4 = applyDecision(app, { decision: 'approve', remarks: 'OK', actorName: 'Academic', nodeId: 'n_acad', officeId: ACADEMIC });
    assert.equal(step4.completed, true);
    assert.equal(app.status, 'completed');
    assert.equal(app.activeKey, undefined);
  });

  test('rejection cancels remaining pending and waiting sibling/downstream branches', () => {
    const yr1Resolved = resolveActiveSubgraph(workshopDiamondGraph, { year: 1, department: CSE });
    const app = {
      status: 'in_review',
      activeKey: 'f:s',
      history: [],
      stages: [
        { nodeId: 'n_dept', office: CSE, officeName: 'CSE', status: 'approved' },
        { nodeId: 'n_hostel', office: HOSTEL, officeName: 'Hostel', status: 'pending' },
        { nodeId: 'n_dean', office: DEAN, officeName: 'Dean SW', status: 'pending' },
        { nodeId: 'n_acad', office: ACADEMIC, officeName: 'Academic', status: 'waiting' },
      ],
      edges: workshopDiamondGraph.edges.map((e) => ({ ...e, active: yr1Resolved.activeEdgeIds.has(e.id) })),
    };

    applyDecision(app, { decision: 'reject', remarks: 'Not eligible', actorName: 'Hostel', nodeId: 'n_hostel', officeId: HOSTEL });
    assert.equal(app.status, 'rejected');
    assert.equal(app.activeKey, undefined);
    assert.equal(app.stages.find((s) => s.nodeId === 'n_dean').status, 'cancelled');
    assert.equal(app.stages.find((s) => s.nodeId === 'n_acad').status, 'cancelled');
    assert.equal(app.stages.find((s) => s.nodeId === 'n_dept').status, 'approved');
  });
});

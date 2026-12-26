// Pure condition evaluator, validator, label formatter, and deterministic branch coloring.
// Conditions are structured JSON rules (never eval'd) over student year and department.
import {
  CONDITION_COLORS,
  CONDITION_FIELDS,
  CONDITION_MATCH_MODES,
  CONDITION_OPS,
  DEFAULT_EDGE_COLOR,
  YEARS,
} from '../constants.js';
import { badRequest } from '../utils/httpError.js';
import { objectId } from '../utils/input.js';

const toId = (value) => String(value?._id ?? value ?? '');

export function normalizeCondition(raw) {
  if (!raw || !Array.isArray(raw.rules) || raw.rules.length === 0) return null;
  const match = raw.match === 'any' ? 'any' : 'all';
  const rules = raw.rules.map((r) => ({
    field: r.field,
    op: r.op,
    values: [...new Set((r.values || []).map((v) => (r.field === 'year' ? Number(v) : toId(v))))],
  }));
  return { match, rules };
}

export function validateCondition(raw, { activeDepartmentIds = null } = {}) {
  if (raw == null) return null;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw badRequest('Edge condition must be an object.');
  }
  const rules = raw.rules ?? [];
  if (!Array.isArray(rules)) throw badRequest('Edge condition rules must be a list.');
  if (rules.length === 0) return null;
  if (rules.length > 10) throw badRequest('An edge can have at most 10 condition rules.');

  const match = raw.match ?? 'all';
  if (!CONDITION_MATCH_MODES.includes(match)) throw badRequest('Condition match mode must be "all" or "any".');

  const normalizedRules = rules.map((rule) => {
    if (!rule || typeof rule !== 'object') throw badRequest('Invalid condition rule.');
    if (!CONDITION_FIELDS.includes(rule.field)) throw badRequest(`Unsupported condition field "${rule.field}".`);
    if (!CONDITION_OPS.includes(rule.op)) throw badRequest(`Unsupported condition operator "${rule.op}".`);
    if (!Array.isArray(rule.values) || rule.values.length === 0) {
      throw badRequest(`Condition rule for "${rule.field}" needs at least one value.`);
    }

    if (rule.field === 'year') {
      const years = [...new Set(rule.values.map(Number))];
      if (years.some((y) => !YEARS.includes(y))) throw badRequest('Year condition must contain values between 1 and 4.');
      years.sort((a, b) => a - b);
      return { field: 'year', op: rule.op, values: years };
    }

    const depts = [...new Set(rule.values.map((id) => objectId(id, 'condition department')))];
    if (activeDepartmentIds && depts.some((id) => !activeDepartmentIds.has(id))) {
      throw badRequest('Condition references an inactive or unknown department.');
    }
    depts.sort();
    return { field: 'department', op: rule.op, values: depts };
  });

  return { match, rules: normalizedRules };
}

function evaluateRule(rule, student) {
  if (rule.field === 'year') {
    const year = Number(student.year);
    const has = rule.values.map(Number).includes(year);
    return rule.op === 'not_in' ? !has : has;
  }
  if (rule.field === 'department') {
    const deptId = toId(student.department);
    const has = rule.values.map(toId).includes(deptId);
    return rule.op === 'not_in' ? !has : has;
  }
  return false;
}

export function evaluateCondition(condition, student) {
  if (!condition || !Array.isArray(condition.rules) || condition.rules.length === 0) return true;
  if (condition.match === 'any') return condition.rules.some((rule) => evaluateRule(rule, student));
  return condition.rules.every((rule) => evaluateRule(rule, student));
}

function formatYearValues(values) {
  const sorted = [...new Set(values.map(Number))].sort((a, b) => a - b);
  if (sorted.length === 1) return `Year ${sorted[0]}`;
  const isRange = sorted.every((v, i) => i === 0 || v === sorted[i - 1] + 1);
  if (isRange && sorted.length >= 2) return `Years ${sorted[0]}–${sorted[sorted.length - 1]}`;
  return `Years ${sorted.join(', ')}`;
}

function shortDeptLabel(name) {
  const trimmed = String(name || 'Dept').trim();
  const known = {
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
  return known[trimmed] || trimmed;
}

export function formatConditionLabel(condition, departmentNames = new Map()) {
  if (!condition || !Array.isArray(condition.rules) || condition.rules.length === 0) return 'Always';
  const parts = condition.rules.map((rule) => {
    if (rule.field === 'year') {
      const label = formatYearValues(rule.values);
      return rule.op === 'not_in' ? `Not ${label}` : label;
    }
    const names = rule.values.map((id) => {
      const key = toId(id);
      const raw = departmentNames instanceof Map ? departmentNames.get(key) : departmentNames?.[key];
      return shortDeptLabel(raw || 'Dept');
    });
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

export function assignConditionColors(edges) {
  const colorBySig = new Map();
  const result = new Map();
  for (const edge of edges) {
    const sig = conditionSignature(edge.condition);
    if (!sig) {
      result.set(edge.id, DEFAULT_EDGE_COLOR);
      continue;
    }
    if (!colorBySig.has(sig)) {
      colorBySig.set(sig, CONDITION_COLORS[colorBySig.size % CONDITION_COLORS.length]);
    }
    result.set(edge.id, colorBySig.get(sig));
  }
  return result;
}

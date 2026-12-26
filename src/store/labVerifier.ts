import type { LabGoal } from '../curriculum/types';
import {
  formatEngineeringValue,
  getComponentPinPositions,
} from '../engine/componentCatalog';
import type {
  CircuitComponent,
  CircuitDocument,
  ComponentSimState,
  SimulationSnapshot,
} from '../engine/types';

export interface LabGoalResult {
  goalId: string;
  description: string;
  passed: boolean;
  measured: string;
  expected: string;
  numericValue?: number;
}

export interface LabVerificationResult {
  passed: boolean;
  passedCount: number;
  totalCount: number;
  results: LabGoalResult[];
}

function defaultUnitForGoal(goal: LabGoal): string {
  if (goal.unit) return goal.unit;
  switch (goal.kind) {
    case 'component_voltage':
    case 'node_voltage':
    case 'peak_voltage':
      return 'V';
    case 'component_current':
      return 'A';
    case 'component_power':
      return 'W';
    default:
      return '';
  }
}

function formatExpected(goal: LabGoal, unit: string): string {
  if (goal.kind === 'component_present') {
    const label = goal.componentLabel || goal.componentType || 'component';
    return `Include ${label}`;
  }

  if (goal.targetValue !== undefined) {
    const tol = goal.tolerancePercent ?? 5;
    return `${formatEngineeringValue(goal.targetValue, unit, 3)} ±${tol}%`;
  }

  if (goal.min !== undefined && goal.max !== undefined) {
    return `${formatEngineeringValue(goal.min, unit, 3)} – ${formatEngineeringValue(goal.max, unit, 3)}`;
  }
  if (goal.min !== undefined) {
    return `≥ ${formatEngineeringValue(goal.min, unit, 3)}`;
  }
  if (goal.max !== undefined) {
    return `≤ ${formatEngineeringValue(goal.max, unit, 3)}`;
  }
  return 'Valid reading';
}

function findMatchingComponents(
  goal: LabGoal,
  components: CircuitComponent[],
): CircuitComponent[] {
  const targetLabel = goal.componentLabel?.trim().toLowerCase();
  const targetType = goal.componentType?.trim().toLowerCase();

  if (targetLabel) {
    const byLabel = components.filter(
      (c) => c.label.trim().toLowerCase() === targetLabel,
    );
    if (byLabel.length > 0) return byLabel;
  }

  if (targetType) {
    return components.filter((c) => c.type.toLowerCase() === targetType);
  }

  return [];
}

function useMagnitudeComparison(goal: LabGoal): boolean {
  if (goal.kind === 'peak_voltage') return true;
  if (
    goal.kind !== 'component_voltage' &&
    goal.kind !== 'component_current' &&
    goal.kind !== 'component_power'
  ) {
    return false;
  }
  if (goal.targetValue !== undefined) {
    return goal.targetValue >= 0;
  }
  const minOk = goal.min === undefined || goal.min >= 0;
  const maxOk = goal.max === undefined || goal.max >= 0;
  return minOk && maxOk;
}

function checkNumericValue(
  rawValue: number,
  goal: LabGoal,
): { passed: boolean; effectiveValue: number; distance: number } {
  if (!Number.isFinite(rawValue)) {
    return { passed: false, effectiveValue: rawValue, distance: Infinity };
  }

  const effective = useMagnitudeComparison(goal) ? Math.abs(rawValue) : rawValue;

  if (goal.targetValue !== undefined) {
    const tolPercent = goal.tolerancePercent ?? 5;
    const target = goal.targetValue;
    const tolAbs =
      Math.abs(target) < 1e-12
        ? 0.01
        : Math.abs(target) * (tolPercent / 100) + 1e-12;
    const dist = Math.abs(effective - target);
    return {
      passed: dist <= tolAbs,
      effectiveValue: effective,
      distance: dist,
    };
  }

  const aboveMin = goal.min === undefined || effective >= goal.min - 1e-9;
  const belowMax = goal.max === undefined || effective <= goal.max + 1e-9;
  const passed = aboveMin && belowMax;

  let distance = 0;
  if (!aboveMin && goal.min !== undefined) {
    distance = goal.min - effective;
  } else if (!belowMax && goal.max !== undefined) {
    distance = effective - goal.max;
  }

  return { passed, effectiveValue: effective, distance };
}

function readNodeVoltageFromSnapshot(
  goal: LabGoal,
  comp: CircuitComponent | undefined,
  circuit: CircuitDocument,
  snapshot: SimulationSnapshot,
): number | undefined {
  // 1) Explicit pinId on matched component
  if (comp && goal.pinId) {
    const fromPinMap = snapshot.pinVoltages[comp.id]?.[goal.pinId];
    if (fromPinMap !== undefined) return fromPinMap;
    const fromCompState = snapshot.components[comp.id]?.pinVoltages?.[goal.pinId];
    if (fromCompState !== undefined) return fromCompState;
  }

  // 2) Explicit grid coordinate
  if (goal.nodeCoord) {
    const key = `${goal.nodeCoord.x},${goal.nodeCoord.y}`;
    if (snapshot.nodeVoltages[key] !== undefined) {
      return snapshot.nodeVoltages[key];
    }
    // Fallback: locate any component pin sitting at those integer grid coordinates
    for (const c of circuit.components) {
      const pins = getComponentPinPositions(c);
      for (const [pinId, pt] of Object.entries(pins)) {
        if (pt.x === goal.nodeCoord.x && pt.y === goal.nodeCoord.y) {
          const v =
            snapshot.pinVoltages[c.id]?.[pinId] ??
            snapshot.components[c.id]?.pinVoltages?.[pinId];
          if (v !== undefined) return v;
        }
      }
    }
  }

  // 3) Fallback to component's primary pin / terminal voltage
  if (comp) {
    const state = snapshot.components[comp.id];
    if (state) {
      if (goal.pinId && state.pinVoltages[goal.pinId] !== undefined) {
        return state.pinVoltages[goal.pinId];
      }
      return state.voltage;
    }
  }

  return undefined;
}

function readMetricFromComponent(
  kind: LabGoal['kind'],
  state: ComponentSimState | undefined,
): number | undefined {
  if (!state) return undefined;
  switch (kind) {
    case 'component_voltage':
      return state.voltage;
    case 'component_current':
      return state.current;
    case 'component_power':
      return state.power;
    default:
      return undefined;
  }
}

function evaluateSingleGoal(
  goal: LabGoal,
  circuit: CircuitDocument,
  snapshot: SimulationSnapshot,
  history: SimulationSnapshot[],
): LabGoalResult {
  const unit = defaultUnitForGoal(goal);
  const expected = formatExpected(goal, unit);
  const matches = findMatchingComponents(goal, circuit.components);

  if (goal.kind === 'component_present') {
    const required = goal.min ?? 1;
    const count = matches.length;
    const passed = count >= required;
    return {
      goalId: goal.id,
      description: goal.description,
      passed,
      measured: count > 0 ? `Present (${count})` : 'Missing',
      expected,
      numericValue: count,
    };
  }

  if (goal.kind === 'peak_voltage') {
    const computePeak = (comp: CircuitComponent | undefined): number | undefined => {
      let maxAbs: number | undefined;
      for (const snap of history) {
        let v: number | undefined;
        if (comp) {
          if (goal.pinId) {
            v = readNodeVoltageFromSnapshot(goal, comp, circuit, snap);
          } else {
            v = snap.components[comp.id]?.voltage;
          }
        } else {
          v = readNodeVoltageFromSnapshot(goal, undefined, circuit, snap);
        }
        if (v !== undefined && Number.isFinite(v)) {
          const av = Math.abs(v);
          maxAbs = maxAbs === undefined ? av : Math.max(maxAbs, av);
        }
      }
      return maxAbs;
    };

    if (matches.length === 0 && !goal.nodeCoord) {
      return {
        goalId: goal.id,
        description: goal.description,
        passed: false,
        measured: 'Not found',
        expected,
      };
    }

    const candidates = matches.length > 0 ? matches : [undefined];
    let best:
      | { passed: boolean; value: number; distance: number }
      | undefined;

    for (const comp of candidates) {
      const peak = computePeak(comp);
      if (peak === undefined) continue;
      const check = checkNumericValue(peak, goal);
      if (
        !best ||
        (check.passed && !best.passed) ||
        (check.passed === best.passed && check.distance < best.distance)
      ) {
        best = { passed: check.passed, value: peak, distance: check.distance };
      }
    }

    if (!best) {
      return {
        goalId: goal.id,
        description: goal.description,
        passed: false,
        measured: 'No reading',
        expected,
      };
    }

    return {
      goalId: goal.id,
      description: goal.description,
      passed: best.passed,
      measured: formatEngineeringValue(best.value, unit, 3),
      expected,
      numericValue: best.value,
    };
  }

  if (goal.kind === 'node_voltage') {
    const candidates = matches.length > 0 ? matches : [undefined];
    if (matches.length === 0 && !goal.nodeCoord) {
      return {
        goalId: goal.id,
        description: goal.description,
        passed: false,
        measured: 'Node not found',
        expected,
      };
    }

    let best:
      | { passed: boolean; value: number; distance: number }
      | undefined;

    for (const comp of candidates) {
      const v = readNodeVoltageFromSnapshot(goal, comp, circuit, snapshot);
      if (v === undefined) continue;
      const check = checkNumericValue(v, goal);
      if (
        !best ||
        (check.passed && !best.passed) ||
        (check.passed === best.passed && check.distance < best.distance)
      ) {
        best = {
          passed: check.passed,
          value: check.effectiveValue,
          distance: check.distance,
        };
      }
    }

    if (!best) {
      return {
        goalId: goal.id,
        description: goal.description,
        passed: false,
        measured: 'No reading',
        expected,
      };
    }

    return {
      goalId: goal.id,
      description: goal.description,
      passed: best.passed,
      measured: formatEngineeringValue(best.value, unit, 3),
      expected,
      numericValue: best.value,
    };
  }

  // component_voltage | component_current | component_power
  if (matches.length === 0) {
    return {
      goalId: goal.id,
      description: goal.description,
      passed: false,
      measured: 'Not found',
      expected,
    };
  }

  let best:
    | { passed: boolean; value: number; distance: number }
    | undefined;

  for (const comp of matches) {
    const val = readMetricFromComponent(goal.kind, snapshot.components[comp.id]);
    if (val === undefined) continue;
    const check = checkNumericValue(val, goal);
    if (
      !best ||
      (check.passed && !best.passed) ||
      (check.passed === best.passed && check.distance < best.distance)
    ) {
      best = {
        passed: check.passed,
        value: check.effectiveValue,
        distance: check.distance,
      };
    }
  }

  if (!best) {
    return {
      goalId: goal.id,
      description: goal.description,
      passed: false,
      measured: 'No reading',
      expected,
    };
  }

  return {
    goalId: goal.id,
    description: goal.description,
    passed: best.passed,
    measured: formatEngineeringValue(best.value, unit, 3),
    expected,
    numericValue: best.value,
  };
}

/**
 * Evaluate a set of interactive lab goals against the live circuit and MNA simulation snapshot.
 */
export function evaluateLabGoals(
  goals: LabGoal[],
  circuit: CircuitDocument,
  snapshot: SimulationSnapshot,
  recentSnapshots?: SimulationSnapshot[],
): LabVerificationResult {
  const history =
    recentSnapshots && recentSnapshots.length > 0 ? recentSnapshots : [snapshot];

  const results = goals.map((goal) =>
    evaluateSingleGoal(goal, circuit, snapshot, history),
  );
  const passedCount = results.filter((r) => r.passed).length;

  return {
    passed: results.length > 0 && passedCount === results.length,
    passedCount,
    totalCount: results.length,
    results,
  };
}

/**
 * Dense linear system solver (A * x = b) using Gaussian elimination
 * with scaled partial pivoting, zero-pivot protection, and NaN/Infinity guards.
 */

const PIVOT_EPS = 1e-18;

/**
 * Solves the linear system A * x = b without mutating the input arrays.
 * Returns the solution vector x, or null if the system is singular or ill-posed.
 */
export function solveLinearSystem(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  if (n === 0) {
    return [];
  }
  if (A.length !== n) {
    return null;
  }

  // Clone matrix and RHS, and compute per-row infinity norm for scaling.
  const M: number[][] = new Array(n);
  const rhs: number[] = new Array(n);
  const scale: number[] = new Array(n);

  for (let i = 0; i < n; i++) {
    const srcRow = A[i];
    if (!srcRow || srcRow.length !== n) {
      return null;
    }
    const bi = b[i];
    if (!Number.isFinite(bi)) {
      return null;
    }
    const rowCopy = new Array<number>(n);
    let maxAbs = 0;
    for (let j = 0; j < n; j++) {
      const val = srcRow[j];
      if (!Number.isFinite(val)) {
        return null;
      }
      rowCopy[j] = val;
      const absVal = Math.abs(val);
      if (absVal > maxAbs) {
        maxAbs = absVal;
      }
    }
    if (maxAbs < PIVOT_EPS) {
      return null;
    }
    M[i] = rowCopy;
    rhs[i] = bi;
    scale[i] = maxAbs;
  }

  // Forward elimination with scaled partial pivoting.
  for (let k = 0; k < n; k++) {
    let pivotRow = k;
    let maxRatio = Math.abs(M[k][k]) / scale[k];

    for (let i = k + 1; i < n; i++) {
      const ratio = Math.abs(M[i][k]) / scale[i];
      if (ratio > maxRatio) {
        maxRatio = ratio;
        pivotRow = i;
      }
    }

    const pivotVal = M[pivotRow][k];
    if (!Number.isFinite(pivotVal) || Math.abs(pivotVal) < PIVOT_EPS) {
      return null;
    }

    if (pivotRow !== k) {
      const tmpRow = M[k];
      M[k] = M[pivotRow];
      M[pivotRow] = tmpRow;

      const tmpB = rhs[k];
      rhs[k] = rhs[pivotRow];
      rhs[pivotRow] = tmpB;

      const tmpS = scale[k];
      scale[k] = scale[pivotRow];
      scale[pivotRow] = tmpS;
    }

    const diag = M[k][k];
    const rowK = M[k];
    const rhsK = rhs[k];

    for (let i = k + 1; i < n; i++) {
      const rowI = M[i];
      const entry = rowI[k];
      if (entry === 0) {
        continue;
      }
      const factor = entry / diag;
      if (!Number.isFinite(factor)) {
        return null;
      }
      rowI[k] = 0;
      for (let j = k + 1; j < n; j++) {
        rowI[j] -= factor * rowK[j];
      }
      rhs[i] -= factor * rhsK;
    }
  }

  // Back substitution.
  const x = new Array<number>(n).fill(0);
  for (let i = n - 1; i >= 0; i--) {
    const rowI = M[i];
    const diag = rowI[i];
    if (!Number.isFinite(diag) || Math.abs(diag) < PIVOT_EPS) {
      return null;
    }
    let sum = rhs[i];
    for (let j = i + 1; j < n; j++) {
      sum -= rowI[j] * x[j];
    }
    const xi = sum / diag;
    if (!Number.isFinite(xi)) {
      return null;
    }
    x[i] = xi;
  }

  return x;
}

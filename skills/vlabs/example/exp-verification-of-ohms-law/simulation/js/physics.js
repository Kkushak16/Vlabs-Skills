// Circuit model. No page access here, so it can be tested alone.
const SUPPLY_OHMS = 0.5;
const AMMETER_OHMS = 0.5;
const VOLTMETER_OHMS = 1e7;
const KEY_OHMS = 0.001;
const FUSE_AMPS = 0.5;
const SUPPLY_LIMIT_AMPS = 1;
const WIRE_OHMS = 1e-4;
const LEAK_SIEMENS = 1e-11; // keeps unconnected parts solvable

const TERMINAL_NAMES = ["S+", "S-", "K1", "K2", "A+", "A-", "V+", "V-", "R1", "R2"];

// Gaussian elimination with pivoting: solves matrix * x = vector.
function solveLinear(matrix, vector) {
  const n = vector.length;
  const rows = matrix.map((row, i) => [...row, vector[i]]);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(rows[r][col]) > Math.abs(rows[pivot][col])) pivot = r;
    [rows[col], rows[pivot]] = [rows[pivot], rows[col]];
    for (let r = col + 1; r < n; r++) {
      const factor = rows[r][col] / rows[col][col];
      for (let c = col; c <= n; c++) rows[r][c] -= factor * rows[col][c];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = rows[r][n];
    for (let c = r + 1; c < n; c++) sum -= rows[r][c] * x[c];
    x[r] = sum / rows[r][r];
  }
  return x;
}

// Resistance of a uniform wire: R = ρL / A.
function wireResistance(resistivity, length, diameter) {
  return (resistivity * length) / (Math.PI * (diameter / 2) ** 2);
}

// Finds the meter readings for any wiring by nodal analysis.
// wires: [["S+", "K1"], ...]. Returns volts and amperes.
function solveCircuit(wires, { volts, keyClosed, fuseGood, resistance }) {
  const index = (name) => TERMINAL_NAMES.indexOf(name);
  const matrix = TERMINAL_NAMES.map((_, i) => TERMINAL_NAMES.map((__, j) => (i === j ? LEAK_SIEMENS : 0)));
  const vector = TERMINAL_NAMES.map(() => 0);
  const addResistor = (a, b, ohms) => {
    const [i, j] = [index(a), index(b)];
    matrix[i][i] += 1 / ohms; matrix[j][j] += 1 / ohms;
    matrix[i][j] -= 1 / ohms; matrix[j][i] -= 1 / ohms;
  };
  for (const [a, b] of wires) addResistor(a, b, WIRE_OHMS);
  addResistor("S+", "S-", SUPPLY_OHMS);
  vector[index("S+")] += volts / SUPPLY_OHMS;
  vector[index("S-")] -= volts / SUPPLY_OHMS;
  if (keyClosed) addResistor("K1", "K2", KEY_OHMS);
  if (fuseGood) addResistor("A+", "A-", AMMETER_OHMS);
  addResistor("V+", "V-", VOLTMETER_OHMS);
  addResistor("R1", "R2", resistance);

  const potential = solveLinear(matrix, vector);
  const across = (a, b) => potential[index(a)] - potential[index(b)];
  return {
    voltmeter: across("V+", "V-"),
    ammeter: fuseGood ? across("A+", "A-") / AMMETER_OHMS : 0,
    supply: (volts - across("S+", "S-")) / SUPPLY_OHMS,
    specimen: across("R1", "R2") / resistance,
    wires: wires.map(([a, b]) => across(a, b) / WIRE_OHMS), // positive from the first terminal to the second
  };
}

// True when closing the key would make both meters read the resistor correctly.
function isWiredCorrectly(wires, resistance) {
  const reading = solveCircuit(wires, { volts: 5, keyClosed: true, fuseGood: true, resistance });
  const open = solveCircuit(wires, { volts: 5, keyClosed: false, fuseGood: true, resistance });
  return reading.ammeter > 0.001 && Math.abs(open.ammeter) < 1e-4
    && Math.abs(reading.voltmeter / reading.ammeter / resistance - 1) < 0.002;
}

import { getPresetCircuit } from './presets';
import type { Chapter, PartMeta } from './types';

export const PART_1_META: PartMeta = {
  number: 1,
  title: 'Revision of some basic mathematics',
  subtitle: 'Chapters 1–2 · Engineering Numeracy, Algebra, Trig & Graphs',
  chapterNumbers: [1, 2],
  description:
    'Refresh the core arithmetic, algebraic manipulation, trigonometry, logarithms, and graphing techniques that underpin every electrical and electronic calculation.',
  revisionTestId: 'mcq_ch1_2',
};

export const CHAPTERS_PART_1: Chapter[] = [
  // =========================================================================
  // Chapter 1: Some mathematics revision
  // =========================================================================
  {
    number: 1,
    partNumber: 1,
    title: 'Some mathematics revision',
    subtitle: 'Calculators, fractions, percentages, ratios, indices, algebra & simultaneous equations',
    summary:
      'Build fluency with engineering calculator entry, exact fractions, percentages, ratios and proportionality, laws of indices, bracket expansion, simple equations, formula transposition, and simultaneous linear equations.',
    learningObjectives: [
      'Evaluate multi-term engineering formulae cleanly using scientific/engineering notation on a calculator.',
      'Convert fluently between fractions, decimals, percentages, and ratios in circuit problems.',
      'Apply the laws of indices to simplify powers of 10 and algebraic variables.',
      'Expand brackets, solve linear equations, transpose formulae for any subject, and solve 2×2 simultaneous equations.',
    ],
    estimatedMinutes: 35,
    presetIds: ['ohms_law', 'voltage_divider'],
    sections: [
      {
        id: 'ch1-s1',
        title: '1.1 Engineering Calculators, Fractions, Percentages & Ratios',
        body:
          'Accurate electrical work starts with reliable numerical entry. Enter SI prefixes directly with your calculator exponent key (`EXP` or `×10^x`) rather than typing strings of zeros, and keep full precision until the final rounding step.\n\nWhen working with parallel resistor networks, exact **fractions** keep intermediate errors at zero: add fractions by finding the lowest common denominator (LCD) before converting to decimals. **Percentages** express tolerances, efficiencies, and voltage regulation relative to a reference ($\\text{part}/\\text{whole} \\times 100\\%$), while **ratios and proportions** scale divider networks and transformer windings cleanly.',
        formulas: [
          {
            id: 'ch1-f-pct',
            name: 'Percentage Change',
            latex: '\\%\\,\\text{change} = \\frac{\\text{new value} - \\text{original value}}{\\text{original value}} \\times 100\\%',
            unit: '%',
          },
          {
            id: 'ch1-f-frac',
            name: 'Adding Fractions (Parallel Rule)',
            latex: '\\frac{a}{b} + \\frac{c}{d} = \\frac{ad + bc}{bd}',
          },
        ],
        keyTakeaways: [
          'Use parentheses around denominators when keying fractions such as $\\frac{1}{1/R_1 + 1/R_2}$.',
          'A tolerance of $\\pm 5\\%$ on $470\\,\\Omega$ gives a range of $446.5\\,\\Omega$ to $493.5\\,\\Omega$.',
          'Ratios divide a total proportionally: sharing $V$ in ratio $R_1 : R_2$ assigns $\\frac{R_1}{R_1+R_2}V$ to $R_1$.',
        ],
        presetId: 'voltage_divider',
      },
      {
        id: 'ch1-s2',
        title: '1.2 Laws of Indices & Powers of Ten',
        body:
          'Electrical quantities span over 20 orders of magnitude—from picofarads ($10^{-12}\\,\\text{F}$) to gigahertz ($10^{9}\\,\\text{Hz}$). The **laws of indices** let you combine powers quickly by mental arithmetic before touching a calculator.\n\nNotice how multiplying terms with the same base **adds** exponents, dividing **subtracts** exponents, and raising a power to another power **multiplies** exponents. Any non-zero base to the power zero equals $1$, and a negative exponent simply denotes the reciprocal.',
        formulas: [
          {
            id: 'ch1-f-idx1',
            name: 'Fundamental Index Laws',
            latex: 'a^m \\cdot a^n = a^{m+n}, \\quad \\frac{a^m}{a^n} = a^{m-n}, \\quad (a^m)^n = a^{mn}',
          },
          {
            id: 'ch1-f-idx2',
            name: 'Zero, Negative & Fractional Indices',
            latex: 'a^0 = 1, \\quad a^{-n} = \\frac{1}{a^n}, \\quad a^{m/n} = \\sqrt[n]{a^m}',
          },
        ],
        keyTakeaways: [
          'Express values in **engineering notation** so exponents are multiples of 3 ($10^{-9}, 10^{-6}, 10^{-3}, 10^3, 10^6$).',
          'Example: $2\\,\\text{k}\\Omega \\times 5\\,\\text{mA} = (2\\times 10^3)(5\\times 10^{-3}) = 10\\,\\text{V}$.',
        ],
        callout: {
          kind: 'bird_note',
          title: 'Quick sanity check',
          content:
            'Estimating powers of ten in your head catches decimal-point and prefix typos immediately—for instance, $1\\,\\text{mA}$ across $1\\,\\text{k}\\Omega$ must always be $1\\,\\text{V}$.',
        },
      },
      {
        id: 'ch1-s3',
        title: '1.3 Brackets, Simple Equations & Transposition of Formulae',
        body:
          'When expanding **brackets**, distribute the outer factor to every term inside, paying careful attention to negative signs: $-2(x - 3) = -2x + 6$.\n\nTo **solve a simple equation** or **transpose a formula**, apply the exact same inverse operation to both sides in reverse order of precedence (undo additions/subtractions first, then multiplications/divisions, then powers/roots). Keeping the equation balanced isolates the target variable cleanly—essential for finding $R$ from $P = V^2/R$, or $C$ from $f_c = 1/(2\\pi RC)$.',
        formulas: [
          {
            id: 'ch1-f-trans',
            name: 'Transposing the Power Formula',
            latex: 'P = I^2 R \\implies R = \\frac{P}{I^2}, \\quad I = \\sqrt{\\frac{P}{R}}',
          },
          {
            id: 'ch1-f-par',
            name: 'Isolating a Parallel Branch',
            latex: '\\frac{1}{R_T} = \\frac{1}{R_1} + \\frac{1}{R_2} \\implies R_2 = \\frac{R_1 R_T}{R_1 - R_T}',
          },
        ],
        keyTakeaways: [
          'Flip negative signs across every term inside parentheses when preceded by a minus sign.',
          'Cross-multiplying eliminates fractions rapidly: $\\frac{a}{b} = \\frac{c}{d} \\iff ad = bc$.',
          'Check your transposed formula by plugging simple test numbers back into both forms.',
        ],
        presetId: 'ohms_law',
      },
      {
        id: 'ch1-s4',
        title: '1.4 Simultaneous Linear Equations',
        body:
          'Kirchhoff’s mesh and nodal analyses routinely produce pairs of **simultaneous equations** with two unknown currents or voltages:\n$$a_1 x + b_1 y = c_1, \\qquad a_2 x + b_2 y = c_2$$\nYou can solve them either by **elimination** (scaling equations so one variable cancels on addition/subtraction) or by **substitution** (isolating one variable from the simpler equation and inserting it into the other). Always substitute both answers back into *both* original equations to verify zero residual error.',
        formulas: [
          {
            id: 'ch1-f-cramer',
            name: 'Determinant Solution (2×2)',
            latex: 'x = \\frac{c_1 b_2 - c_2 b_1}{a_1 b_2 - a_2 b_1}, \\quad y = \\frac{a_1 c_2 - a_2 c_1}{a_1 b_2 - a_2 b_1}',
          },
        ],
        keyTakeaways: [
          'Elimination is usually fastest for integer coefficients; substitution shines when one coefficient is $1$.',
          'If $a_1 b_2 - a_2 b_1 = 0$, the equations are parallel/dependent and have no unique solution.',
        ],
      },
    ],
    workedExamples: [
      {
        id: 'ch1-ex1',
        title: 'Transposing the RC Cut-Off Formula',
        problem:
          'Given $f_c = \\frac{1}{2\\pi R C}$, transpose the formula to make $C$ the subject, and calculate $C$ when $f_c = 1\\,\\text{kHz}$ and $R = 1.59\\,\\text{k}\\Omega$.',
        given: ['$f_c = 1000\\,\\text{Hz}$', '$R = 1590\\,\\Omega$'],
        steps: [
          'Multiply both sides by $C$: $f_c C = \\frac{1}{2\\pi R}$.',
          'Divide both sides by $f_c$: $C = \\frac{1}{2\\pi R f_c}$.',
          'Substitute SI values: $C = \\frac{1}{2\\pi \\times 1590 \\times 1000} = \\frac{1}{9.99\\times 10^6}$.',
          'Evaluate: $C \\approx 1.001\\times 10^{-7}\\,\\text{F} = 100\\,\\text{nF}$.',
        ],
        answer: '$C = 100\\,\\text{nF}$',
      },
      {
        id: 'ch1-ex2',
        title: 'Solving Two-Loop Mesh Currents',
        problem:
          'Solve the simultaneous loop equations for currents $I_1$ and $I_2$ (in amperes): $3I_1 - I_2 = 10$ and $-I_1 + 4I_2 = 4$.',
        steps: [
          'Multiply the second equation by $3$: $-3I_1 + 12I_2 = 12$.',
          'Add to the first equation to eliminate $I_1$: $11I_2 = 22 \\implies I_2 = 2\\,\\text{A}$.',
          'Substitute $I_2 = 2$ into the first equation: $3I_1 - 2 = 10 \\implies 3I_1 = 12 \\implies I_1 = 4\\,\\text{A}$.',
          'Verify in equation 2: $-(4) + 4(2) = 4$ ✓.',
        ],
        answer: '$I_1 = 4\\,\\text{A},\\; I_2 = 2\\,\\text{A}$',
      },
    ],
    flashcards: [
      {
        id: 'ch1-fc1',
        chapterNumber: 1,
        front: 'What is the result of simplifying $\\frac{a^7 \\times a^{-2}}{a^3}$?',
        back: '$a^{7 + (-2) - 3} = a^2$.',
        category: 'formula',
      },
      {
        id: 'ch1-fc2',
        chapterNumber: 1,
        front: 'What is the value of any non-zero quantity raised to the power $0$?',
        back: '$1$ (i.e. $x^0 = 1$ for $x \\neq 0$).',
        category: 'law',
      },
      {
        id: 'ch1-fc3',
        chapterNumber: 1,
        front: 'How do you divide a total voltage $V$ between two series resistors $R_1$ and $R_2$?',
        back: '$V_1 = \\frac{R_1}{R_1 + R_2}V$ and $V_2 = \\frac{R_2}{R_1 + R_2}V$.',
        category: 'formula',
      },
      {
        id: 'ch1-fc4',
        chapterNumber: 1,
        front: 'Transpose $P = I^2 R$ to make $I$ the subject.',
        back: '$I = \\sqrt{\\frac{P}{R}}$.',
        category: 'formula',
      },
      {
        id: 'ch1-fc5',
        chapterNumber: 1,
        front: 'Expand and simplify $3(2x - 4) - 2(x - 5)$.',
        back: '$6x - 12 - 2x + 10 = 4x - 2$.',
        category: 'practical',
      },
      {
        id: 'ch1-fc6',
        chapterNumber: 1,
        front: 'If a resistor is rated $1\\,\\text{k}\\Omega \\pm 10\\%$, what is its allowable range?',
        back: '$900\\,\\Omega$ to $1100\\,\\Omega$.',
        category: 'practical',
      },
    ],
    quiz: [
      {
        id: 'ch1-q1',
        chapterNumber: 1,
        type: 'mcq',
        difficulty: 'easy',
        prompt: 'Which expression is equivalent to $\\frac{(10^3)^2 \\times 10^{-4}}{10^{-1}}$?',
        options: ['$10^1$', '$10^2$', '$10^3$', '$10^5$'],
        correctIndex: 2,
        explanation:
          '$(10^3)^2 = 10^6$. Adding exponents in numerator gives $10^{6-4} = 10^2$. Dividing by $10^{-1}$ gives $10^{2-(-1)} = 10^3$.',
      },
      {
        id: 'ch1-q2',
        chapterNumber: 1,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A $24\\,\\text{V}$ supply feeds two resistors in the ratio $3 : 5$. What is the voltage across the larger resistor?',
        correctValue: 15,
        tolerancePercent: 1,
        unit: 'V',
        hint: 'Total parts = 3 + 5 = 8.',
        explanation:
          'Each ratio part equals $24 / 8 = 3\\,\\text{V}$. The larger resistor receives $5 \\times 3 = 15\\,\\text{V}$.',
      },
      {
        id: 'ch1-q3',
        chapterNumber: 1,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Transposing $v = u + at$ for $a$ yields:',
        options: ['$a = \\frac{v + u}{t}$', '$a = \\frac{v - u}{t}$', '$a = (v - u)t$', '$a = \\frac{t}{v - u}$'],
        correctIndex: 1,
        explanation: 'Subtract $u$ from both sides ($v - u = at$), then divide by $t$.',
      },
      {
        id: 'ch1-q4',
        chapterNumber: 1,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Solve for $x$ in the simultaneous system $2x + y = 11$ and $x - y = 1$.',
        correctValue: 4,
        tolerancePercent: 1,
        unit: '',
        hint: 'Add the two equations directly to eliminate $y$.',
        explanation: 'Adding gives $3x = 12$, so $x = 4$ (and $y = 3$).',
      },
      {
        id: 'ch1-q5',
        chapterNumber: 1,
        type: 'circuit',
        difficulty: 'easy',
        prompt:
          'Apply ratio division on this $12\\,\\text{V}$ voltage divider: adjust **R1** and/or **R2** so the voltage across **R2** is **$6\\,\\text{V}$** (a 1:1 ratio).',
        presetId: 'voltage_divider',
        starterCircuit: getPresetCircuit('voltage_divider'),
        hint: 'Set R2 equal to R1 (for example, both 1 kΩ or both 2 kΩ).',
        goals: [
          {
            id: 'ch1-g1',
            description: 'Voltage across R2 equals 6 V (±0.3 V)',
            kind: 'component_voltage',
            componentLabel: 'R2',
            min: 5.7,
            max: 6.3,
            unit: 'V',
          },
        ],
        explanation: 'When $R_1 = R_2$, the divider splits $12\\,\\text{V}$ equally: $V_{R2} = \\frac{1}{2}\\times 12\\,\\text{V} = 6\\,\\text{V}$.',
      },
    ],
  },

  // =========================================================================
  // Chapter 2: Further mathematics revision
  // =========================================================================
  {
    number: 2,
    partNumber: 1,
    title: 'Further mathematics revision',
    subtitle: 'Radians, trigonometry, logarithms, exponentials, straight-line graphs & common areas',
    summary:
      'Master angular measure in radians and degrees, right-angled triangle trigonometry, common and natural logarithms, exponential growth/decay equations, straight-line graph gradients and intercepts, and area calculations.',
    learningObjectives: [
      'Convert between degrees and radians and compute arc lengths and angular velocity.',
      'Solve right-angled triangles using Pythagoras’ theorem and sine, cosine, and tangent ratios.',
      'Apply logarithm laws to solve exponential transient equations for time $t$ and express gain in decibels.',
      'Extract gradient $m$ and intercept $c$ from straight-line plots and compute areas of standard shapes.',
    ],
    estimatedMinutes: 40,
    presetIds: ['rc_charging'],
    sections: [
      {
        id: 'ch2-s1',
        title: '2.1 Radians, Degrees & Right-Angle Trigonometry',
        body:
          'While circuit diagrams often label phase shifts in **degrees**, AC calculus and angular frequency $\\omega = 2\\pi f$ operate naturally in **radians**. One complete revolution equals $360^\\circ = 2\\pi\\,\\text{rad}$, so $1\\,\\text{rad} \\approx 57.3^\\circ$.\n\nIn impedance and power triangles, **Pythagoras’ theorem** ($c^2 = a^2 + b^2$) finds the hypotenuse (total impedance $Z$ or apparent power $S$), while **SOH–CAH–TOA** connects the real, reactive, and total sides through phase angle $\\phi$.',
        formulas: [
          {
            id: 'ch2-f-rad',
            name: 'Angle Conversion',
            latex: '\\theta_{\\text{rad}} = \\theta_{\\text{deg}} \\times \\frac{\\pi}{180}, \\quad \\theta_{\\text{deg}} = \\theta_{\\text{rad}} \\times \\frac{180}{\\pi}',
            unit: 'rad / °',
          },
          {
            id: 'ch2-f-trig',
            name: 'Pythagoras & Tangent',
            latex: 'c = \\sqrt{a^2 + b^2}, \\quad \\phi = \\tan^{-1}\\!\\left(\\frac{\\text{opp}}{\\text{adj}}\\right)',
          },
        ],
        keyTakeaways: [
          'Always verify whether your calculator is in `DEG` or `RAD` mode before evaluating $\\sin(\\omega t)$.',
          'For a 3–4–5 right triangle, $\\tan\\theta = 4/3 \\implies \\theta \\approx 53.13^\\circ$.',
        ],
      },
      {
        id: 'ch2-s2',
        title: '2.2 Logarithms & Exponentials',
        body:
          'A **logarithm** is simply the inverse of an exponent: $\\log_a(N) = x \\iff a^x = N$. Electrical engineers rely on two bases:\n- **Common logarithms ($\\log_{10}$)** power the **decibel (dB)** scale for amplifier gain and filter roll-off.\n- **Natural logarithms ($\\ln = \\log_e$, where $e \\approx 2.71828$)** invert the exponential function $e^{-t/\\tau}$ appearing in capacitor charging, inductor decay, and diode Shockley equations.',
        formulas: [
          {
            id: 'ch2-f-log',
            name: 'Laws of Logarithms',
            latex: '\\log(AB) = \\log A + \\log B, \\quad \\log\\!\\left(\\frac{A}{B}\\right) = \\log A - \\log B, \\quad \\log(A^n) = n\\log A',
          },
          {
            id: 'ch2-f-ln',
            name: 'Solving Exponential Decay for Time',
            latex: 'y = A e^{-t/\\tau} \\implies t = -\\tau \\ln\\!\\left(\\frac{y}{A}\\right) = \\tau \\ln\\!\\left(\\frac{A}{y}\\right)',
          },
        ],
        keyTakeaways: [
          'A power ratio of $10$ is $+10\\,\\text{dB}$; a voltage ratio of $10$ is $+20\\,\\text{dB}$.',
          'At $t = \\tau$, $e^{-1} \\approx 0.3679$, so a charging capacitor reaches $1 - 0.3679 = 63.2\\%$.',
        ],
        presetId: 'rc_charging',
      },
      {
        id: 'ch2-s3',
        title: '2.3 Straight-Line Graphs, Gradients & Intercepts',
        body:
          'Plotting experimental $V$–$I$ data on Cartesian axes reveals a component’s resistance directly from its slope. Any straight line obeys **$y = mx + c$**, where:\n- **$m$** is the **gradient** (rise over run between two points on the line), and\n- **$c$** is the **vertical intercept** (the value of $y$ when $x = 0$).\n\nFor a loaded battery following $V = E - rI$, plotting terminal voltage $V$ on the vertical axis against current $I$ on the horizontal axis gives a straight line with intercept $c = E$ (EMF) and negative slope $m = -r$ (internal resistance).',
        formulas: [
          {
            id: 'ch2-f-line',
            name: 'Gradient Between Two Points',
            latex: 'm = \\frac{y_2 - y_1}{x_2 - x_1}, \\qquad y = mx + c',
          },
        ],
        keyTakeaways: [
          'Rearrange non-standard equations into $y = mx + c$ before reading off $m$ and $c$.',
          'A positive slope rises left-to-right; a negative slope falls left-to-right.',
        ],
      },
      {
        id: 'ch2-s4',
        title: '2.4 Areas of Common Plane Shapes',
        body:
          'Conductor cross-sectional area determines resistance ($R = \\rho l/a$), and the mean value of a periodic waveform equals the **area under one cycle** divided by its base length. Keep the formulas for rectangles, triangles, parallelograms, trapezia, and circles at your fingertips.',
        formulas: [
          {
            id: 'ch2-f-areas',
            name: 'Common Areas',
            latex: 'A_{\\text{rect}} = lb, \\quad A_{\\text{tri}} = \\frac{1}{2}bh, \\quad A_{\\text{trap}} = \\frac{1}{2}(a+b)h, \\quad A_{\\text{circle}} = \\pi r^2 = \\frac{\\pi d^2}{4}',
            unit: 'm²',
          },
        ],
        keyTakeaways: [
          'Doubling a wire’s diameter **quadruples** its cross-sectional area ($A \\propto d^2$) and quarters its resistance.',
          'Convert mm to m before squaring: $1\\,\\text{mm}^2 = 10^{-6}\\,\\text{m}^2$.',
        ],
        callout: {
          kind: 'warning',
          title: 'Watch the diameter-vs-radius factor',
          content:
            'Using $d$ inside $\\pi r^2$ overestimates conductor area by a factor of $4$. Always divide diameter by 2 or use $\\frac{\\pi d^2}{4}$.',
        },
      },
    ],
    workedExamples: [
      {
        id: 'ch2-ex1',
        title: 'Solving an Exponential Charging Equation',
        problem:
          'A capacitor charges according to $v(t) = 10(1 - e^{-t/0.002})$. Calculate the time $t$ (in ms) when $v(t)$ reaches $8\\,\\text{V}$.',
        given: ['$V = 10\\,\\text{V}$', '$\\tau = 2\\,\\text{ms}$', '$v(t) = 8\\,\\text{V}$'],
        steps: [
          'Divide both sides by $10$: $0.8 = 1 - e^{-t/0.002}$.',
          'Rearrange: $e^{-t/0.002} = 0.2$.',
          'Take natural log of both sides: $-\\frac{t}{0.002} = \\ln(0.2) \\approx -1.6094$.',
          'Multiply by $-0.002$: $t = 0.002 \\times 1.6094 = 3.219\\,\\text{ms}$.',
        ],
        answer: '$t \\approx 3.22\\,\\text{ms}$',
      },
      {
        id: 'ch2-ex2',
        title: 'Finding Gradient & Intercept from Loaded Battery Data',
        problem:
          'A battery outputs $11.6\\,\\text{V}$ at $I = 2\\,\\text{A}$ and $10.8\\,\\text{V}$ at $I = 6\\,\\text{A}$. Find its internal resistance $r$ and open-circuit EMF $E$.',
        steps: [
          'Compute gradient: $m = \\frac{10.8 - 11.6}{6 - 2} = \\frac{-0.8}{4} = -0.2\\,\\Omega$.',
          'Since $V = -rI + E$, internal resistance $r = 0.2\\,\\Omega$.',
          'Substitute $(2, 11.6)$ into $V = E - rI$: $11.6 = E - 0.2(2) \\implies E = 12.0\\,\\text{V}$.',
        ],
        answer: '$r = 0.2\\,\\Omega,\\; E = 12.0\\,\\text{V}$',
      },
    ],
    flashcards: [
      {
        id: 'ch2-fc1',
        chapterNumber: 2,
        front: 'Convert $90^\\circ$ and $60^\\circ$ into exact radians.',
        back: '$90^\\circ = \\frac{\\pi}{2}\\,\\text{rad}$, $60^\\circ = \\frac{\\pi}{3}\\,\\text{rad}$.',
        category: 'formula',
      },
      {
        id: 'ch2-fc2',
        chapterNumber: 2,
        front: 'What is $\\sin^2\\theta + \\cos^2\\theta$?',
        back: 'Always equal to $1$ for any angle $\\theta$.',
        category: 'law',
      },
      {
        id: 'ch2-fc3',
        chapterNumber: 2,
        front: 'Evaluate $\\log_{10}(1000)$ and $\\ln(e^3)$.',
        back: '$\\log_{10}(1000) = 3$ and $\\ln(e^3) = 3$.',
        category: 'formula',
      },
      {
        id: 'ch2-fc4',
        chapterNumber: 2,
        front: 'In $y = 4 - 2x$, what are the gradient $m$ and y-intercept $c$?',
        back: '$m = -2$ and $c = 4$.',
        category: 'definition',
      },
      {
        id: 'ch2-fc5',
        chapterNumber: 2,
        front: 'What is the cross-sectional area of a circular wire of diameter $2\\,\\text{mm}$ in $\\text{mm}^2$?',
        back: '$A = \\frac{\\pi (2)^2}{4} = \\pi \\approx 3.142\\,\\text{mm}^2$.',
        category: 'formula',
      },
      {
        id: 'ch2-fc6',
        chapterNumber: 2,
        front: 'What is the approximate value of $1\\,\\text{radian}$ in degrees?',
        back: '$\\frac{180^\\circ}{\\pi} \\approx 57.3^\\circ$.',
        category: 'definition',
      },
    ],
    quiz: [
      {
        id: 'ch2-q1',
        chapterNumber: 2,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'Convert $120^\\circ$ to radians (give your answer as a decimal).',
        correctValue: 2.094,
        tolerancePercent: 1.5,
        unit: 'rad',
        hint: 'Multiply by π / 180.',
        explanation: '$120 \\times \\frac{\\pi}{180} = \\frac{2\\pi}{3} \\approx 2.094\\,\\text{rad}$.',
      },
      {
        id: 'ch2-q2',
        chapterNumber: 2,
        type: 'numeric',
        difficulty: 'easy',
        prompt: 'A right-angled impedance triangle has base $R = 30\\,\\Omega$ and height $X_L = 40\\,\\Omega$. Find the total impedance $Z$.',
        correctValue: 50,
        tolerancePercent: 1,
        unit: 'Ω',
        explanation: '$Z = \\sqrt{30^2 + 40^2} = \\sqrt{2500} = 50\\,\\Omega$.',
      },
      {
        id: 'ch2-q3',
        chapterNumber: 2,
        type: 'mcq',
        difficulty: 'medium',
        prompt: 'Which logarithm expression equals $\\ln(x^3 / y)$?',
        options: [
          '$3\\ln x - \\ln y$',
          '$\\frac{3\\ln x}{\\ln y}$',
          '$\\ln(3x) - \\ln y$',
          '$3(\\ln x - \\ln y)$',
        ],
        correctIndex: 0,
        explanation: 'By the quotient and power rules: $\\ln(x^3/y) = \\ln(x^3) - \\ln y = 3\\ln x - \\ln y$.',
      },
      {
        id: 'ch2-q4',
        chapterNumber: 2,
        type: 'numeric',
        difficulty: 'medium',
        prompt: 'Compute the area of a trapezium with parallel sides $4\\,\\text{m}$ and $8\\,\\text{m}$ separated by height $3\\,\\text{m}$.',
        correctValue: 18,
        tolerancePercent: 1,
        unit: 'm²',
        explanation: '$A = \\frac{1}{2}(4 + 8)(3) = 6 \\times 3 = 18\\,\\text{m}^2$.',
      },
      {
        id: 'ch2-q5',
        chapterNumber: 2,
        type: 'circuit',
        difficulty: 'medium',
        prompt:
          'In the RC charging circuit ($v(t) = V(1 - e^{-t/\\tau})$ with $\\tau = 1\\,\\text{ms}$), raise the step supply **V1** from $3.3\\,\\text{V}$ to **$8\\,\\text{V}$** so that after $1\\,\\text{ms}$ ($t = \\tau$) the capacitor reaches $\\approx 5.06\\,\\text{V}$ ($63.2\\%$ of $8\\,\\text{V}$).',
        presetId: 'rc_charging',
        starterCircuit: (() => {
          const doc = getPresetCircuit('rc_charging');
          const v1 = doc.components.find((c) => c.label === 'V1');
          if (v1) v1.params.voltage = 3.3;
          return doc;
        })(),
        hint: 'Set V1 = 8 V. At t = 1τ, v(C1) = 8 × 0.632 = 5.06 V (and climbs toward 8 V).',
        goals: [
          {
            id: 'ch2-g1',
            description: 'Capacitor C1 is present in the circuit',
            kind: 'component_present',
            componentLabel: 'C1',
          },
          {
            id: 'ch2-g2',
            description: 'Voltage on C1 reaches 4.8–8.2 V',
            kind: 'component_voltage',
            componentLabel: 'C1',
            min: 4.8,
            max: 8.2,
            unit: 'V',
          },
        ],
        explanation:
          'With $V_1 = 8\\,\\text{V}$, $v_C(1\\tau) = 8(1 - e^{-1}) \\approx 5.06\\,\\text{V}$ and asymptotically settles at $8.0\\,\\text{V}$.',
      },
    ],
  },
];

// Rational trigonometry: quadrance and spread instead of distance and angle.
//
// Formulas follow Wildberger, Divine Proportions (WildbergerDivineProportions.pdf):
//   Q(P1,P2) = (x2-x1)^2 + (y2-y1)^2
//   s(l1,l2) = (x1*y2 - x2*y1)^2 / ((x1^2+y1^2)(x2^2+y2^2))
//   spread law:   s1/Q1 = s2/Q2 = s3/Q3 = A/(4 Q1 Q2 Q3)
//   cross law:    (Q1+Q2-Q3)^2 = 4 Q1 Q2 (1-s3)
//   quadrea:      A = (Q1+Q2+Q3)^2 - 2(Q1^2+Q2^2+Q3^2) = 4 Q1 Q2 s3
//
// Red/blue/green computations mirror pwa-geolocation/orientation.js:
//   blue  (Euclidean).    spreadBlue  = 1 - y^2/(x^2+y^2)
//   red   (Minkowski).    Qred = x^2-y^2, spreadRed = 1 + y^2/Qred
//   green (multiplicative, reference NE=(1,1)):
//                        spreadGreen = 1 - (y-x)^2/(4xy)

export function quadrance(p1, p2) {
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  return dx * dx + dy * dy;
}

export function distance(p1, p2) {
  return Math.sqrt(quadrance(p1, p2));
}

export function spread(v1, v2) {
  const q1 = v1.x * v1.x + v1.y * v1.y;
  const q2 = v2.x * v2.x + v2.y * v2.y;
  if (q1 === 0 || q2 === 0) throw new Error("A null vector has no spread");
  const cross = v1.x * v2.y - v2.x * v1.y;
  return cross * cross / (q1 * q2);
}

// Spread is sin^2(theta); angles may be degrees, radians or gradians.
export function spreadFromAngle(angle, mode = "deg") {
  const radians = mode === "rad" ? angle
    : mode === "grad" ? angle * Math.PI / 200
      : angle * Math.PI / 180;
  const sine = Math.sin(radians);
  return sine * sine;
}

export function angleFromSpread(spreadValue, mode = "deg") {
  if (spreadValue < 0 || spreadValue > 1) throw new Error("Spread must be between 0 and 1");
  const radians = Math.asin(Math.sqrt(spreadValue));
  return mode === "rad" ? radians
    : mode === "grad" ? radians * 200 / Math.PI
      : radians * 180 / Math.PI;
}

// Red/blue/green quadrances and spreads for a direction vector (x, y).
export function coloredSpreads(x, y) {
  const qx = x * x;
  const qy = y * y;
  const q = qx + qy;
  if (q === 0) {
    return {
      qx, qy, q, blue: null, redQ: -0, red: "N/A (null line)",
      greenQ: 0, greenDenominator: 0, green: "N/A (null line)",
    };
  }
  const blue = 1 - qy / q;
  // Red quadrance is x^2 - y^2; the red spread against the x-axis is 1 + Qy/Qred.
  const redQ = qx - qy;
  const red = redQ === 0 ? "N/A (null line)" : 1 + qy / redQ;
  // Green quadrance of (x,y) is 2xy; the NE reference (1,1) has Qgreen = 2,
  // so their product is the 4xy denominator used by the green spread.
  const greenQ = 2 * x * y;
  const greenDenominator = greenQ * 2;
  const green = greenDenominator === 0 ? "N/A (null line)" : 1 - ((y - x) ** 2) / greenDenominator;
  return { qx, qy, q, blue, redQ, red, greenQ, greenDenominator, green };
}

export function quadrea(Q1, Q2, Q3) {
  return (Q1 + Q2 + Q3) ** 2 - 2 * (Q1 * Q1 + Q2 * Q2 + Q3 * Q3);
}

// Spreads of a triangle from its three quadrances, with law checks.
export function triangleFromQuadrances(Q1, Q2, Q3) {
  if (Q1 <= 0 || Q2 <= 0 || Q3 <= 0) throw new Error("Quadrances must be positive");
  const A = quadrea(Q1, Q2, Q3);
  if (A < 0) throw new Error("These quadrances cannot form a triangle");
  const s1 = A / (4 * Q2 * Q3);
  const s2 = A / (4 * Q1 * Q3);
  const s3 = A / (4 * Q1 * Q2);
  const cross1 = (Q2 + Q3 - Q1) ** 2;
  const cross2 = (Q1 + Q3 - Q2) ** 2;
  const cross3 = (Q1 + Q2 - Q3) ** 2;
  return {
    A, s1, s2, s3,
    spreadRatio: [s1 / Q1, s2 / Q2, s3 / Q3],
    crossResiduals: [cross1 - 4 * Q2 * Q3 * (1 - s1),
      cross2 - 4 * Q1 * Q3 * (1 - s2),
      cross3 - 4 * Q1 * Q2 * (1 - s3)],
    tripleQuadResidual: (Q1 + Q2 + Q3) ** 2 - 2 * (Q1 * Q1 + Q2 * Q2 + Q3 * Q3) - A,
    rightAngles: [Math.abs(s1 - 1) < 1e-12, Math.abs(s2 - 1) < 1e-12, Math.abs(s3 - 1) < 1e-12],
  };
}

// Pythagoras for a right triangle: Q_hypotenuse = Q1 + Q2.
export function pythagoreanComplement(Q, hypotenuseQuadrance) {
  if (hypotenuseQuadrance < Q) throw new Error("Hypotenuse quadrance is too small");
  return hypotenuseQuadrance - Q;
}

// Right-triangle height from a horizontal baseline quadrance Q and the
// spread s between the baseline and the line of sight:
//   s = H^2 / (B^2 + H^2)  =>  Q_height = Q * s/(1-s)
export function heightQuadrance(baselineQuadrance, spreadValue) {
  if (!(spreadValue >= 0 && spreadValue < 1)) throw new Error("Spread must satisfy 0 <= s < 1");
  return baselineQuadrance * spreadValue / (1 - spreadValue);
}

export function heightFromBaseline(distanceToBase, spreadValue) {
  return Math.sqrt(heightQuadrance(distanceToBase * distanceToBase, spreadValue));
}

// Two-station mountain height: baseline d, elevation spreads sA and sB at
// the two endpoints (both measured against the baseline toward the summit).
export function heightFromTwoStations(d, sA, sB) {
  if (!(sA > 0 && sA < 1) || !(sB > 0 && sB < 1)) throw new Error("Spreads must satisfy 0 < s < 1");
  const ta = Math.sqrt(sA / (1 - sA));
  const tb = Math.sqrt(sB / (1 - sB));
  if (ta + tb === 0) throw new Error("Degenerate sight lines");
  return d * ta * tb / (ta + tb);
}

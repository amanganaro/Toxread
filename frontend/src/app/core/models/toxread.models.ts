export interface EndpointsResponse {
  endpoints: string[];
}

export interface RaRequest {
  smiles: string;
  endpoint: string;
  numSimilarMolecules: number;
}

export interface Molecule {
  cas: string;
  smiles: string;
  image: string;
  mw: number | null;
  logP: number | null;
  logPExperimental: boolean;
  color?: number[] | null;
}

export interface SimilarMolecule {
  molecule: Molecule;
  similarity: number;
  expValueFormatted: string;
}

export interface InterpolationPoint {
  name: string;
  x: number;
  y: number;
}

export interface Interpolation {
  axisXTitle: string;
  axisYTitle: string;
  targetLineX: number;
  targetLineY: number;
  points: InterpolationPoint[];
}

/** Rule shape codes sent by the backend (mirror of RaEndpoint.SHAPE_* constants). */
export const RuleShape = {
  Undefined: 0,
  TriangleUp: 1,
  TriangleDown: 2,
  Rectangle: 3,
} as const;

export const RULE_SHAPE_LABELS: Record<number, string> = {
  [RuleShape.Undefined]: 'Undefined',
  [RuleShape.TriangleUp]: 'Triangle up',
  [RuleShape.TriangleDown]: 'Triangle down',
  [RuleShape.Rectangle]: 'Rectangle',
};

export interface Rule {
  name: string;
  description: string;
  smarts: string;
  image: string;
  experimentalAccuracy: string;
  experimentalAccuracyBiocide: string;
  fisher: string;
  shape: number;
  sizeFactor: number;
  similarMolecules: SimilarMolecule[];
  interpolationDTO: Interpolation | null;
  color?: number[] | null;
}

/** Colour scale of the experimental values (sRGB components 0..1), with the label of each stop. */
export interface Gradient {
  minColor: number[];
  midColor: number[];
  maxColor: number[];
  minTitle: string;
  midTitle: string;
  maxTitle: string;
}

export interface RaResponse {
  endpoint: string;
  prediction: string;
  molecule: Molecule;
  similarMolecules: SimilarMolecule[];
  rules: Rule[];
  interpolation: Interpolation[];
  /** Null when the endpoint has no colour gradient. */
  gradient?: Gradient | null;
  /** Colour key for categorical endpoints (e.g. nP / P / vP); empty when the endpoint uses a gradient. */
  categories?: ColorCategory[];
}

export interface PdfRequest {
  endpoint: string;
  prediction: string;
  molecule: Molecule;
  similarMolecules: SimilarMolecule[];
  rules: Rule[];
}

export interface PdfResponse {
  data: string;
}

export interface ColorCategory {
  color: number[];
  label: string;
}

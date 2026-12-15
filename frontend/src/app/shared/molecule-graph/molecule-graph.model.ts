import type { ElementDefinition } from 'cytoscape';
import { Molecule, RaResponse, Rule, RuleShape, SimilarMolecule } from '../../core/models/toxread.models';

export type NodeKind = 'root' | 'molecule' | 'rule' | 'rule-molecule';

/** How a rule node is drawn (legacy RaChart: SHAPE_TRIANGLE_UP/DOWN -> triangles, otherwise a box). */
export type RuleNodeShape = 'triangle-up' | 'triangle-down' | 'rectangle';

export interface GraphNodeData {
  id: string;
  kind: NodeKind;
  label: string;
  image?: string;
  color?: string;
  similarity?: number;
  /** Rule nodes only: shape chosen by the endpoint (e.g. toxic alert -> triangle down). */
  ruleShape?: RuleNodeShape;
  /** Rule nodes only: size multiplier chosen by the endpoint (legacy getSizeFactorForRule). */
  sizeFactor?: number;
  details: Molecule | SimilarMolecule | Rule;
}

const toRuleNodeShape = (shape: number): RuleNodeShape => {
  switch (shape) {
    case RuleShape.TriangleUp:
      return 'triangle-up';
    case RuleShape.TriangleDown:
      return 'triangle-down';
    default:
      return 'rectangle';
  }
};

/** Converts sRGB components (0..1) to a CSS rgb() string. */
export const toCssColor =(c: number[] | null | undefined): string | undefined => {
  if (!c || c.length < 3) return undefined;
  const [r, g, b] = c.map((v) => Math.round(Math.min(1, Math.max(0, v)) * 255));
  return `rgb(${r}, ${g}, ${b})`;
};

const NODE_SIZE = 40; // molecule points (max size of a similarity-scaled node)
const RULE_SIZE = 120; // rule rectangles are wider than the points
const MIN_R1 = 140;
const RING_GAP = 150;
const MIN_RC = 110; // minimum distance of a rule's molecules from the rule node (clears the 100x45 rectangle)
const CLUSTER_STEP = Math.PI / 4; // preferred angle between molecules around a rule
const CLUSTER_MAX_ARC = 1.6 * Math.PI; // space (in grade) used around the rule, leaving the side facing the root free
const CLUSTER_GAP = 30; // extra space between neighbouring rule clusters

const toDataUri = (img: string | null | undefined) => (img ? `data:image/png;base64,${img}` : undefined);
const polar = (r: number, a: number) => ({ x: r * Math.cos(a), y: r * Math.sin(a) });
/** Minimum radius so that `n` nodes on a ring keep at least one node width of arc spacing. */
const radiusFor = (n: number, size = NODE_SIZE) => (n * size * 1.3) / (2 * Math.PI);

/**
 * Builds Cytoscape elements with preset positions:
 * root at the centre, similar molecules on an inner ring, rules on an outer ring,
 * and each rule's similar molecules arranged around that rule, on an arc opening away from the root.
 */
export function buildGraph(result: RaResponse): ElementDefinition[] {
  const els: ElementDefinition[] = [];
  const node = (data: GraphNodeData, pos: { x: number; y: number }) =>
    els.push({ group: 'nodes', data: { ...data }, position: pos });
  const edge = (source: string, target: string, weight?: number) =>
    els.push({ group: 'edges', data: { id: `${source}->${target}`, source, target, weight } });

  node(
    { id: 'root', kind: 'root', label: result.molecule.smiles || result.molecule.cas || 'Input', image: toDataUri(result.molecule.image), color: toCssColor(result.molecule.color), details: result.molecule },
    { x: 0, y: 0 },
  );

  const sims = result.similarMolecules ?? [];
  const rules = result.rules ?? [];

  // Inner ring: similar molecules.
  const r1 = Math.max(MIN_R1, radiusFor(sims.length));
  const stepIn = (2 * Math.PI) / Math.max(1, sims.length);
  sims.forEach((s, i) => {
    const id = `sm-${i}`;
    node(
      { id, kind: 'molecule', label: s.molecule.cas || s.molecule.smiles, image: toDataUri(s.molecule.image), color: toCssColor(s.molecule.color), similarity: s.similarity, details: s },
      polar(r1, -Math.PI / 2 + stepIn * (i + 0.5)),
    );
    edge('root', id, s.similarity);
  });

  // Each rule is the centre of its own cluster: its similar molecules sit on a small circle around it,
  // on an arc that opens away from the root (so they don't overlap the rule's edge from the centre).
  const clusters = rules.map((rule) => {
    const n = rule.similarMolecules?.length ?? 0;
    const arc = Math.min(CLUSTER_MAX_ARC, n * CLUSTER_STEP); // angular span actually used
    const rc = n === 0 ? 0 : Math.max(MIN_RC, (n * NODE_SIZE * 1.3) / arc);
    // Diameter of the cluster's footprint, used to give each rule enough room on its ring.
    const footprint = Math.max(RULE_SIZE, 2 * (rc + NODE_SIZE)) + CLUSTER_GAP;
    return { n, arc, rc, footprint };
  });
  const totalFootprint = clusters.reduce((a, c) => a + c.footprint, 0) || 1;
  const maxRc = Math.max(0, ...clusters.map((c) => c.rc));
  // The arc reaches back towards the root by at most rc·|cos(arc/2)|, so keep the rule ring far enough out.
  const inwardReach = maxRc * Math.max(0, -Math.cos(CLUSTER_MAX_ARC / 2));
  const r2 = Math.max(r1 + RING_GAP + inwardReach, totalFootprint / (2 * Math.PI));

  let start = -Math.PI / 2;
  rules.forEach((rule, i) => {
    const { n, arc, rc, footprint } = clusters[i];
    const wedge = (2 * Math.PI * footprint) / totalFootprint;
    const angle = start + wedge / 2; // direction from root to this rule (= outward direction of its cluster)
    const center = polar(r2, angle);
    const id = `rule-${i}`;
    node(
      {
        id,
        kind: 'rule',
        label: rule.name,
        image: toDataUri(rule.image),
        color: toCssColor(rule.color),
        ruleShape: toRuleNodeShape(rule.shape),
        sizeFactor: rule.sizeFactor,
        details: rule,
      },
      center,
    );
    edge('root', id);

    (rule.similarMolecules ?? []).forEach((s, j) => {
      const cid = `${id}-sm-${j}`;
      const offset = polar(rc, angle + arc * ((j + 0.5) / n - 0.5));
      node(
        { id: cid, kind: 'rule-molecule', label: s.molecule.cas || s.molecule.smiles, image: toDataUri(s.molecule.image), color: toCssColor(s.molecule.color), similarity: s.similarity, details: s },
        { x: center.x + offset.x, y: center.y + offset.y },
      );
      edge(id, cid, s.similarity);
    });
    start += wedge;
  });

  return els;
}

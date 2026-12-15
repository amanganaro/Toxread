import {Component, ElementRef, OnDestroy, computed, effect, input, signal, viewChild, inject} from '@angular/core';
import { DecimalPipe } from '@angular/common';
import cytoscape from 'cytoscape';
import { Molecule, RULE_SHAPE_LABELS, RaResponse, Rule, SimilarMolecule } from '../../core/models/toxread.models';
import { MoleculeImage } from '../molecule-image/molecule-image';
import { GraphNodeData, buildGraph, toCssColor } from './molecule-graph.model';
import {MatDialog} from "@angular/material/dialog";
import {ChartNodeDialog} from "../../features/prediction/chart-node-dialog/chart-node-dialog";
import {Overlay} from "@angular/cdk/overlay";

const NODE_MAX_SIZE = 40;
const SIM_MIN_SIZE = 3; // px at similarity 0
const SIM_MAX_SIZE = NODE_MAX_SIZE; // px at similarity 1 (keep in sync with NODE_SIZE in molecule-graph.model.ts)
const SIM_GROWTH = 3; // steepness of the exponential curve: higher = more contrast between high similarities

const similaritySize = (similarity: number): number => {
  const s = Math.min(1, Math.max(0, Number(similarity) || 0));
  const t = Math.expm1(SIM_GROWTH * s) / Math.expm1(SIM_GROWTH);
  return SIM_MIN_SIZE + (SIM_MAX_SIZE - SIM_MIN_SIZE) * t;
};

const RULE_TRIANGLE_SIZE = 60; // px side of a triangle rule at size factor 1
const EQUILATERAL_HEIGHT = Math.sqrt(3) / 2;
/** Legacy size factors are in [0.5, 1]; 0 means "not available", so it falls back to the minimum. */
const triangleSide = (sizeFactor: number): number => {
  const f = Number(sizeFactor) || 0;
  return RULE_TRIANGLE_SIZE * Math.min(1, Math.max(0.5, f));
};

interface Hovered {
  data: GraphNodeData;
  x: number;
  y: number;
}

/** Radial graph: input molecule at the centre, similar molecules (inner ring), rules (outer ring) and rule neighbours. */
@Component({
  selector: 'app-molecule-graph',
  imports: [DecimalPipe, MoleculeImage],
  templateUrl: './molecule-graph.html',
  styleUrl: './molecule-graph.scss',
})
export class MoleculeGraph implements OnDestroy {
  readonly result = input.required<RaResponse>();
  private readonly host = viewChild.required<ElementRef<HTMLElement>>('host');
  private readonly container = viewChild.required<ElementRef<HTMLElement>>('container');
  private cy?: cytoscape.Core;

  /** Colour of the root molecule, used by the legend (falls back to the default root red). */
  protected readonly rootColor = computed(() => toCssColor(this.result().molecule.color) ?? '#d32f2f');

  /** Legend bar for the experimental-value gradient: max at the top, min at the bottom (as in the legacy UI). */
  protected readonly gradientBar = computed(() => {
    const g = this.result().gradient;
    if (!g) return null;
    const [max, mid, min] = [g.maxColor, g.midColor, g.minColor].map((c) => toCssColor(c) ?? '#999');
    return {
      background: `linear-gradient(to bottom, ${max}, ${mid}, ${min})`,
      maxTitle: g.maxTitle,
      midTitle: g.midTitle,
      minTitle: g.minTitle,
    };
  });

  /** Colour key for categorical endpoints (shown instead of the gradient bar). */
  protected readonly categories = computed(() =>
    (this.result().categories ?? []).map((c) => ({ color: toCssColor(c.color) ?? '#999', label: c.label })),
  );

  protected readonly hovered = signal<Hovered | null>(null);
  protected readonly tooltipPos = signal({ left: 0, top: 0, ready: false });

  readonly dialog = inject(MatDialog);
  private overlay = inject(Overlay);


  constructor() {
    effect(() => {
      const result = this.result();
      const el = this.container().nativeElement;
      this.cy?.destroy();
      this.hovered.set(null);

      const cy = cytoscape({
        container: el,
        elements: buildGraph(result),
        // fit: false, otherwise the preset layout fits the graph to the viewport and overrides `zoom` below.
        layout: { name: 'preset', fit: false },
        autoungrabify: true,
        zoom: 1,
        minZoom: 0.2,
        maxZoom: 3,
        motionBlur: true,
        style: [
          {
            selector: 'node',
            style: {
              width: NODE_MAX_SIZE,
              height: NODE_MAX_SIZE,
              shape: 'ellipse',
              'background-color': '#1976d2',
              'border-width': 2,
              'border-color': 'transparent',
              label: 'data(label)',
              'font-size': 16,
              'text-valign': 'bottom',
              'text-margin-y': 4,
              'text-wrap': 'ellipsis',
              'text-max-width': '100px',
            },
          },
          {
            selector: 'node[kind = "root"]',
            style: {
              width: NODE_MAX_SIZE,
              height: NODE_MAX_SIZE,
              'background-color': '#d32f2f'
            }
          },
          {
            selector: 'node[color]',
            style: {
              'background-color': 'data(color)'
            }
          },
          {
            selector: 'node[kind = "rule"]',
            style: {
              shape: 'round-rectangle',
              width: 100,
              height: 45,
              'background-color': '#e8f5e9',
              'border-width': 2,
              'border-color': 'transparent',
              'text-valign': 'center',
              'text-margin-y': 0,
              'font-size': 16,
              'text-wrap': 'ellipsis',
              'text-max-width': '100px',
            },
          },
          { selector: 'node[kind = "rule"][color]', style: { 'background-color': 'data(color)' } },
          // Triangle rules (legacy RaChart/generalShape): equilateral, scaled by the endpoint's size factor.
          // The rule name doesn't fit inside a triangle, so it goes underneath.
          {
            selector: 'node[kind = "rule"][ruleShape = "triangle-up"], node[kind = "rule"][ruleShape = "triangle-down"]',
            style: {
              width: (ele: cytoscape.NodeSingular) => triangleSide(ele.data('sizeFactor')),
              height: (ele: cytoscape.NodeSingular) => triangleSide(ele.data('sizeFactor')) * EQUILATERAL_HEIGHT,
              'text-valign': 'bottom',
              'text-margin-y': 4,
            },
          },
          { selector: 'node[kind = "rule"][ruleShape = "triangle-up"]', style: { shape: 'triangle' } },
          {
            selector: 'node[kind = "rule"][ruleShape = "triangle-down"]',
            // Cytoscape has no downward triangle; polygon points are in [-1, 1] with y pointing down.
            style: { shape: 'polygon', 'shape-polygon-points': '-1 -1 1 -1 0 1' },
          },
          {
            selector: 'node[kind = "rule-molecule"]',
            style: {
              width: NODE_MAX_SIZE, height: NODE_MAX_SIZE
            } },
          {
            selector: 'node[similarity]',
            style: {
              width: (ele: cytoscape.NodeSingular) => similaritySize(ele.data('similarity')),
              height: (ele: cytoscape.NodeSingular) => similaritySize(ele.data('similarity')),
            },
          },
          { selector: 'node:active, node:selected',
            style: { 'overlay-opacity': 0 }
          },
          { selector: 'node:active',
            style: { 'border-width': 1, 'border-color': '#005570' }
          },
          { selector: 'edge',
            style: { width: 1.25, 'line-color': '#005570', 'curve-style': 'unbundled-bezier' }
          },
        ],
      });
      // Without fit the pan stays at (0,0), which puts the root in the top-left corner.
      // center() with no argument centres the bounding box of the whole graph in the panel (zoom unchanged).
      cy.center();

      cy.on('mouseover', 'node', (evt) => {
        const pos = evt.renderedPosition;
        this.hovered.set({ data: evt.target.data() as GraphNodeData, x: pos.x, y: pos.y });
        this.placeTooltip(pos.x, pos.y);
      });
      cy.on('mouseout', 'node', () => this.hovered.set(null));
      cy.on('pan zoom', () => this.hovered.set(null));
      cy.on('tap', 'node', (evt) =>{
        this.openDialog(evt.target.data())
      });

      this.cy = cy;
    });
  }

  /**
   * Positions the tooltip next to the node once it has rendered (so its real size is known):
   * below/right by default, flipped above/left when there isn't enough room, then clamped.
   */
  private placeTooltip(x: number, y: number) {
    this.tooltipPos.set({ left: 0, top: 0, ready: false });
    requestAnimationFrame(() => {
      const host = this.host().nativeElement;
      const tip = host.querySelector<HTMLElement>('.tooltip');
      if (!tip) return;
      const gap = 16;
      const w = tip.offsetWidth;
      const h = tip.offsetHeight;
      const maxLeft = Math.max(4, host.clientWidth - w - 4);
      const maxTop = Math.max(4, host.clientHeight - h - 4);
      let left = x + gap;
      if (left > maxLeft) left = x - gap - w;
      let top = y + gap;
      if (top > maxTop) top = y - gap - h;
      this.tooltipPos.set({
        left: Math.min(Math.max(4, left), maxLeft),
        top: Math.min(Math.max(4, top), maxTop),
        ready: true,
      });
    });
  }

  protected asMolecule(d: GraphNodeData) { return d.details as Molecule; }
  protected asSimilar(d: GraphNodeData) { return d.details as SimilarMolecule; }
  protected asRule(d: GraphNodeData) { return d.details as Rule; }
  protected shapeLabel(shape: number) { return RULE_SHAPE_LABELS[shape] ?? String(shape); }

  ngOnDestroy(): void {
    this.cy?.destroy();
  }

  openDialog(node: GraphNodeData): void {
    const dialogRef = this.dialog.open(ChartNodeDialog, {
      id: node.id,
      data: node,
      hasBackdrop: false,
      ariaModal: false,
      disableClose: true,
      scrollStrategy: this.overlay.scrollStrategies.noop(),
      maxWidth: "50vw",
      panelClass: "node-dialog"
    });
  }
}

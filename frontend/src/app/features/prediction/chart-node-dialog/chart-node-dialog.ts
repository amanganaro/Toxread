import { Component, ElementRef, computed, inject, signal } from "@angular/core";
import { MAT_DIALOG_DATA, MatDialogContent, MatDialogRef } from "@angular/material/dialog";
import { DecimalPipe, NgTemplateOutlet } from "@angular/common";
import { Clipboard } from "@angular/cdk/clipboard";
import { CdkDrag, CdkDragHandle } from "@angular/cdk/drag-drop";
import { MatIconButton } from "@angular/material/button";
import { MatIcon } from "@angular/material/icon";
import { MoleculeImage } from "../../../shared/molecule-image/molecule-image";
import { GraphNodeData, NodeKind } from "../../../shared/molecule-graph/molecule-graph.model";
import { Molecule, RULE_SHAPE_LABELS, Rule, SimilarMolecule } from "../../../core/models/toxread.models";

const KIND_LABELS: Record<NodeKind, string> = {
  root: "Input molecule",
  molecule: "Similar molecule",
  rule: "Structural alert",
  "rule-molecule": "Rule neighbour",
};

@Component({
  imports: [
    MatDialogContent,
    DecimalPipe,
    NgTemplateOutlet,
    MoleculeImage,
    CdkDrag,
    CdkDragHandle,
    MatIconButton,
    MatIcon,
  ],
  selector: "app-chart-node-dialog",
  // Raise the dialog to the top of the stack as soon as it is pressed anywhere.
  host: { "(pointerdown)": "bringToFront()" },
  styleUrl: "./chart-node-dialog.scss",
  templateUrl: "./chart-node-dialog.html",
})
export class ChartNodeDialog {
  readonly h = inject<GraphNodeData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<ChartNodeDialog>);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /** Overlay wrapper currently on top of the node-dialog stack (the last one opened or raised). */
  private static topmost: HTMLElement | null = null;

  constructor() {
    // A newly opened dialog is shown last, so it starts on top.
    this.dialogRef.afterOpened().subscribe(() => {
      ChartNodeDialog.topmost = this.host.nativeElement.closest<HTMLElement>(".cdk-global-overlay-wrapper");
    });
  }
  private readonly clipboard = inject(Clipboard);

  protected readonly kindLabel = computed(() => KIND_LABELS[this.h.kind] ?? "Node");

  /** Main heading: rule name, or the molecule's CAS (falls back to SMILES). */
  protected readonly title = computed(() => {
    const d = this.h;
    if (d.kind === "rule") return (d.details as Rule).name;
    const m = d.kind === "root" ? (d.details as Molecule) : (d.details as SimilarMolecule).molecule;
    return m.cas || m.smiles || d.label;
  });

  /** Dot colour when the node has no data colour (matches the graph defaults). */
  protected readonly defaultColor = computed(() =>
    this.h.kind === "root" ? "#d32f2f" : this.h.kind === "rule" ? "#e8f5e9" : "#1976d2",
  );

  /** Label of the value just copied, to swap the icon to a check for a moment. */
  protected readonly copied = signal<string | null>(null);

  /**
   * Node dialogs have no backdrop, so several can be open at once; this raises the pressed one above the others.
   *
   * The CDK renders overlays as `popover="manual"` elements, which live in the browser top layer and stack by
   * the order they were shown (DOM order and z-index don't matter there). Hiding and re-showing the popover
   * moves it to the top of that stack. Without popover support the overlays stack in DOM order instead, so the
   * wrapper is moved to the end of the overlay container.
   */
  protected bringToFront(): void {
    const wrapper = this.host.nativeElement.closest<HTMLElement>(".cdk-global-overlay-wrapper");
    const container = wrapper?.parentElement;
    if (!wrapper || !container) return;

    if (wrapper.matches(":popover-open")) {
      if (ChartNodeDialog.topmost === wrapper) return;
      wrapper.hidePopover();
      wrapper.showPopover();
      ChartNodeDialog.topmost = wrapper;
      return;
    }

    if (container.lastElementChild === wrapper) return;
    const moveBefore = (container as HTMLElement & { moveBefore?: (node: Node, child: Node | null) => void }).moveBefore;
    if (moveBefore) {
      moveBefore.call(container, wrapper, null); // keeps scroll position and focus
    } else {
      const content = wrapper.querySelector<HTMLElement>(".mat-mdc-dialog-content");
      const scrollTop = content?.scrollTop ?? 0;
      container.appendChild(wrapper);
      if (content) content.scrollTop = scrollTop;
    }
  }

  close(): void {
    this.dialogRef.close();
  }

  protected copy(label: string, text: string): void {
    if (this.clipboard.copy(text)) {
      this.copied.set(label);
      setTimeout(() => this.copied.set(null), 1500);
    }
  }

  protected similarityPct(v: number): number {
    return Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 100);
  }

  protected asMolecule(d: GraphNodeData) { return d.details as Molecule; }
  protected asSimilar(d: GraphNodeData) { return d.details as SimilarMolecule; }
  protected asRule(d: GraphNodeData) { return d.details as Rule; }
  protected shapeLabel(shape: number) { return RULE_SHAPE_LABELS[shape] ?? String(shape); }
}

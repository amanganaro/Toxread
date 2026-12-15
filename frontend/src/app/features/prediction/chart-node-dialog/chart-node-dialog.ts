import {Component, inject} from "@angular/core";
import {MAT_DIALOG_DATA, MatDialogContent, MatDialogRef, MatDialogTitle} from "@angular/material/dialog";
import {DecimalPipe} from "@angular/common";
import {MoleculeImage} from "../../../shared/molecule-image/molecule-image";
import {GraphNodeData} from "../../../shared/molecule-graph/molecule-graph.model";
import {Molecule, Rule, SimilarMolecule} from "../../../core/models/toxread.models";
import {CdkDrag, CdkDragHandle} from "@angular/cdk/drag-drop";
import {MatIconButton} from "@angular/material/button";
import {MatIcon} from "@angular/material/icon";

@Component({
  imports: [
    MatDialogTitle,
    MatDialogContent,
    DecimalPipe,
    MoleculeImage,
    CdkDrag,
    CdkDragHandle,
    MatIconButton,
    MatIcon
  ],
  selector: "app-chart-node-dialog",
  styleUrl: "./chart-node-dialog.scss",
  templateUrl: "./chart-node-dialog.html",
})
export class ChartNodeDialog {

  readonly h = inject<GraphNodeData>(MAT_DIALOG_DATA);
  readonly dialogRef = inject(MatDialogRef<ChartNodeDialog>);

  constructor() {
  }

  close(): void {
    this.dialogRef.close();
  }

  protected asMolecule(d: GraphNodeData) { return d.details as Molecule; }
  protected asSimilar(d: GraphNodeData) { return d.details as SimilarMolecule; }
  protected asRule(d: GraphNodeData) { return d.details as Rule; }

}

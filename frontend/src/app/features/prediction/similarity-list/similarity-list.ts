import { Component, inject } from "@angular/core";
import { PredictionStore } from "../../../core/state/prediction.store";
import {DecimalPipe} from "@angular/common";
import {
    MatCell,
    MatCellDef,
    MatColumnDef,
    MatHeaderCell, MatHeaderCellDef,
    MatHeaderRow,
    MatHeaderRowDef, MatNoDataRow,
    MatRow, MatRowDef, MatTable
} from "@angular/material/table";
import {MoleculeImage} from "../../../shared/molecule-image/molecule-image";

@Component({
    imports: [
        DecimalPipe,
        MatCell,
        MatCellDef,
        MatColumnDef,
        MatHeaderCell,
        MatHeaderRow,
        MatHeaderRowDef,
        MatRow,
        MatRowDef,
        MatTable,
        MoleculeImage,
        MatHeaderCellDef,
        MatNoDataRow
    ],
  selector: "app-similarity-list",
  styleUrl: "./similarity-list.scss",
  templateUrl: "./similarity-list.html",
})
export class SimilarityList {
    protected readonly result = inject(PredictionStore).result;
    readonly similarityColumns = ["structure", "cas", "smiles", "similarity", "experimental_value"]

}

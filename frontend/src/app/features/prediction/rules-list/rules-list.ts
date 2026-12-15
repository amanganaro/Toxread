import { Component, inject } from "@angular/core";
import { PredictionStore } from "../../../core/state/prediction.store";
import {DecimalPipe} from "@angular/common";
import {InterpolationChart} from "../../../shared/interpolation-chart/interpolation-chart";
import {
    MatCell,
    MatCellDef,
    MatColumnDef,
    MatHeaderCell,
    MatHeaderRow,
    MatHeaderRowDef,
    MatRow, MatRowDef, MatTable, MatHeaderCellDef, MatNoDataRow
} from "@angular/material/table";
import {MoleculeImage} from "../../../shared/molecule-image/molecule-image";

@Component({
    imports: [
        DecimalPipe,
        InterpolationChart,
        MatCell,
        MatCellDef,
        MatColumnDef,
        MatHeaderCell,
        MatHeaderRow,
        MatHeaderRowDef,
        MatRow,
        MatRowDef,
        MatTable,
        MatHeaderCellDef,
        MatNoDataRow,
        MoleculeImage
    ],
  selector: "app-rules-list",
  styleUrl: "./rules-list.scss",
  templateUrl: "./rules-list.html",
})
export class RulesList {
    protected readonly result = inject(PredictionStore).result;

    readonly rulesColumns = ["structure", "cas", "similarity", "experimental_value"]

}

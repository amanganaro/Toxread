import { Component, input } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { RaResponse } from '../../../core/models/toxread.models';
import { InterpolationChart } from '../../../shared/interpolation-chart/interpolation-chart';
import { MoleculeGraph } from '../../../shared/molecule-graph/molecule-graph';
import { MoleculeImage } from '../../../shared/molecule-image/molecule-image';
import {MatExpansionPanel, MatExpansionPanelHeader, MatExpansionPanelTitle} from "@angular/material/expansion";
import {
  MatCell,
  MatCellDef,
  MatColumnDef,
  MatHeaderCell,
  MatHeaderCellDef, MatHeaderRow,
  MatHeaderRowDef, MatNoDataRow, MatRow, MatRowDef,
  MatTable
} from "@angular/material/table";

@Component({
  selector: 'app-results',
  imports: [DecimalPipe, MoleculeImage, InterpolationChart, MoleculeGraph, MatExpansionPanelTitle, MatExpansionPanelHeader, MatExpansionPanel, MatTable, MatColumnDef, MatHeaderCell, MatCell, MatHeaderCellDef, MatCellDef, MatHeaderRowDef, MatHeaderRow, MatRowDef, MatRow, MatNoDataRow],
  templateUrl: './results.html',
  styleUrl: './results.scss',
})
export class Results {

  readonly similarityColumns = ["structure", "cas", "smiles", "similarity", "experimental_value"]
  readonly rulesColumns = ["structure", "cas", "similarity", "experimental_value"]

  readonly result = input.required<RaResponse>();
}

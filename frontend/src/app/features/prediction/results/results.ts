import { Component, inject } from '@angular/core';
import { PredictionStore } from '../../../core/state/prediction.store';
import { InterpolationChart } from '../../../shared/interpolation-chart/interpolation-chart';
import {MatExpansionPanel, MatExpansionPanelHeader, MatExpansionPanelTitle} from "@angular/material/expansion";

@Component({
  selector: 'app-results',
  imports: [InterpolationChart],
  templateUrl: './results.html',
  styleUrl: './results.scss',
})
export class Results {
  protected readonly result = inject(PredictionStore).result;
}

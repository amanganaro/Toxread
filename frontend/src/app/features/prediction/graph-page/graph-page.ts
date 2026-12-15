import { Component, inject } from '@angular/core';
import { PredictionStore } from '../../../core/state/prediction.store';
import { MoleculeGraph } from '../../../shared/molecule-graph/molecule-graph';

/** Routed wrapper: feeds the shared prediction result into the (input-driven) graph component. */
@Component({
  selector: 'app-graph-page',
  imports: [MoleculeGraph],
  template: `
    <h2>Similarity & rules graph</h2>
    @if (result(); as r) {
      <app-molecule-graph [result]="r" />
    } @else {
      <p class="empty">No prediction yet. Compute a molecule first.</p>
    }
  `,
})
export class GraphPage {
  protected readonly result = inject(PredictionStore).result;
}

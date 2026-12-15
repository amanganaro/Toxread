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
  styles: `
    /* Fill the visible height of the content area (100vh minus its 50px top/bottom padding) without overflowing:
       the heading takes its natural height and the graph gets the rest. */
    :host { display: flex; flex-direction: column; height: calc(100vh - 100px); }
    h2 { flex: none; }
    app-molecule-graph { flex: 1; min-height: 0; }
  `,
})
export class GraphPage {
  protected readonly result = inject(PredictionStore).result;
}

import { Component, inject } from '@angular/core';
import { PredictionStore } from '../../../core/state/prediction.store';
import { RequestForm } from '../request-form/request-form';
import { Results } from '../results/results';

@Component({
  selector: 'app-prediction-page',
  imports: [RequestForm, Results],
  template: `
    <h1>ToxRead</h1>
    <app-request-form [redirectTo]="null" />

    @if (store.result()) {
      <app-results />
    }
  `,
  styles: `
    :host { display: grid; gap: 1.5rem; max-width: 1100px; margin: 0 auto; padding: 1.5rem; }
  `,
})
export class PredictionPage {
  protected readonly store = inject(PredictionStore);
}

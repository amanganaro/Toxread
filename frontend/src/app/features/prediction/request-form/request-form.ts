import { Component, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { PredictionStore } from '../../../core/state/prediction.store';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { catchError, map, of, startWith } from 'rxjs';
import { ToxreadApiService } from '../../../core/api/toxread-api.service';
import {MatError, MatFormField, MatInput, MatLabel} from "@angular/material/input";
import {MatOption, MatSelect} from "@angular/material/select";
import {MatButton} from "@angular/material/button";

type EndpointsState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; endpoints: string[] };

@Component({
  selector: 'app-request-form',
  imports: [ReactiveFormsModule, MatFormField, MatLabel, MatInput, MatSelect, MatError, MatButton, MatOption],
  templateUrl: './request-form.html',
  styleUrl: './request-form.scss',
})
export class RequestForm {
  private readonly api = inject(ToxreadApiService);
  private readonly fb = inject(FormBuilder);

  private readonly router = inject(Router);
  protected readonly store = inject(PredictionStore);

  /** Route opened once the prediction succeeds; null stays on the current page. */
  readonly redirectTo = input<string | null>('/endpoint-result');

  protected readonly form = this.fb.nonNullable.group({
    smiles: ['', [Validators.required, Validators.pattern(/^\S+$/)]],
    endpoint: ['', Validators.required],
    numSimilarMolecules: [3, [Validators.required, Validators.min(1), Validators.max(20)]],
  });

  /** Endpoint list from GET /endpoints, loaded once when the form is created. */
  protected readonly endpointsState = toSignal(
    this.api.getEndpoints().pipe(
      map((endpoints): EndpointsState => ({ status: 'ready', endpoints })),
      catchError((e: Error) => of<EndpointsState>({ status: 'error', message: e.message })),
      startWith<EndpointsState>({ status: 'loading' }),
    ),
    { requireSync: true },
  );

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.store.run(this.form.getRawValue()).subscribe({
      next: () => {
        const target = this.redirectTo();
        if (target) this.router.navigateByUrl(target);
      },
      error: () => {}, // the message is exposed by store.error()
    });
  }
}

import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, tap, throwError } from 'rxjs';
import { ToxreadApiService } from '../api/toxread-api.service';
import {
  Molecule,
  PdfRequest,
  PdfResponse,
  RaRequest,
  RaResponse,
  Rule,
  SimilarMolecule
} from '../models/toxread.models';

/**
 * Application-wide holder of the last prediction.
 * Being `providedIn: 'root'` there is one instance for the whole app, so every component that
 * injects it (request form, endpoint result, graph, similarity list, rules…) reads the same result,
 * and the result survives navigation between routes.
 */
@Injectable({ providedIn: 'root' })
export class PredictionStore {
  private readonly api = inject(ToxreadApiService);

  private readonly _loading = signal(false);
  private readonly _error = signal<string | null>(null);
  private readonly _result = signal<RaResponse | null>(null);

  readonly loading = this._loading.asReadonly();
  readonly error = this._error.asReadonly();
  readonly result = this._result.asReadonly();

  /** Calls the API and stores the response. Returns the request so callers can react (e.g. navigate) on success. */
  run(request: RaRequest): Observable<RaResponse> {
    this._loading.set(true);
    this._error.set(null);
    this._result.set(null);
    return this.api.compute(request).pipe(
        tap({
          next: (r) => this._result.set(r),
          error: (e: Error) => this._error.set(e.message),
        }),
        finalize(() => this._loading.set(false)),
    );
  }

  clear(): void {
    this._result.set(null);
    this._error.set(null);
  }

  getPdf(): Observable<PdfResponse> {
    const r = this._result();
    if (!r) {
      return throwError(() => new Error('No prediction available to export'));
    }

    const pdfRequest: PdfRequest = {
      endpoint: r.endpoint,
      prediction: r.prediction,
      molecule: r.molecule,
      similarMolecules: r.similarMolecules,
      rules: r.rules,
    };
    return this.api.downloadPdf(pdfRequest);
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { PredictionStore } from './core/state/prediction.store';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import {MatSidenav, MatSidenavContainer, MatSidenavContent} from "@angular/material/sidenav";
import {MatListItem, MatNavList} from "@angular/material/list";
import {MatMiniFabButton} from "@angular/material/button";
import {MatIcon} from "@angular/material/icon";

interface Link {
    text: string;
    href: string;
    icon: string;
    isActive: boolean;
    /** True for pages that show the prediction: disabled until a result is available. */
    requiresResult: boolean;
    /** Shown only when the current result contains interpolation data. */
    requiresInterpolation?: boolean;
}

@Component({
    imports: [RouterOutlet, RouterLink, RouterLinkActive, MatSidenavContainer, MatSidenav, MatSidenavContent, MatNavList, MatListItem, MatMiniFabButton, MatIcon],
  selector: 'app-root',
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class AppComponent {
  protected readonly title = signal('toxread-frontend');
  /** Side menu visibility, toggled by the floating button. Open at start. */
  protected readonly menuOpen = signal(true);

  private readonly store = inject(PredictionStore);
  /** Result pages are usable only once a prediction has completed successfully. */
  protected readonly resultReady = computed(() => !this.store.loading() && this.store.result() !== null);
  /** True when the completed result has at least one interpolation chart. */
  protected readonly hasInterpolation = computed(() => this.resultReady() && (this.store.result()?.interpolation?.length ?? 0) > 0);

  readonly list: Link[] = [
      {
          text: "Molecule insertion",
          href: "molecule-insertion",
          icon: "",
          isActive: true,
          requiresResult: false,
      },
      {
          text: "Endpoint result",
          href: "endpoint-result",
          icon: "",
          isActive: false,
          requiresResult: true,
      },
      {
          text: "Graph",
          href: "graph",
          icon: "",
          isActive: false,
          requiresResult: true,
      },
      {
          text: "Similarity list",
          href: "similarity-list",
          icon: "",
          isActive: false,
          requiresResult: true,
      },
      {
          text: "Rules",
          href: "rules",
          icon: "",
          isActive: false,
          requiresResult: true,
      },
      {
          text: "Interpolation",
          href: "interpolation",
          icon: "",
          isActive: false,
          requiresResult: true,
          requiresInterpolation: true,
      }
  ]
}

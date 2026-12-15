import { Routes } from '@angular/router';
import {RequestForm} from "./features/prediction/request-form/request-form";
import {EndpointMainResult} from "./features/prediction/endpoint-main-result/endpoint-main-result";
import {RulesList} from "./features/prediction/rules-list/rules-list";
import {SimilarityList} from "./features/prediction/similarity-list/similarity-list";
import {Results} from "./features/prediction/results/results";

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/prediction/prediction-page/prediction-page').then((m) => m.PredictionPage),
  },
  {path: 'molecule-insertion', component: RequestForm},
  {path: 'endpoint-result', component: EndpointMainResult},
  {path: 'graph', loadComponent: () => import('./features/prediction/graph-page/graph-page').then((m) => m.GraphPage)},
  {path: 'similarity-list', component: SimilarityList},
  {path: 'rules', component: RulesList},
  {path: 'interpolation', component: Results},
  { path: '**', redirectTo: '' },
];

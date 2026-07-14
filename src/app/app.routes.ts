import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () => import('./features/workspace/workspace.component').then(component => component.WorkspaceComponent),
    title: 'Smart Order Workspace | Sahm Food',
  },
  { path: '**', redirectTo: '' },
];

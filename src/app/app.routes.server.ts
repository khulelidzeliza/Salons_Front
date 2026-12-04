import { RenderMode, ServerRoute } from '@angular/ssr';

export const serverRoutes: ServerRoute[] = [
  // Routes with an id/token in the URL can't be prerendered at build time — render them on request
  { path: 'salons/:id', renderMode: RenderMode.Server },
  { path: 'auth/reset-password/:token', renderMode: RenderMode.Server },
  { path: 'masters/:id', renderMode: RenderMode.Server },
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];

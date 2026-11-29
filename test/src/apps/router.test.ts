import { describe, expect, it } from 'vitest';

import router from '@/apps/router';
import AppreciateView from '@/apps/appreciate/AppreciateView.vue';
import DebtonateView from '@/apps/debtonate/DebtonateView.vue';
import paths from '@/apps/shared/constants/routes';

describe('App Router', () => {
  it('registers Debtonate and Appreciate routes with their view components', () => {
    const routes = router.getRoutes();
    const debtonateRoute = routes.find((r) => r.path === paths.ROUTE_DEBTONATE);
    const appreciateRoute = routes.find((r) => r.path === paths.ROUTE_APPRECIATE);

    expect(debtonateRoute).toBeDefined();
    expect(debtonateRoute?.components?.default).toBe(DebtonateView);

    expect(appreciateRoute).toBeDefined();
    expect(appreciateRoute?.components?.default).toBe(AppreciateView);
  });
});

import { describe, expect, it } from 'vitest';
import router from '@/apps/router';
import constants from '@/apps/shared/constants/constants';
import routes from '@/apps/shared/constants/routes';

describe('App Router', () => {
  it('defines lazy-loaded routes for Debtonate and Appreciate with document titles', () => {
    const allRoutes = router.getRoutes();
    const debtonateRoute = allRoutes.find((r) => r.path === routes.ROUTE_DEBTONATE);
    const appreciateRoute = allRoutes.find((r) => r.path === routes.ROUTE_APPRECIATE);

    expect(debtonateRoute).toBeDefined();
    expect(appreciateRoute).toBeDefined();
    expect(typeof debtonateRoute?.components?.default).toBe('function');
    expect(typeof appreciateRoute?.components?.default).toBe('function');
    expect(debtonateRoute?.meta.title).toContain(constants.NAME_DEBTONATE);
    expect(appreciateRoute?.meta.title).toContain(constants.NAME_APPRECIATE);
  });

  it('updates document.title when navigating between routes', async () => {
    await router.push(routes.ROUTE_APPRECIATE);
    await router.isReady();
    expect(document.title).toContain(constants.NAME_APPRECIATE);

    await router.push(routes.ROUTE_DEBTONATE);
    expect(document.title).toContain(constants.NAME_DEBTONATE);
  });
});

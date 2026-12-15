import { createRouter, createWebHistory, type Router } from 'vue-router';

import constants from '@/apps/shared/constants/constants';
import paths from '@/apps/shared/constants/routes';

const routes = [
  {
    path: paths.ROUTE_APPRECIATE, // /appreciate
    component: () => import('@/apps/appreciate/AppreciateView.vue'),
    meta: { title: `${constants.NAME_APPRECIATE} | Retirement & Investment Calculator` },
  },
  {
    path: paths.ROUTE_DEBTONATE, // / (root)
    component: () => import('@/apps/debtonate/DebtonateView.vue'),
    meta: { title: `${constants.NAME_DEBTONATE} | Debt Payoff & Refinancing Calculator` },
  },
];

const router: Router = createRouter({
  history: createWebHistory(),
  routes,
});

router.afterEach((to) => {
  if (typeof document !== 'undefined' && typeof to.meta?.title === 'string') {
    document.title = to.meta.title;
  }
});

export default router;

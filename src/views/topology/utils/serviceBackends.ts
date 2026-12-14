import type { IoK8sApiNetworkingV1Ingress } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';
import type { RouteKind } from '@utils/types';

export const extractIngressBackends = (ingress: IoK8sApiNetworkingV1Ingress): string[] => {
  const backends: string[] = [];
  const defaultService = ingress.spec?.defaultBackend?.service?.name;
  if (defaultService) {
    backends.push(defaultService);
  }
  ingress.spec?.rules?.forEach((rule) => {
    rule.http?.paths?.forEach((path) => {
      const serviceName = path.backend?.service?.name;
      if (serviceName) {
        backends.push(serviceName);
      }
    });
  });
  return [...new Set(backends)];
};

export const extractRouteBackends = (route: RouteKind): string[] => {
  const backends: string[] = [];
  if (route.spec?.to?.name) {
    backends.push(route.spec.to.name);
  }
  route.spec?.alternateBackends?.forEach((backend) => {
    if (backend.name) {
      backends.push(backend.name);
    }
  });
  return [...new Set(backends)];
};

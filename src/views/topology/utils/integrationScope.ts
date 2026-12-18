export type ResourceIdentity = {
  kind: string;
  name: string;
  namespace?: string;
};

export type NetworkingScope = {
  agentIPs?: string[];
  backendServices?: string[];
  namespace?: string;
  networkNames?: string[];
  resource?: ResourceIdentity;
};

export const getScopeNamespace = ({ namespace, resource }: NetworkingScope) =>
  resource?.kind === 'Namespace' ? resource.name : (resource?.namespace ?? namespace);

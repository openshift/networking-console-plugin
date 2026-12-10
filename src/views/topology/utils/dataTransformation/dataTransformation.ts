import { ComponentType } from 'react';

import { IoK8sApiCoreV1Pod } from '@kubevirt-ui-ext/kubevirt-api/kubernetes';
import { V1VirtualMachine } from '@kubevirt-ui-ext/kubevirt-api/kubevirt';
import { K8sModel, K8sResourceCommon } from '@openshift-console/dynamic-plugin-sdk';
import { NetworkIcon, ServerIcon } from '@patternfly/react-icons';
import {
  EdgeModel,
  EdgeStyle,
  EdgeTerminalType,
  Model,
  ModelKind,
  NodeModel,
  NodeShape,
  NodeStatus,
} from '@patternfly/react-topology';
import { getName, getNamespace } from '@utils/resources/shared';
import { udnIsReady } from '@utils/resources/udns/helper';
import { PrintableVMErrorStatus, PrintableVMStatus } from '@utils/resources/vm/constants';
import { getVMStatus } from '@utils/resources/vm/selectors';
import { isEmpty } from '@utils/utils';
import { PodPhase } from '@views/services/details/tabs/pods/constants';
import { getPodPhase } from '@views/services/details/tabs/pods/utils';
import { createScopeIcon, TopologyPodIcon } from '@views/topology/components/TopologyIcons';
import { NetworkTopologyResources } from '@views/topology/hooks/useNetworkTopologyResources';
import { TopologyGroupType } from '@views/topology/types';
import {
  addClusterUserDefinedNetworkNodesAndEdges,
  addNetworkAttachmentDefinitionNodes,
  addNodeGroupsAndEdges,
  addPodNodesAndEdges,
  addUserDefinedNetworkNodesAndEdges,
  addVirtualMachineNodesAndEdges,
  getResourceID,
} from '@views/topology/utils/dataTransformation/resourceUtils';

import { NODE_DIAMETER, RelationshipType, ResourceType, TopologyViewTypes } from '../constants';

const getIconForResourceType = (resourceType: ResourceType): ComponentType => {
  switch (resourceType) {
    case ResourceType.NetworkAttachmentDefinition:
    case ResourceType.UserDefinedNetwork:
    case ResourceType.ClusterUserDefinedNetwork:
      return NetworkIcon;
    case ResourceType.Pod:
      return TopologyPodIcon;
    case ResourceType.VirtualMachine:
      return ServerIcon;
    case ResourceType.NodeInterface:
      // Icon will be set per-node in data.icon based on interface type
      // This is just a fallback
      return NetworkIcon;
    default:
      return NetworkIcon;
  }
};

const getShapeForResourceType = (resourceType: ResourceType): NodeShape => {
  switch (resourceType) {
    case ResourceType.NetworkAttachmentDefinition:
      return NodeShape.octagon;
    case ResourceType.UserDefinedNetwork:
    case ResourceType.ClusterUserDefinedNetwork:
      return NodeShape.hexagon;
    case ResourceType.Pod:
    case ResourceType.VirtualMachine:
      return NodeShape.ellipse;
    case ResourceType.NodeInterface:
      // Shape determined per-node: circle for policy-derived, rectangle for standard
      return NodeShape.rect; // default fallback
    default:
      return NodeShape.ellipse;
  }
};

const getResourceStatus = (resource: K8sResourceCommon, resourceType: ResourceType): NodeStatus => {
  switch (resourceType) {
    case ResourceType.Pod: {
      const podPhase = getPodPhase(resource as IoK8sApiCoreV1Pod);
      if (podPhase === PodPhase.Succeeded || podPhase === PodPhase.Running)
        return NodeStatus.success;
      if (podPhase === PodPhase.Failed) return NodeStatus.danger;
      return NodeStatus.default;
    }
    case ResourceType.VirtualMachine: {
      const vmStatus = getVMStatus(resource as V1VirtualMachine) as
        PrintableVMErrorStatus | PrintableVMStatus;

      if (Object.keys(PrintableVMErrorStatus).includes(vmStatus)) return NodeStatus.danger;
      if (vmStatus === PrintableVMStatus.Unknown) return NodeStatus.warning;
      if (Object.keys(PrintableVMStatus).includes(vmStatus)) return NodeStatus.success;
      return NodeStatus.default;
    }
    case ResourceType.UserDefinedNetwork:
    case ResourceType.ClusterUserDefinedNetwork:
      return udnIsReady(resource) ? NodeStatus.success : NodeStatus.danger;
    case ResourceType.NetworkAttachmentDefinition:
    default:
      return NodeStatus.default;
  }
};

export const createNode = (
  resource: K8sResourceCommon,
  resourceType: ResourceType,
  level: number,
  options?: {
    badge?: string;
    badgeBorderColor?: string;
    badgeColor?: string;
    badgeTextColor?: string;
    isDerivedFromPolicy?: boolean;
  },
): NodeModel => {
  const id = getResourceID(resource);
  const status = getResourceStatus(resource, resourceType);

  return {
    data: {
      badge: options?.badge,
      badgeBorderColor: options?.badgeBorderColor,
      badgeColor: options?.badgeColor,
      badgeTextColor: options?.badgeTextColor,
      icon: getIconForResourceType(resourceType),
      isDerivedFromPolicy: options?.isDerivedFromPolicy,
      level,
      namespace: getNamespace(resource),
      resource,
      resourceType,
      status,
    },
    height: NODE_DIAMETER,
    id,
    label: getName(resource) || 'Unknown',
    shape: getShapeForResourceType(resourceType),
    status,
    type: 'node',
    width: NODE_DIAMETER,
  };
};

const getNodeKind = (node: NodeModel): string | undefined => {
  if (node.data?.scope === TopologyViewTypes.namespace) return 'Namespace';
  if (node.data?.scope === TopologyViewTypes.owner && !isUDNManagedNADOwnerNode(node)) {
    return node.data.scopeKey?.split('/')[0];
  }

  const resource = node.data?.resource as K8sResourceCommon | undefined;
  return resource?.kind ?? node.data?.resourceType;
};

const applyK8sModelBadges = (
  nodes: NodeModel[],
  k8sModels: Record<string, K8sModel>,
): NodeModel[] => {
  const modelsByKind = new Map(Object.values(k8sModels).map((model) => [model.kind, model]));

  return nodes.map((node) => {
    const model = modelsByKind.get(getNodeKind(node));
    if (!model) return node;

    return {
      ...node,
      data: {
        ...node.data,
        badge: model.abbr,
        badgeClassName: 'topology-icon',
        badgeColor: model.color ?? '#2B9AF3',
        badgeKind: model.kind,
      },
    };
  });
};

export const createEdge = (
  sourceId: string,
  targetId: string,
  relationshipType: RelationshipType,
): EdgeModel => {
  return {
    data: {
      endTerminalType: EdgeTerminalType.directional,
      relationshipType,
      sourceId,
      targetId,
    },
    edgeStyle: EdgeStyle.solid,
    id: `${sourceId}-to-${targetId}`,
    source: sourceId,
    target: targetId,
    type: 'edge',
  };
};

export const findExistingEdge = (
  edges: EdgeModel[],
  sourceId: string,
  targetId: string,
): EdgeModel | undefined =>
  edges?.find(
    (e) =>
      (e.data.sourceId === sourceId && e.data.targetId === targetId) ||
      (e.data.sourceId === targetId && e.data.targetId === sourceId),
  );

const isNetworkNode = (node: NodeModel): boolean =>
  [
    ResourceType.ClusterUserDefinedNetwork,
    ResourceType.NetworkAttachmentDefinition,
    ResourceType.UserDefinedNetwork,
  ].includes(node.data?.resourceType);

const getNetworkGroup = (node: NodeModel): string => {
  if (node.data?.scope === TopologyViewTypes.network && node.data?.scopeKey) {
    return node.data.scopeKey;
  }
  const resource = node.data?.resource as K8sResourceCommon | undefined;
  const annotations = resource?.metadata?.annotations as Record<string, string> | undefined;
  const networks = annotations?.['k8s.v1.cni.cncf.io/networks'];
  if (networks) {
    let firstNetwork: string | undefined;
    try {
      const parsed = JSON.parse(networks) as unknown;
      if (typeof parsed === 'string') {
        firstNetwork = parsed;
      } else if (Array.isArray(parsed)) {
        const first = parsed[0];
        firstNetwork = typeof first === 'string' ? first : (first as { name?: string })?.name;
      } else if (typeof parsed === 'object' && parsed !== null) {
        firstNetwork = (parsed as { name?: string }).name;
      }
    } catch {
      firstNetwork = networks.split(',')[0]?.trim();
    }
    if (firstNetwork) {
      const parts = firstNetwork.split('/').filter(Boolean);
      if (parts.length > 1) return parts.join('/');
      return node.data?.namespace ? `${node.data.namespace}/${parts[0]}` : parts[0];
    }
  }
  if (
    node.data?.resourceType === ResourceType.NetworkAttachmentDefinition ||
    node.data?.resourceType === ResourceType.UserDefinedNetwork ||
    node.data?.resourceType === ResourceType.ClusterUserDefinedNetwork
  ) {
    const networkName = node.label ?? 'Default network';
    return node.data?.namespace ? `${node.data.namespace}/${networkName}` : networkName;
  }
  return 'Default network';
};

const getScopeKey = (node: NodeModel, scope: TopologyViewTypes): string | undefined => {
  switch (scope) {
    case TopologyViewTypes.owner:
      return getOwnerGroup(node);
    case TopologyViewTypes.namespace:
      return node.data?.namespace || 'Cluster-scoped';
    case TopologyViewTypes.network:
      return getNetworkGroup(node);
    case TopologyViewTypes.node:
      // For interface nodes, data.parent is the parent node name
      if (node.data?.parent) return node.data.parent;
      // For group nodes representing nodes, use the id
      if (node.group) return node.id;
      return undefined;
    default:
      return node.id;
  }
};

const getIconForScope = (scope: TopologyViewTypes, scopeKey: string): ComponentType =>
  createScopeIcon(scope, scope === TopologyViewTypes.owner ? scopeKey.split('/')[0] : undefined);

const isUDNManagedNADOwnerNode = (node: NodeModel): boolean =>
  node.data?.scope === TopologyViewTypes.owner &&
  node.data?.resourceType === ResourceType.NetworkAttachmentDefinition &&
  [ResourceType.ClusterUserDefinedNetwork, ResourceType.UserDefinedNetwork].includes(
    node.data.scopeKey?.split('/')[0] as ResourceType,
  );

const getScopedNodeLabel = (
  sourceNode: NodeModel,
  scope: TopologyViewTypes,
  key: string,
  isUDNManagedNAD: boolean,
): string => {
  if (isUDNManagedNAD) return sourceNode.label;
  if (scope === TopologyViewTypes.network) return key.split('/').pop() || key;
  return key;
};

const createScopeNode = (
  sourceNode: NodeModel,
  scope: TopologyViewTypes,
  key: string,
  id = `topology-scope-${scope}-${key}`,
): NodeModel => {
  const isUDNManagedNAD =
    scope === TopologyViewTypes.owner &&
    sourceNode.data?.resourceType === ResourceType.NetworkAttachmentDefinition &&
    [ResourceType.ClusterUserDefinedNetwork, ResourceType.UserDefinedNetwork].includes(
      key.split('/')[0] as ResourceType,
    );

  return {
    data: {
      icon: isUDNManagedNAD
        ? getIconForResourceType(ResourceType.NetworkAttachmentDefinition)
        : getIconForScope(scope, key),
      namespace: sourceNode.data?.namespace,
      // Scoped nodes are visual aggregates, but retain a representative resource so
      // that selecting one can still open the topology drawer.
      resource: sourceNode.data?.resource,
      resourceType: sourceNode.data?.resourceType,
      scope,
      scopeKey: key,
      status: sourceNode.status,
    },
    height: NODE_DIAMETER,
    id,
    label: getScopedNodeLabel(sourceNode, scope, key, isUDNManagedNAD),
    shape: sourceNode.shape,
    status: sourceNode.status,
    type: 'node',
    width: NODE_DIAMETER,
  };
};

const statusSeverity: Record<NodeStatus, number> = {
  [NodeStatus.danger]: 4,
  [NodeStatus.default]: 0,
  [NodeStatus.info]: 1,
  [NodeStatus.success]: 2,
  [NodeStatus.warning]: 3,
};

const worseStatus = (left?: NodeStatus, right?: NodeStatus): NodeStatus | undefined => {
  if (!left) return right;
  if (!right) return left;
  return statusSeverity[left] >= statusSeverity[right] ? left : right;
};

const getResourceOwnerKey = (node: NodeModel): string | undefined => {
  const resource = node.data?.resource as K8sResourceCommon | undefined;
  const kind = resource?.kind ?? node.data?.resourceType;
  const name = resource?.metadata?.name;
  if (!kind || !name) return undefined;
  const owner = `${kind}/${name}`;
  return node.data?.namespace ? `${node.data.namespace}/${owner}` : owner;
};

const getOwnerIdentity = (node: NodeModel): string | undefined => {
  const owner = getOwnerGroup(node);
  if (!owner) return undefined;
  return node.data?.namespace ? `${node.data.namespace}/${owner}` : owner;
};

const createScopedModel = (
  nodes: NodeModel[],
  edges: EdgeModel[],
  scope: TopologyViewTypes,
): { edges: EdgeModel[]; nodes: NodeModel[] } => {
  if (scope === TopologyViewTypes.resource) {
    return { edges, nodes };
  }

  if (scope === TopologyViewTypes.node) {
    // Filter to only show node interface nodes (have parent set to NNS name)
    const nodeInterfaceNodes = nodes.filter((node) => node.parent);

    // Keep the existing node groups (group=true, id is simple NNS name)
    const nodeGroups = nodes.filter((node) => node.group && !node.id.includes('~'));

    // Filter edges to only those connecting interfaces
    const nodeInterfaceIds = new Set(nodeInterfaceNodes.map((n) => n.id));
    const interfaceEdges = edges.filter(
      (edge) => nodeInterfaceIds.has(edge.source ?? '') && nodeInterfaceIds.has(edge.target ?? ''),
    );

    return {
      edges: interfaceEdges,
      nodes: [...nodeGroups, ...nodeInterfaceNodes],
    };
  }

  // Filter out node groups from other scopes (network, namespace, owner)
  // Node groups are structural containers and should only appear in Resource and Node scopes
  const resourceNodes = nodes.filter((node) => node.data?.resourceType !== ResourceType.NodeGroup);

  const scopedNodes = new Map<string, NodeModel>();
  const nodeToScopedNode = new Map<string, string>();
  const resourceNodesByOwnerKey = new Map<string, NodeModel>();
  resourceNodes.forEach((node) => {
    const ownerKey = getResourceOwnerKey(node);
    if (ownerKey) resourceNodesByOwnerKey.set(ownerKey, node);
  });

  resourceNodes.forEach((node) => {
    if (scope === TopologyViewTypes.network && !isNetworkNode(node)) {
      return;
    }
    if (scope === TopologyViewTypes.namespace && !node.data?.namespace) {
      scopedNodes.set(node.id, node);
      nodeToScopedNode.set(node.id, node.id);
      return;
    }
    const key = getScopeKey(node, scope);
    if (!key) {
      if (scope === TopologyViewTypes.owner) {
        scopedNodes.set(node.id, {
          ...node,
          data: {
            ...node.data,
            icon: getIconForResourceType(node.data?.resourceType),
          },
        });
        nodeToScopedNode.set(node.id, node.id);
      }
      return;
    }
    const scopedIdentity = scope === TopologyViewTypes.owner ? getOwnerIdentity(node) : key;
    if (!scopedIdentity) return;
    const existingOwnerNode =
      scope === TopologyViewTypes.owner ? resourceNodesByOwnerKey.get(scopedIdentity) : undefined;
    if (existingOwnerNode) {
      nodeToScopedNode.set(node.id, existingOwnerNode.id);
      if (!scopedNodes.has(existingOwnerNode.id)) {
        scopedNodes.set(existingOwnerNode.id, existingOwnerNode);
      }
      return;
    }
    const scopedId = `topology-scope-${scope}-${scopedIdentity}`;
    nodeToScopedNode.set(node.id, scopedId);
    if (!scopedNodes.has(scopedId)) {
      scopedNodes.set(scopedId, createScopeNode(node, scope, key, scopedId));
    } else {
      const existing = scopedNodes.get(scopedId);
      const status = worseStatus(existing?.status, node.status);
      if (existing && status !== existing.status) {
        scopedNodes.set(scopedId, {
          ...existing,
          data: { ...existing.data, status },
          status,
        });
      }
    }
  });

  const scopedEdges = new Map<string, EdgeModel>();
  edges.forEach((edge) => {
    const source = nodeToScopedNode.get(edge.source ?? '');
    const target = nodeToScopedNode.get(edge.target ?? '');
    if (!source || !target || source === target) return;
    const id = `${source}-to-${target}`;
    if (!scopedEdges.has(id)) {
      scopedEdges.set(id, createEdge(source, target, RelationshipType.Scope));
    }
  });

  return { edges: [...scopedEdges.values()], nodes: [...scopedNodes.values()] };
};

const getOwnerGroup = (node: NodeModel): string | undefined => {
  if (node.data?.scope === TopologyViewTypes.owner && node.data?.scopeKey) {
    return node.data.scopeKey;
  }
  const resource = node.data?.resource as K8sResourceCommon | undefined;
  const owner = resource?.metadata?.ownerReferences?.find((reference) => reference.controller);
  if (owner) return `${owner.kind}/${owner.name}`;
  return undefined;
};

const groupLabel = (node: NodeModel, groupType: TopologyGroupType): string | undefined => {
  switch (groupType) {
    case TopologyGroupType.namespace:
      return node.data?.namespace;
    case TopologyGroupType.owner:
      return getOwnerGroup(node);
    default:
      return '';
  }
};

const groupIcon = (groupType: TopologyGroupType, label: string): ComponentType =>
  createScopeIcon(
    groupType === TopologyGroupType.owner ? TopologyViewTypes.owner : TopologyViewTypes.namespace,
    groupType === TopologyGroupType.owner ? label.split('/')[0] : undefined,
  );

const addGroups = (nodes: NodeModel[], groupType: TopologyGroupType): NodeModel[] => {
  if (groupType === TopologyGroupType.none) return nodes;

  if (groupType === TopologyGroupType.namespaceOwner) {
    const namespaceGroups = new Map<string, NodeModel>();
    const ownerGroups = new Map<string, NodeModel>();

    nodes.forEach((node) => {
      const namespace = node.data?.namespace;
      if (!namespace) return;
      const namespaceId = `topology-group-${groupType}-namespace-${namespace}`;
      const namespaceGroup = namespaceGroups.get(namespaceId);
      const owner = getOwnerGroup(node);

      if (owner) {
        const ownerIdentity = getOwnerIdentity(node) ?? owner;
        const ownerId = `topology-group-${groupType}-owner-${ownerIdentity}`;
        const ownerGroup = ownerGroups.get(ownerId);
        if (ownerGroup) {
          ownerGroup.children?.push(node.id);
        } else {
          ownerGroups.set(ownerId, {
            children: [node.id],
            data: {
              groupType: TopologyGroupType.owner,
              icon: groupIcon(TopologyGroupType.owner, owner),
            },
            group: true,
            id: ownerId,
            label: owner,
            style: { padding: 40 },
            type: 'group',
          });
        }
        if (namespaceGroup) {
          namespaceGroup.children?.push(ownerId);
        } else {
          namespaceGroups.set(namespaceId, {
            children: [ownerId],
            data: {
              groupType: TopologyGroupType.namespace,
              icon: groupIcon(TopologyGroupType.namespace, namespace),
            },
            group: true,
            id: namespaceId,
            label: namespace,
            style: { padding: 40 },
            type: 'group',
          });
        }
        return;
      }

      if (namespaceGroup) {
        namespaceGroup.children?.push(node.id);
      } else {
        namespaceGroups.set(namespaceId, {
          children: [node.id],
          data: {
            groupType: TopologyGroupType.namespace,
            icon: groupIcon(TopologyGroupType.namespace, namespace),
          },
          group: true,
          id: namespaceId,
          label: namespace,
          style: { padding: 40 },
          type: 'group',
        });
      }
    });

    return [...nodes, ...ownerGroups.values(), ...namespaceGroups.values()];
  }

  const groups = new Map<string, NodeModel>();
  nodes.forEach((node) => {
    const label = groupLabel(node, groupType);
    if (!label) return;
    const identity =
      groupType === TopologyGroupType.owner ? (getOwnerIdentity(node) ?? label) : label;
    const id = `topology-group-${groupType}-${identity}`;
    const group = groups.get(id);
    if (group) {
      group.children?.push(node.id);
      return;
    }
    groups.set(id, {
      children: [node.id],
      data: { groupType, icon: groupIcon(groupType, label) },
      group: true,
      id,
      label,
      style: { padding: 40 },
      type: 'group',
    });
  });
  return [...nodes, ...groups.values()];
};

export const generateDataModel = (
  resources: NetworkTopologyResources,
  scope: TopologyViewTypes = TopologyViewTypes.resource,
  groupType: TopologyGroupType = TopologyGroupType.none,
  resourceTypes: ResourceType[] = [],
  k8sModels: Record<string, K8sModel> = {},
): Model => {
  const nodes: NodeModel[] = [];
  const edges: EdgeModel[] = [];
  const nodeMap = new Map<string, NodeModel>();

  const {
    clusterUserDefinedNetworks,
    networkAttachmentDefinitions,
    nodeNetworkConfigurationEnactments,
    nodeNetworkStates,
    pods,
    projects,
    userDefinedNetworks,
    virtualMachines,
  } = resources;

  /**
   * IMPORTANT: Order matters for edge creation!
   * Resources are added to nodeMap as they're processed.
   * Later functions look up earlier nodes to create edges.
   *
   * Required order:
   * 1. NADs - Foundation for all network connections
   * 2. Node groups/interfaces - Creates interface-to-NAD edges
   * 3. Pods/VMs - Creates workload-to-NAD edges
   * 4. UDNs/CUDNs - Creates logical-network-to-NAD/Pod/VM edges
   */

  // 1. Foundation: NADs must be added first
  addNetworkAttachmentDefinitionNodes(networkAttachmentDefinitions, nodes, nodeMap);

  // 2. Physical infrastructure: Can now create interface-to-NAD edges
  if (!isEmpty(nodeNetworkStates)) {
    addNodeGroupsAndEdges(
      nodeNetworkStates,
      nodeNetworkConfigurationEnactments,
      nodes,
      edges,
      nodeMap,
      networkAttachmentDefinitions,
    );
  }

  // 3. Workloads: Can now create Pod/VM-to-NAD edges
  addPodNodesAndEdges(pods, nodes, edges, nodeMap);
  addVirtualMachineNodesAndEdges(virtualMachines, nodes, edges, nodeMap);

  // 4. Logical networks: Can now create UDN/CUDN-to-NAD/Pod/VM edges
  addUserDefinedNetworkNodesAndEdges(
    userDefinedNetworks,
    nodes,
    edges,
    nodeMap,
    pods,
    virtualMachines,
    networkAttachmentDefinitions,
  );
  addClusterUserDefinedNetworkNodesAndEdges(
    clusterUserDefinedNetworks,
    nodes,
    edges,
    nodeMap,
    pods,
    virtualMachines,
    networkAttachmentDefinitions,
    projects,
  );

  const selectedTypes = new Set(resourceTypes);
  const filteredNodes =
    selectedTypes.size === 0
      ? nodes
      : (() => {
          const selectedNodeIds = new Set(
            nodes
              .filter((node) => selectedTypes.has(node.data?.resourceType))
              .map((node) => node.id),
          );

          return nodes.filter((node) => {
            if (node.data?.resourceType !== ResourceType.NodeGroup) {
              return selectedNodeIds.has(node.id);
            }

            return (node.children ?? []).some((childId) => selectedNodeIds.has(childId));
          });
        })();
  const filteredNodeIds = new Set(filteredNodes.map((node) => node.id));
  const filteredEdges =
    selectedTypes.size === 0
      ? edges
      : edges.filter(
          (edge) =>
            filteredNodeIds.has(edge.source ?? '') && filteredNodeIds.has(edge.target ?? ''),
        );
  const scopedModel = createScopedModel(filteredNodes, filteredEdges, scope);
  const scopedNodes = applyK8sModelBadges(scopedModel.nodes, k8sModels ?? {});

  return {
    edges: scopedModel.edges,
    graph: {
      id: 'networking-configuration-topology',
      layout: 'Levels',
      type: ModelKind.graph,
    },
    nodes: addGroups(scopedNodes, groupType),
  };
};

import React, { FC, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import classNames from 'classnames';

import { Card, Divider, Stack, StackItem } from '@patternfly/react-core';
import {
  Model,
  SELECTION_EVENT,
  SelectionEventListener,
  TopologyView,
  Visualization,
  VisualizationProvider,
  VisualizationSurface,
} from '@patternfly/react-topology';
import { isEmpty } from '@utils/utils';
import ScopeSlider from '@views/topology/components/ScopeSlider';
import ControlBar from '@views/topology/components/TopologyControlBar';
import TopologyDrawer from '@views/topology/components/TopologyDrawer/TopologyDrawer';
import TopologyTableView from '@views/topology/components/TopologyTableView/TopologyTableView';
import TopologyToolbar from '@views/topology/components/TopologyToolbar';
import { useTopologyContext } from '@views/topology/context/TopologyContext';
import useTopologyFilters from '@views/topology/hooks/useTopologyFilters';
import useTopologyK8sModels from '@views/topology/hooks/useTopologyK8sModels';
import { TopologyDisplayMode, TopologyGroupType } from '@views/topology/types';
import {
  DEFAULT_TOPOLOGY_GROUP,
  GRAPH_POSITIONING_EVENT,
  NODE_POSITIONING_EVENT,
  TopologyViewTypes,
} from '@views/topology/utils/constants';
import { generateDataModel } from '@views/topology/utils/dataTransformation/dataTransformation';
import { componentFactory, layoutFactory } from '@views/topology/utils/factories';
import {
  applyAdvancedFilters,
  applyHideWorkloads,
  applySearchFilter,
} from '@views/topology/utils/filterModel';
import { findFocusNode, ResourceIdentity } from '@views/topology/utils/integration';
import { restoreNodePositions, saveNodePositions } from '@views/topology/utils/nodePositionUtils';
import { clearRemovedSelection, fitAfterLayout } from '@views/topology/utils/visualizationUtils';

// TODO: Implement applyHideManagementPorts when the data model gains a management-port resource type.

type TopologyProps = { focus?: ResourceIdentity; onCloseNamespace: () => void };

const Topology: FC<TopologyProps> = ({ focus, onCloseNamespace }) => {
  const k8sModels = useTopologyK8sModels();
  const [controller, setController] = useState<Visualization>();
  const [displayMode, setDisplayMode] = useState<TopologyDisplayMode>(TopologyDisplayMode.graph);
  const [scope, setScope] = useState<TopologyViewTypes>(TopologyViewTypes.resource);
  const [group, setGroup] = useState<TopologyGroupType>(DEFAULT_TOPOLOGY_GROUP);
  const [selectedNamespace, setSelectedNamespace] = useState<string>();
  const {
    activeNamespace,
    displayOptions,
    nmstateAvailable,
    onSelectNode,
    resources,
    setDisplayOptions,
  } = useTopologyContext();
  const { advancedFilters, filterMatchType, layout, resourceTypes, searchQuery, setLayout } =
    useTopologyFilters();
  const laidOutModelRef = useRef<Model | undefined>(undefined);
  const visibleNodeIdsRef = useRef<Set<string> | undefined>(undefined);
  const prevLayoutRef = useRef(layout);
  const prevScopeRef = useRef(scope);
  const appliedFocus = useRef<string | undefined>(undefined);
  const focusedNamespace =
    focus?.kind === 'Namespace' && focus.name === activeNamespace ? activeNamespace : undefined;
  const focusKey =
    focus && focus.kind !== 'Namespace'
      ? JSON.stringify([focus.kind, focus.namespace, focus.name])
      : undefined;

  const layoutGraph = useCallback((visualization: Visualization): boolean => {
    if (visualization.getGraph().getNodes().length === 0) return false;
    const bounds = visualization.getGraph().getBounds();
    if (!bounds || typeof bounds.width !== 'number' || typeof bounds.height !== 'number')
      return false;
    visualization.getGraph().layout();
    return true;
  }, []);

  const isSearchActive = searchQuery.trim().length > 0;

  const filterOptionsModel = useMemo(
    () =>
      !resources || isEmpty(resources)
        ? {}
        : generateDataModel(
            resources,
            TopologyViewTypes.resource,
            DEFAULT_TOPOLOGY_GROUP,
            [],
            k8sModels,
          ),
    [k8sModels, resources],
  );

  const filteredTopologyModel = useMemo(
    () =>
      !resources || isEmpty(resources)
        ? {}
        : generateDataModel(resources, scope, group, resourceTypes, k8sModels),
    [group, k8sModels, resources, resourceTypes, scope],
  );

  const handleSelection: SelectionEventListener = useCallback(
    (selectedIds: string[]) => {
      if (!controller) return;

      if (selectedIds.length === 0) {
        setSelectedNamespace(undefined);
        onSelectNode(null);
        return;
      }

      const selectedId = selectedIds[0];
      const node = controller.getNodeById(selectedId);

      if (node && node.getType() === 'node') {
        const data = node.getData();
        if (focusedNamespace && data?.resource && data?.resourceType) {
          onCloseNamespace();
        }
        const namespace = data?.scope === TopologyViewTypes.namespace ? data.namespace : undefined;
        setSelectedNamespace(namespace);
        onSelectNode(namespace ? null : node);
      }
    },
    [controller, focusedNamespace, onCloseNamespace, onSelectNode],
  );

  const closeNamespaceDrawer = useCallback(() => {
    setSelectedNamespace(undefined);
    controller?.setState({ selectedIds: [] });
    onSelectNode(null);
    if (focusedNamespace) onCloseNamespace();
  }, [controller, focusedNamespace, onCloseNamespace, onSelectNode]);

  useEffect(() => {
    const afterWorkloads = applyHideWorkloads(filteredTopologyModel, displayOptions.hideWorkloads);
    const afterSearch = applySearchFilter(afterWorkloads, searchQuery);
    const filteredModel = applyAdvancedFilters(afterSearch, advancedFilters, filterMatchType);

    if (filteredModel.graph) {
      filteredModel.graph = { ...filteredModel.graph, layout };
    }

    const visibleNodeIds = new Set(filteredModel.nodes?.map((node) => node.id));
    const restoredNodes = [...visibleNodeIds].some((id) => !visibleNodeIdsRef.current?.has(id));
    const resourcesChanged = laidOutModelRef.current !== filteredTopologyModel;
    const layoutChanged = prevLayoutRef.current !== layout;
    const scopeChanged = prevScopeRef.current !== scope;
    laidOutModelRef.current = filteredTopologyModel;
    visibleNodeIdsRef.current = visibleNodeIds;
    prevLayoutRef.current = layout;
    prevScopeRef.current = scope;

    if (!controller) {
      const visualization = new Visualization();
      visualization.registerLayoutFactory(layoutFactory);
      visualization.registerComponentFactory(componentFactory);

      visualization.addEventListener(NODE_POSITIONING_EVENT, () =>
        saveNodePositions(visualization),
      );
      visualization.addEventListener(GRAPH_POSITIONING_EVENT, () =>
        saveNodePositions(visualization),
      );

      visualization.fromModel(filteredModel, false);
      setController(visualization);
      return;
    }

    controller.fromModel(filteredModel, true);

    const shouldLayout = layoutChanged || scopeChanged || restoredNodes;
    const shouldRestorePositions =
      !layoutChanged && !scopeChanged && resourcesChanged && restoredNodes;

    if (shouldLayout) {
      const cancelFitAfterLayout = shouldRestorePositions
        ? fitAfterLayout(controller, 40, () => restoreNodePositions(controller))
        : fitAfterLayout(controller);

      if (!layoutGraph(controller)) cancelFitAfterLayout();
    }

    clearRemovedSelection(controller, filteredModel);
  }, [
    advancedFilters,
    controller,
    displayOptions.hideWorkloads,
    filterMatchType,
    layoutGraph,
    filteredTopologyModel,
    layout,
    resourceTypes,
    searchQuery,
    scope,
  ]);

  useEffect(() => {
    if (!controller) return;

    controller.addEventListener<SelectionEventListener>('selection', handleSelection);

    return () => {
      controller.removeEventListener('selection', handleSelection);
    };
  }, [controller, handleSelection]);

  useEffect(() => {
    if (!focusKey) {
      appliedFocus.current = undefined;
      return;
    }
    if (!controller || !focus || appliedFocus.current === focusKey) return;
    const id = findFocusNode(filteredTopologyModel, focus);
    if (!id || !controller.getNodeById(id)) return;

    appliedFocus.current = focusKey;
    controller.setState({ selectedIds: [id] });
    controller.fireEvent(SELECTION_EVENT, [id]);
  }, [controller, filteredTopologyModel, focus, focusKey]);

  // Re-run fit after mount to ensure correct scale when container size stabilizes (e.g. navigation from create flow)
  useEffect(() => {
    if (!controller) return;

    const id = requestAnimationFrame(() => {
      const cancelFitAfterLayout = fitAfterLayout(controller, 40, () =>
        restoreNodePositions(controller),
      );
      if (!layoutGraph(controller)) {
        cancelFitAfterLayout();
      }
    });

    return () => cancelAnimationFrame(id);
  }, [controller, layoutGraph]);

  const handleScopeChange = useCallback((nextScope: TopologyViewTypes) => {
    setScope(nextScope);
    setGroup((currentGroup) => {
      if (
        String(currentGroup) === String(nextScope) ||
        ([TopologyViewTypes.namespace, TopologyViewTypes.network, TopologyViewTypes.node].includes(
          nextScope,
        ) &&
          currentGroup === TopologyGroupType.owner) ||
        (nextScope !== TopologyViewTypes.resource &&
          currentGroup === TopologyGroupType.namespaceOwner)
      ) {
        return TopologyGroupType.none;
      }
      return currentGroup;
    });
  }, []);

  const isTableView = displayMode === TopologyDisplayMode.table;

  const toolbar = (
    <TopologyToolbar
      displayMode={displayMode}
      displayOptions={displayOptions}
      group={group}
      layout={layout}
      model={filterOptionsModel}
      onDisplayModeChange={setDisplayMode}
      onDisplayOptionsChange={setDisplayOptions}
      onGroupChange={setGroup}
      onLayoutChange={setLayout}
      onScopeChange={handleScopeChange}
      scope={scope}
    />
  );

  return (
    <Card style={{ height: '100%' }}>
      <Stack style={{ height: '100%' }}>
        <StackItem>
          {toolbar}
          <Divider />
        </StackItem>
        <StackItem isFilled style={{ overflow: isTableView ? 'auto' : 'hidden' }}>
          {isTableView ? (
            <TopologyTableView />
          ) : (
            <div className="networking-topology__visualization">
              <ScopeSlider
                nmstateAvailable={nmstateAvailable}
                onScopeChange={handleScopeChange}
                scope={scope}
              />
              <div className="networking-topology__canvas">
                <VisualizationProvider controller={controller}>
                  <TopologyDrawer
                    namespace={selectedNamespace ?? focusedNamespace}
                    onCloseNamespace={closeNamespaceDrawer}
                  >
                    <TopologyView
                      className={classNames({
                        'networking-topology--filter-active': isSearchActive,
                      })}
                      controlBar={
                        <ControlBar controller={controller} model={filteredTopologyModel} />
                      }
                    >
                      <VisualizationSurface />
                    </TopologyView>
                  </TopologyDrawer>
                </VisualizationProvider>
              </div>
            </div>
          )}
        </StackItem>
      </Stack>
    </Card>
  );
};

export default Topology;

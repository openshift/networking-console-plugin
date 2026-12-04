import type { TFunction } from 'i18next';

import { k8sPatch, Operator } from '@openshift-console/dynamic-plugin-sdk';
import { ClusterUserDefinedNetworkModel } from '@utils/models';
import { PROJECT_NAME_LABEL_KEY } from '@utils/resources/udns/constants';
import { ClusterUserDefinedNetworkKind } from '@utils/resources/udns/types';
import { patchSafeKey } from '@utils/utils';

type JsonPatchOp = { op: 'add' | 'remove' | 'replace' | 'test'; path: string; value?: unknown };
type Translate = ((key: string, opts?: unknown) => string) | TFunction;

const SELECTOR_PATH = '/spec/namespaceSelector';
const NAME_LABEL_PATH = `${SELECTOR_PATH}/matchLabels/${patchSafeKey(PROJECT_NAME_LABEL_KEY)}`;
const EXPRESSIONS_PATH = `${SELECTOR_PATH}/matchExpressions`;

export const getClusterUDNSelectorError = (
  clusterUDN: ClusterUserDefinedNetworkKind,
  projectName: string,
  t: Translate,
): string | undefined => {
  const { matchExpressions, matchLabels } = clusterUDN?.spec?.namespaceSelector ?? {};

  const matchLabelsRecord = matchLabels as Record<string, string> | undefined;
  if (matchLabelsRecord) {
    const offendingKey = Object.keys(matchLabelsRecord).find((k) => k !== PROJECT_NAME_LABEL_KEY);
    if (offendingKey) {
      return t(
        'ClusterUserDefinedNetwork selector contains unsupported {{labelType}} key {{offendingKey}}; adding {{project}} would narrow the selector',
        { labelType: 'matchLabels', offendingKey, project: projectName },
      );
    }
  }

  if (matchExpressions) {
    const nonNameExpr = matchExpressions.find((e) => e.key !== PROJECT_NAME_LABEL_KEY);
    if (nonNameExpr) {
      return t(
        'ClusterUserDefinedNetwork selector contains unsupported {{labelType}} key {{offendingKey}}; adding {{project}} would narrow the selector',
        { labelType: 'matchExpressions', offendingKey: nonNameExpr.key, project: projectName },
      );
    }

    const badOp = matchExpressions.find((e) => e.operator !== Operator.In);
    if (badOp) {
      return t(
        'ClusterUserDefinedNetwork selector contains unsupported {{labelType}} operator {{operator}} for {{offendingKey}}; adding {{project}} would narrow the selector',
        {
          labelType: 'matchExpressions',
          offendingKey: PROJECT_NAME_LABEL_KEY,
          operator: badOp.operator,
          project: projectName,
        },
      );
    }
  }

  return undefined;
};

const expression = (values: string[]) => ({
  key: PROJECT_NAME_LABEL_KEY,
  operator: Operator.In,
  values,
});

const unique = (values: string[]) => [...new Set(values)];

const migrateLabelOps = (label: string | undefined): JsonPatchOp[] => {
  if (label === undefined) return [];
  return [
    { op: 'test', path: NAME_LABEL_PATH, value: label },
    { op: 'remove', path: NAME_LABEL_PATH },
  ];
};

const addProjectOps = (
  matchExpressions: { key: string; operator: string; values?: string[] }[] | undefined,
  projectName: string,
  migrated: string[],
): JsonPatchOp[] => {
  if (!matchExpressions) {
    return [
      {
        op: 'add',
        path: EXPRESSIONS_PATH,
        value: [expression(unique([...migrated, projectName]))],
      },
    ];
  }

  const index = matchExpressions.findIndex((e) => e.operator === Operator.In);
  if (index === -1) {
    return [
      { op: 'test', path: EXPRESSIONS_PATH, value: matchExpressions },
      {
        op: 'add',
        path: `${EXPRESSIONS_PATH}/-`,
        value: expression(unique([...migrated, projectName])),
      },
    ];
  }

  const valuesPath = `${EXPRESSIONS_PATH}/${index}/values`;
  const current = matchExpressions[index].values ?? [];
  return [
    { op: 'test', path: valuesPath, value: current },
    { op: 'replace', path: valuesPath, value: unique([...current, ...migrated, projectName]) },
  ];
};

const buildPatch = (
  selector: ClusterUserDefinedNetworkKind['spec']['namespaceSelector'] | undefined,
  projectName: string,
): JsonPatchOp[] => {
  if (!selector) {
    return [
      {
        op: 'add',
        path: SELECTOR_PATH,
        value: { matchExpressions: [expression([projectName])] },
      },
    ];
  }

  const matchLabels: Record<string, string> | undefined = selector.matchLabels as
    Record<string, string> | undefined;
  const label = matchLabels?.[PROJECT_NAME_LABEL_KEY];

  if (label === undefined && !selector.matchExpressions?.length) {
    return [];
  }

  return [
    ...migrateLabelOps(label),
    ...addProjectOps(
      selector.matchExpressions as
        { key: string; operator: string; values?: string[] }[] | undefined,
      projectName,
      label ? [label] : [], // an empty label value selects no namespace, so it adds nothing to migrate
    ),
  ];
};

export const patchClusterUDN = async (
  clusterUDN: ClusterUserDefinedNetworkKind,
  projectName: string,
) => {
  const data = buildPatch(clusterUDN?.spec?.namespaceSelector, projectName);
  if (data.length === 0) return;
  await k8sPatch({ data, model: ClusterUserDefinedNetworkModel, resource: clusterUDN });
};

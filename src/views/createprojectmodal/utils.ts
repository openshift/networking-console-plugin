import { TFunction } from 'i18next';

import { k8sPatch, Operator } from '@openshift-console/dynamic-plugin-sdk';
import { ClusterUserDefinedNetworkModel } from '@utils/models';
import { PROJECT_NAME_LABEL_KEY } from '@utils/resources/udns/constants';
import { ClusterUserDefinedNetworkKind } from '@utils/resources/udns/types';

type JsonPatchOp = { op: string; path: string; value?: unknown };
const NAME_LABEL_PATH = `/spec/namespaceSelector/matchLabels/${PROJECT_NAME_LABEL_KEY.replace(/~/g, '~0').replace(/\//g, '~1')}`;

/* Adds a project to a ClusterUserDefinedNetwork's namespace selector.
 *
 * The shape of the selector decides the patch: adding an array over an existing
 * one would replace it and drop every other match expression, so an existing
 * array is appended to (`/-`) and only a missing container is created. */
export const patchClusterUDN = async (
  clusterUDN: ClusterUserDefinedNetworkKind,
  projectName: string,
  t: TFunction,
) => {
  const selector = clusterUDN?.spec?.namespaceSelector;
  const matchExpressions = selector?.matchExpressions;
  const matchLabels = selector?.matchLabels as Record<string, string> | undefined;

  // Reject narrowing selectors: matchLabels or matchExpressions with a non-name key
  // would be ANDed with a name-based In, silently dropping already-selected namespaces.
  const nonNameLabel = matchLabels
    ? Object.keys(matchLabels).find((k) => k !== PROJECT_NAME_LABEL_KEY)
    : undefined;
  if (nonNameLabel) {
    throw new Error(
      t(
        'ClusterUserDefinedNetwork selector contains unsupported {{labelType}} key {{offendingKey}}; adding {{project}} would narrow the selector',
        { labelType: 'matchLabels', offendingKey: nonNameLabel, project: projectName },
      ),
    );
  }
  const nonNameExpr = matchExpressions?.find((e) => e.key !== PROJECT_NAME_LABEL_KEY);
  if (nonNameExpr) {
    throw new Error(
      t(
        'ClusterUserDefinedNetwork selector contains unsupported {{labelType}} key {{offendingKey}}; adding {{project}} would narrow the selector',
        { labelType: 'matchExpressions', offendingKey: nonNameExpr.key, project: projectName },
      ),
    );
  }
  const nameRequirements = (matchExpressions ?? []).flatMap((expression, index) =>
    expression.key === PROJECT_NAME_LABEL_KEY ? [{ expression, index }] : [],
  );
  const unsupportedNameRequirement = nameRequirements.find(
    ({ expression }) => expression.operator !== Operator.In,
  );
  if (unsupportedNameRequirement) {
    throw new Error(
      t(
        'ClusterUserDefinedNetwork selector contains unsupported {{labelType}} operator {{operator}} for {{offendingKey}}; adding {{project}} would narrow the selector',
        {
          labelType: 'matchExpressions',
          offendingKey: PROJECT_NAME_LABEL_KEY,
          operator: unsupportedNameRequirement.expression.operator,
          project: projectName,
        },
      ),
    );
  }

  const migratedFromLabels = matchLabels?.[PROJECT_NAME_LABEL_KEY];
  const hasNameLabel = migratedFromLabels !== undefined;
  const migratedValues = migratedFromLabels ? [migratedFromLabels] : []; // an empty value selects no namespace, so it adds nothing to migrate

  // Kubernetes ANDs every requirement, so several name expressions select the
  // intersection of their values. They fold into the first one before the
  // project is added; a union would select namespaces the selector excluded.
  const [primaryNameRequirement, ...extraNameRequirements] = nameRequirements;
  const selectedNames = (primaryNameRequirement?.expression.values ?? []).filter((name) =>
    extraNameRequirements.every(({ expression }) => expression.values?.includes(name)),
  );

  const projectMatchExpression = {
    key: PROJECT_NAME_LABEL_KEY,
    operator: Operator.In,
    values: [projectName],
  };

  const isEmptySelector =
    !nonNameLabel &&
    !nonNameExpr &&
    nameRequirements.length === 0 &&
    !hasNameLabel &&
    (!matchExpressions || matchExpressions.length === 0) &&
    (!matchLabels || Object.keys(matchLabels).length === 0);

  if (selector && isEmptySelector) {
    return;
  }

  let patchMatchExpression: JsonPatchOp[];

  if (!selector) {
    patchMatchExpression = [
      {
        op: 'add',
        path: '/spec/namespaceSelector',
        value: { matchExpressions: [projectMatchExpression] },
      },
    ];
  } else if (!matchExpressions) {
    if (hasNameLabel) {
      const values = [...new Set([...migratedValues, projectName])];
      patchMatchExpression = [
        { op: 'test', path: NAME_LABEL_PATH, value: migratedFromLabels as string },
        {
          op: 'remove',
          path: NAME_LABEL_PATH,
        },
        {
          op: 'add',
          path: '/spec/namespaceSelector/matchExpressions',
          value: [{ key: PROJECT_NAME_LABEL_KEY, operator: Operator.In, values }],
        },
      ];
    } else {
      patchMatchExpression = [
        {
          op: 'add',
          path: '/spec/namespaceSelector/matchExpressions',
          value: [projectMatchExpression],
        },
      ];
    }
  } else if (!primaryNameRequirement) {
    if (hasNameLabel) {
      const values = [...new Set([...migratedValues, projectName])];
      patchMatchExpression = [
        { op: 'test', path: NAME_LABEL_PATH, value: migratedFromLabels as string },
        {
          op: 'remove',
          path: NAME_LABEL_PATH,
        },
        {
          op: 'add',
          path: '/spec/namespaceSelector/matchExpressions/-',
          value: { key: PROJECT_NAME_LABEL_KEY, operator: Operator.In, values },
        },
      ];
    } else {
      // `-` appends without touching the expressions already in the array.
      patchMatchExpression = [
        {
          op: 'add',
          path: '/spec/namespaceSelector/matchExpressions/-',
          value: projectMatchExpression,
        },
      ];
    }
  } else {
    // matchLabels is ANDed with the name expressions, so the original selector picked
    // only names present in both; a union would select namespaces it excluded.
    const keptNames = hasNameLabel
      ? selectedNames.filter((name) => name === migratedFromLabels)
      : selectedNames;
    const newValues = [...new Set([...keptNames, projectName])];
    patchMatchExpression = [
      ...(hasNameLabel
        ? [
            { op: 'test', path: NAME_LABEL_PATH, value: migratedFromLabels as string },
            { op: 'remove', path: NAME_LABEL_PATH },
          ]
        : []),
      {
        op: 'replace',
        path: `/spec/namespaceSelector/matchExpressions/${primaryNameRequirement.index}/values`,
        value: newValues,
      },
      // Folded-in duplicates are removed last-to-first so earlier indexes stay
      // valid; the test op fails the whole patch if the array changed after it
      // was read.
      ...[...extraNameRequirements].reverse().flatMap(({ expression, index }) => [
        {
          op: 'test',
          path: `/spec/namespaceSelector/matchExpressions/${index}`,
          value: expression,
        },
        { op: 'remove', path: `/spec/namespaceSelector/matchExpressions/${index}` },
      ]),
    ];
  }

  await k8sPatch({
    data: patchMatchExpression,
    model: ClusterUserDefinedNetworkModel,
    resource: clusterUDN,
  });
};

import React, { FC, useCallback, useEffect, useMemo, useState } from 'react';
import { connect } from 'react-redux';
import { uniq } from 'lodash';

import { NamespaceModel } from '@kubevirt-ui-ext/kubevirt-api/console';
import {
  K8sResourceCommon,
  useAccessReview,
  useK8sWatchResources,
} from '@openshift-console/dynamic-plugin-sdk';
import { impersonateStateToProps } from '@openshift-console/dynamic-plugin-sdk/lib/app/core/reducers/coreSelectors';
import { ImpersonateKind } from '@openshift-console/dynamic-plugin-sdk/lib/app/redux-types';
import {
  ActionGroup,
  Alert,
  AlertVariant,
  Button,
  ButtonVariant,
  Form,
  FormGroup,
  PageSection,
  Switch,
  Title,
} from '@patternfly/react-core';
import FormGroupHelperText from '@utils/components/FormGroupHelperText/FormGroupHelperText';
import SelectTypeahead from '@utils/components/SelectTypeahead/SelectTypeahead';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { PROJECT_POD_NETWORK_VALUE } from '@utils/resources/nads/constants';
import { filterUDNNADs, useGlobalNamespaces } from '@utils/resources/nads/helpers';
import { nadListWatchResourceTemplate } from '@utils/resources/nads/resourceTemplates';
import { getProjectNetworkSettings } from '@utils/resources/nads/selectors';
import { asAccessReview, getName, getNamespace } from '@utils/resources/shared';

import {
  ALLOW_POD_NETWORK_FIELD_ID,
  DEFAULT_NETWORK_FIELD_ID,
  RESET_NETWORK_SETTINGS_BUTTON_ID,
  SAVE_NETWORK_SETTINGS_BUTTON_ID,
} from './constants';
import {
  getPreselectedNetwork,
  normalizeDefaultNetwork,
  patchProjectNetworkSettings,
} from './utils';

type ProjectNetworkSettingsTabProps = {
  impersonate?: ImpersonateKind;
  obj: K8sResourceCommon;
};

const ProjectNetworkSettingsTab: FC<ProjectNetworkSettingsTabProps> = ({ impersonate, obj }) => {
  const projectNamespace = getName(obj) ?? '';
  const { t } = useNetworkingTranslation();
  const [hasWriteAccess, isLoadingWriteAccess] = useAccessReview(
    asAccessReview(NamespaceModel, obj, 'patch'),
    impersonate,
  );

  const { defaultNADName, isPodNetworkAllowed } = getProjectNetworkSettings(obj);

  const [globalNamespaces, isLoadingGlobalNamespaces] = useGlobalNamespaces(impersonate);

  const initResource = useMemo(() => {
    return Object.fromEntries(
      uniq([projectNamespace, ...globalNamespaces]).map((namespace) => [
        namespace,
        { ...nadListWatchResourceTemplate, namespace },
      ]),
    );
    //globalNamespaces is stable
  }, [projectNamespace, globalNamespaces]);

  const nadsResults = useK8sWatchResources(initResource);

  const isLoadingNADs =
    isLoadingGlobalNamespaces || Object.values(nadsResults).some((result) => !result?.loaded);

  const someNADsLoadedWithError =
    !isLoadingNADs && Object.values(nadsResults).some((result) => result?.loadError);

  const canEdit = hasWriteAccess && !isLoadingWriteAccess;

  const availableNADs = useMemo(
    () =>
      filterUDNNADs(
        Object.values(nadsResults).flatMap((result) => result?.data || []) || [],
      ).regular.filter((nad) => getNamespace(nad) && getName(nad)),
    [nadsResults],
  );

  const [allowPodNetwork, setAllowPodNetwork] = useState(isPodNetworkAllowed);
  const [preSelectedNetwork, setPreSelectedNetwork] = useState<string | undefined>(
    getPreselectedNetwork(defaultNADName, isPodNetworkAllowed),
  );
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [apiError, setAPIError] = useState<Error | null>(null);

  // Baseline for dirty checking. Updated optimistically on save so Save disables
  // immediately, then kept in sync when the watched namespace catches up.
  const [baselineAllowPodNetwork, setBaselineAllowPodNetwork] = useState(isPodNetworkAllowed);
  const [baselineDefaultNADName, setBaselineDefaultNADName] = useState(defaultNADName);
  const [submittedAllowPodNetwork, setSubmittedAllowPodNetwork] = useState<
    { value: boolean } | undefined
  >(undefined);
  const [submittedDefaultNADName, setSubmittedDefaultNADName] = useState<
    { value: string | undefined } | undefined
  >(undefined);
  const [concurrentChange, setConcurrentChange] = useState(false);
  const onCloseResetConcurrentChange = useCallback(() => {
    setConcurrentChange(false);
  }, []);

  useEffect(() => {
    const baselineChanged =
      baselineAllowPodNetwork !== isPodNetworkAllowed || baselineDefaultNADName !== defaultNADName;

    if (!baselineChanged) {
      return;
    }

    setBaselineAllowPodNetwork(isPodNetworkAllowed);
    setBaselineDefaultNADName(defaultNADName);

    const selfSubmitted =
      submittedAllowPodNetwork?.value === isPodNetworkAllowed &&
      submittedDefaultNADName?.value === defaultNADName;

    if (selfSubmitted) {
      setSubmittedAllowPodNetwork(undefined);
      setSubmittedDefaultNADName(undefined);
    } else {
      setConcurrentChange(true);
    }
  }, [
    isPodNetworkAllowed,
    defaultNADName,
    submittedAllowPodNetwork,
    submittedDefaultNADName,
    baselineAllowPodNetwork,
    baselineDefaultNADName,
  ]);

  const clearAPIError = useCallback(() => setAPIError(null), []);

  const onReset = useCallback(() => {
    clearAPIError();
    setAllowPodNetwork(baselineAllowPodNetwork);
    setPreSelectedNetwork(getPreselectedNetwork(baselineDefaultNADName, baselineAllowPodNetwork));
    setIsSubmitting(false);
    setConcurrentChange(false);
  }, [baselineAllowPodNetwork, baselineDefaultNADName, clearAPIError]);

  const onAllowPodNetworkChange = useCallback(
    (checked: boolean) => {
      clearAPIError();
      setAllowPodNetwork(checked);
      if (preSelectedNetwork === PROJECT_POD_NETWORK_VALUE && !checked) {
        setPreSelectedNetwork(undefined);
      } else if (!preSelectedNetwork && checked) {
        setPreSelectedNetwork(PROJECT_POD_NETWORK_VALUE);
      }
    },
    [clearAPIError, preSelectedNetwork],
  );

  const onSelectNetwork = useCallback(
    (network: string | undefined) => {
      clearAPIError();
      setPreSelectedNetwork(network);
    },
    [clearAPIError],
  );

  const nadIsClean =
    normalizeDefaultNetwork(baselineDefaultNADName) ===
    normalizeDefaultNetwork(preSelectedNetwork);
  const isDirty = allowPodNetwork !== baselineAllowPodNetwork || !nadIsClean;

  const isWaitingForUpdate =
    submittedAllowPodNetwork?.value === allowPodNetwork &&
    normalizeDefaultNetwork(submittedDefaultNADName?.value) ===
      normalizeDefaultNetwork(preSelectedNetwork);

  const onSave = async () => {
    clearAPIError();
    setIsSubmitting(true);

    try {
      const submittedSettings = await patchProjectNetworkSettings(obj, {
        allowPodNetwork,
        preSelectedNetwork: preSelectedNetwork ?? '',
      });
      if (submittedSettings) {
        setSubmittedAllowPodNetwork({ value: submittedSettings.isPodNetworkAllowed });
        setSubmittedDefaultNADName({ value: submittedSettings.defaultNADName });
      }
    } catch (error) {
      setAPIError(error as Error);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <>
      <PageSection>
        <Title headingLevel="h2">{t('Network Settings')}</Title>

        <Form isWidthLimited>
          {!canEdit && !isLoadingWriteAccess && (
            <Alert isInline title={t('Read-only')} variant={AlertVariant.info}>
              {t('Patch permission is required to edit project network settings.')}
            </Alert>
          )}
          {apiError && (
            <Alert isInline title={t('Error')} variant={AlertVariant.danger}>
              {apiError.message}
            </Alert>
          )}
          {concurrentChange && (
            <Alert
              actionClose={
                <Button onClick={onCloseResetConcurrentChange} variant={ButtonVariant.link}>
                  {t('Close')}
                </Button>
              }
              isInline
              title={t('Network settings changed')}
              variant={AlertVariant.warning}
            >
              {t('Network settings have been changed in the background')}
            </Alert>
          )}
          {someNADsLoadedWithError && (
            <Alert
              isInline
              title={t('Incomplete network attachment definitions')}
              variant={AlertVariant.warning}
            >
              <p>{t('Failed to load network attachment definitions from namespaces:')}</p>
              <ul>
                {Object.entries(nadsResults)
                  .filter(([, result]) => result?.loadError)
                  .map(([namespace]) => (
                    <li key={namespace}>{namespace}</li>
                  ))}
              </ul>
            </Alert>
          )}
        </Form>
      </PageSection>
      <PageSection>
        <Form isWidthLimited>
          <FormGroup fieldId={ALLOW_POD_NETWORK_FIELD_ID}>
            <Switch
              aria-label={t('Show Pod network option')}
              id={ALLOW_POD_NETWORK_FIELD_ID}
              isChecked={allowPodNetwork}
              isDisabled={!canEdit || isSubmitting}
              label={t('Show Pod network option')}
              onChange={(_, checked) => onAllowPodNetworkChange(checked)}
            />
            <FormGroupHelperText>
              {t(
                'When enabled, Pod network will be visible in the UI as one of the network options.',
              )}
            </FormGroupHelperText>
          </FormGroup>

          <FormGroup fieldId={DEFAULT_NETWORK_FIELD_ID} label={t('Pre-selected network')}>
            <SelectTypeahead
              isDisabled={!canEdit || isSubmitting}
              isLoading={isLoadingNADs}
              options={[
                {
                  label: t('Pod network'),
                  optionProps: { isDisabled: !allowPodNetwork },
                  value: PROJECT_POD_NETWORK_VALUE,
                },
                ...availableNADs
                  .map((nad) =>
                    getNamespace(nad) === projectNamespace
                      ? getName(nad)
                      : `${getNamespace(nad)}/${getName(nad)}`,
                  )
                  .filter((nadName): nadName is string => nadName !== undefined)
                  .map((nadName) => ({
                    value: nadName,
                  })),
              ]}
              placeholder={t('Select a network')}
              selectedValue={preSelectedNetwork}
              setSelectedValue={(newSelection) => onSelectNetwork(newSelection)}
              toggleId={DEFAULT_NETWORK_FIELD_ID}
            />

            <FormGroupHelperText>
              {t(
                'The network that will be pre-selected for VirtualMachines created in this project.',
              )}
            </FormGroupHelperText>
          </FormGroup>

          {canEdit && (
            <ActionGroup>
              <Button
                id={SAVE_NETWORK_SETTINGS_BUTTON_ID}
                isDisabled={!isDirty || isSubmitting || isWaitingForUpdate}
                isLoading={isSubmitting}
                onClick={onSave}
                variant={ButtonVariant.primary}
              >
                {t('Save')}
              </Button>
              <Button
                id={RESET_NETWORK_SETTINGS_BUTTON_ID}
                isDisabled={!isDirty || isSubmitting || isWaitingForUpdate}
                onClick={onReset}
                variant={ButtonVariant.secondary}
              >
                {t('Cancel')}
              </Button>
            </ActionGroup>
          )}
        </Form>
      </PageSection>
    </>
  );
};

export const TestComponent = ProjectNetworkSettingsTab;

export default connect(impersonateStateToProps)(ProjectNetworkSettingsTab);

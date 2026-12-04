import React, { FC, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useNavigate } from 'react-router';

import { ProjectModel, ProjectRequestModel } from '@kubevirt-ui-ext/kubevirt-api/console';
import { k8sCreate, k8sDelete, K8sResourceCommon } from '@openshift-console/dynamic-plugin-sdk';
import {
  Button,
  ButtonVariant,
  Modal,
  ModalBody,
  ModalFooter,
  ModalHeader,
  ModalVariant,
} from '@patternfly/react-core';
import ExternalLink from '@utils/components/ExternalLink/ExternalLink';
import { documentationURLs, getDocumentationURL, isManaged } from '@utils/constants/documentation';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import { UserDefinedNetworkModel } from '@utils/models';
import { getName, getResourceURL } from '@utils/resources/shared';

import CreateProjectModalForm from './components/CreateProjectModalForm';
import { initialFormState } from './constants';
import { CreateProjectModalFormState, NETWORK_TYPE } from './types';
import { getClusterUDNSelectorError, patchClusterUDN } from './utils';

import './CreateProjectModal.scss';

const CreateProjectModal: FC<{
  closeModal: () => void;
  onSubmit: (project: K8sResourceCommon) => void;
}> = ({ closeModal, onSubmit }) => {
  const { t } = useNetworkingTranslation();
  const projectsURL = getDocumentationURL(documentationURLs.workingWithProjects);

  const navigate = useNavigate();

  const methods = useForm<CreateProjectModalFormState>({
    defaultValues: initialFormState,
    mode: 'all',
  });

  const {
    formState: { isSubmitting, isValid },
    handleSubmit,
  } = methods;

  const [errorMessage, setErrorMessage] = useState('');

  const create = async (formData: CreateProjectModalFormState) => {
    const { clusterUDN, networkType, project, udn } = formData;

    if (networkType === NETWORK_TYPE.CLUSTER_UDN) {
      const selectorError = getClusterUDNSelectorError(clusterUDN, getName(project), t);
      if (selectorError) {
        setErrorMessage(selectorError);
        return;
      }
    }

    try {
      const projectCreated = await k8sCreate({ data: project, model: ProjectRequestModel });

      if (networkType === NETWORK_TYPE.UDN)
        await k8sCreate({ data: udn, model: UserDefinedNetworkModel });

      if (networkType === NETWORK_TYPE.CLUSTER_UDN) {
        await patchClusterUDN(clusterUDN, getName(project));
      }

      closeModal();
      navigate(getResourceURL({ model: ProjectModel, resource: projectCreated }));

      if (onSubmit) {
        onSubmit(projectCreated);
      }
      setErrorMessage('');
    } catch (error) {
      k8sDelete({ model: ProjectModel, resource: project });

      setErrorMessage(error?.message || t('An error occurred. Please try again.'));
    }
  };

  return (
    <Modal isOpen onClose={closeModal} variant={ModalVariant.medium}>
      <ModalHeader title={t('Create Project')} />
      <ModalBody>
        <p>
          {t('An OpenShift project is an alternative representation of a Kubernetes namespace.')}
        </p>
        {!isManaged() && (
          <p>
            <ExternalLink href={projectsURL}>
              {t('Learn more about working with projects')}
            </ExternalLink>
          </p>
        )}
        <FormProvider {...methods}>
          <CreateProjectModalForm errorMessage={errorMessage} onSubmit={handleSubmit(create)} />
        </FormProvider>
      </ModalBody>
      <ModalFooter>
        <Button
          data-test="modal-create-project"
          form="create-project-modal-form"
          id="modal-create-project"
          isDisabled={isSubmitting || !isValid}
          isLoading={isSubmitting}
          key="submit"
          type="submit"
          variant={ButtonVariant.primary}
        >
          {t('Create')}
        </Button>
        <Button
          data-test-id="modal-create-project"
          isDisabled={isSubmitting}
          key="button"
          onClick={closeModal}
          variant={ButtonVariant.link}
        >
          {t('Cancel')}
        </Button>
      </ModalFooter>
    </Modal>
  );
};

export default CreateProjectModal;

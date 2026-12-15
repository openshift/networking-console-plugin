import React, { FC } from 'react';
import { Controller, useFormContext } from 'react-hook-form';

import { Checkbox, FormGroup, TextInput } from '@patternfly/react-core';
import PopoverHelpIcon from '@utils/components/PopoverHelpIcon/PopoverHelpIcon';
import { useNetworkingTranslation } from '@utils/hooks/useNetworkingTranslation';
import {
  NetworkAttachmentDefinitionFormInput,
  NetworkTypeKeys,
} from '@views/nads/form/utils/types';

const BridgeParameters: FC = () => {
  const { t } = useNetworkingTranslation();

  const { control, register } = useFormContext<NetworkAttachmentDefinitionFormInput>();
  return (
    <>
      <FormGroup isRequired label={t('Bridge name')}>
        <TextInput
          aria-label={t('Bridge name')}
          {...register(`${NetworkTypeKeys.cnvBridgeNetworkType}.bridge`, { required: true })}
        />
      </FormGroup>
      <FormGroup
        label={t('VLAN tag number')}
        labelHelp={<PopoverHelpIcon bodyContent={t('Example: 100')} />}
      >
        <TextInput
          aria-label={t('VLAN tag number')}
          {...register(`${NetworkTypeKeys.cnvBridgeNetworkType}.vlanTagNum`)}
        />
      </FormGroup>
      <Controller
        control={control}
        defaultValue={true as never}
        name={`${NetworkTypeKeys.cnvBridgeNetworkType}.macspoofchk`}
        render={({ field: { onChange, value } }) => (
          <Checkbox
            id={`${NetworkTypeKeys.cnvBridgeNetworkType}.macspoofchk`}
            isChecked={value}
            label={t('MAC spoof check')}
            onChange={onChange}
          />
        )}
      />
      <Controller
        control={control}
        defaultValue={false as never}
        name={`${NetworkTypeKeys.cnvBridgeNetworkType}.disableContainerInterface`}
        render={({ field: { onChange, value } }) => (
          <Checkbox
            id={`${NetworkTypeKeys.cnvBridgeNetworkType}.disableContainerInterface`}
            isChecked={value}
            label={t('Disable container interface')}
            onChange={onChange}
          />
        )}
      />
      <Controller
        control={control}
        defaultValue={false as never}
        name={`${NetworkTypeKeys.cnvBridgeNetworkType}.portIsolation`}
        render={({ field: { onChange, value } }) => (
          <Checkbox
            id={`${NetworkTypeKeys.cnvBridgeNetworkType}.portIsolation`}
            isChecked={value}
            label={t('Port isolation')}
            onChange={onChange}
          />
        )}
      />
    </>
  );
};

export default BridgeParameters;

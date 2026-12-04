import React, { FC } from 'react';
import { useFormContext } from 'react-hook-form';

import { TopologyKeys, UserDefinedNetworkFormInput } from '../utils/types';
import { topologyComponentMapper } from '../utils/utils';

const UserDefinedNetworkLayerParameters: FC = () => {
  const { watch } = useFormContext<UserDefinedNetworkFormInput>();
  const topology = watch('topology') as TopologyKeys;
  const LayerComponent = topologyComponentMapper?.[topology];

  if (!topology || !LayerComponent) return null;

  return <LayerComponent />;
};

export default UserDefinedNetworkLayerParameters;

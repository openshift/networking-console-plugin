import { useLocation } from 'react-router';
import { isEmpty } from 'lodash';

import { MultiNetworkPolicyModel } from '@utils/models';

const useIsMultiNetworkPolicy = () => {
  const location = useLocation();

  return !isEmpty(location.pathname.match(MultiNetworkPolicyModel.kind));
};

export default useIsMultiNetworkPolicy;

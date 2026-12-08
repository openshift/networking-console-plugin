import React from 'react';

import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TopologyViewTypes } from '@views/topology/utils/constants';

import ScopeSlider from './ScopeSlider';

describe('ScopeSlider', () => {
  it('changes the topology scope when a marker is clicked', async () => {
    const user = userEvent.setup();
    const onScopeChange = jest.fn();

    render(
      <ScopeSlider
        nmstateAvailable={false}
        onScopeChange={onScopeChange}
        scope={TopologyViewTypes.resource}
      />,
    );

    const [networkMarker] = screen.getAllByRole('button', { name: 'Network' });
    await user.click(networkMarker);

    expect(onScopeChange).toHaveBeenCalledWith(TopologyViewTypes.network);
  });

  it('changes the topology scope when a marker is activated with the keyboard', async () => {
    const user = userEvent.setup();
    const onScopeChange = jest.fn();

    render(
      <ScopeSlider
        nmstateAvailable={false}
        onScopeChange={onScopeChange}
        scope={TopologyViewTypes.resource}
      />,
    );

    const [namespaceMarker] = screen.getAllByRole('button', { name: 'Namespace' });
    namespaceMarker.focus();
    await user.keyboard('{Enter}');

    expect(onScopeChange).toHaveBeenCalledWith(TopologyViewTypes.namespace);
  });
});

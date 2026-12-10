import * as React from 'react';

import { describe, expect, it, jest } from '@jest/globals';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import UDNSubnets from './UDNSubnets';

// withHostSubnet=false → subnets are plain strings; simplest to assert ref identity.
describe('UDNSubnets', () => {
  it('passes a new array reference to onSubnetsChange when a subnet is edited', async () => {
    const original = ['10.0.0.0/24'];
    const onSubnetsChange = jest.fn();

    render(
      <UDNSubnets
        description="desc"
        onSubnetsChange={onSubnetsChange}
        subnets={original}
        title="Subnets"
      />,
    );

    const input = screen.getByLabelText('CIDR');
    await userEvent.clear(input);
    await userEvent.type(input, '10.1.0.0/24');

    expect(onSubnetsChange).toHaveBeenCalled();
    const lastCall = onSubnetsChange.mock.calls.at(-1)[0] as string[];
    // Must be a new array instance; old code did subnets[idx]=v; onChange(subnets) which
    // reuses the same reference and breaks memo/effect shallow checks.
    expect(lastCall).not.toBe(original);
    expect(original).toEqual(['10.0.0.0/24']); // prop not mutated
  });

  it('passes a new array reference when withHostSubnet shape is used', async () => {
    const original = [{ cidr: '10.0.0.0/24' as string }];
    const onSubnetsChange = jest.fn();

    render(
      <UDNSubnets
        description="desc"
        onSubnetsChange={onSubnetsChange}
        subnets={original as never}
        title="Subnets"
        withHostSubnet
      />,
    );

    const input = screen.getByLabelText('CIDR');
    await userEvent.clear(input);
    await userEvent.type(input, '10.1.0.0/24');

    expect(onSubnetsChange).toHaveBeenCalled();
    const lastCall = onSubnetsChange.mock.calls.at(-1)[0] as unknown[];
    expect(lastCall).not.toBe(original);
  });
});

import { fireEvent, render, screen } from '@testing-library/react-native';

import { SectionHeader } from '../../src/components/SectionHeader';

describe('SectionHeader', () => {
  it('renders the action as plain text when it has no press handler', () => {
    render(<SectionHeader title="Quick Workflows" action="INSTANT ACTIONS" />);

    expect(screen.getByText('INSTANT ACTIONS')).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('renders the action as a button that calls its handler', () => {
    const onPressAction = jest.fn();
    render(<SectionHeader title="Recent Materials" action="View All" onPressAction={onPressAction} />);

    fireEvent.press(screen.getByRole('button', { name: 'View All' }));
    expect(onPressAction).toHaveBeenCalledTimes(1);
  });
});

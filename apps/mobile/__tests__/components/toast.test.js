import { act, create } from 'react-test-renderer';
import { ToastProvider, useToast } from '../../src/components/Toast';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('../../src/theme/ThemeProvider', () => {
  const { palettes } = require('../../src/theme/colors');
  return {
    useTheme: () => ({
      scheme: 'light',
      colors: palettes.light,
      shadows: { card: {} },
      fontFamilies: {},
      radii: {},
    }),
  };
});
jest.mock('../../src/components/Text', () => {
  const { Text } = require('react-native');
  return { Text };
});

let api;
function Probe() {
  api = useToast();
  return null;
}

function texts(renderer) {
  return renderer.root
    .findAll((node) => typeof node.type === 'string' && node.type === 'Text')
    .map((node) => node.props.children)
    .flat();
}

describe('Toast system', () => {
  let renderer;
  beforeEach(() => {
    jest.useFakeTimers();
    act(() => {
      renderer = create(
        <ToastProvider>
          <Probe />
        </ToastProvider>,
      );
    });
  });
  afterEach(() => {
    act(() => renderer.unmount());
    jest.useRealTimers();
  });

  it('shows a toast and auto-dismisses it', () => {
    act(() => api.showToast({ tone: 'success', title: 'Saved' }));
    expect(texts(renderer)).toContain('Saved');
    act(() => jest.advanceTimersByTime(3000));
    expect(texts(renderer)).not.toContain('Saved');
  });

  it('does not stack the same message twice', () => {
    act(() => {
      api.showToast({ tone: 'error', title: 'Library not refreshed', message: 'Offline' });
      api.showToast({ tone: 'error', title: 'Library not refreshed', message: 'Offline' });
    });
    expect(texts(renderer).filter((t) => t === 'Library not refreshed')).toHaveLength(1);
    act(() => jest.advanceTimersByTime(6000));
    expect(texts(renderer)).not.toContain('Library not refreshed');
  });

  it('queues a second toast and lets an error jump ahead of a success', () => {
    act(() => {
      api.showToast({ tone: 'success', title: 'First' });
      api.showToast({ tone: 'info', title: 'Second' });
    });
    expect(texts(renderer)).toContain('First');
    expect(texts(renderer)).not.toContain('Second');
    act(() => api.showToast({ tone: 'error', title: 'Boom' }));
    expect(texts(renderer)).toContain('Boom');
    expect(texts(renderer)).not.toContain('First');
  });

  it('ignores a toast with no title', () => {
    act(() => api.showToast({ tone: 'info' }));
    expect(texts(renderer)).toEqual([]);
  });
});

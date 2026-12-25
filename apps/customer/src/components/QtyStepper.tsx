/** Quantity stepper: − qty + pill used in cart rows. */
import { View } from 'react-native';
import { IconButton, useTheme } from 'react-native-paper';
import { AppText } from './AppText';

interface Props {
  quantity: number;
  onChange: (delta: number) => void;
  small?: boolean;
}

export function QtyStepper({ quantity, onChange, small = false }: Props) {
  const theme = useTheme();
  const size = small ? 36 : 42;
  return (
    <View

      style={{
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.primaryContainer,
      borderRadius: 999,
      padding: 2,
      }}
    >
      <IconButton
        icon="minus"
        size={18}
        hitSlop={4}
        onPress={() => onChange(-1)}
        style={{ margin: 0, width: size, height: size }}
        accessibilityLabel="Decrease quantity"
      />
      <AppText accessibilityLiveRegion="polite" accessibilityLabel={"Quantity " + quantity} variant="bodyBold" style={{ paddingHorizontal: 8, minWidth: 28, textAlign: 'center' }}>
        {quantity}
      </AppText>
      <IconButton
        icon="plus"
        size={18}
        hitSlop={4}
        onPress={() => onChange(1)}
        style={{ margin: 0, width: size, height: size }}
        accessibilityLabel="Increase quantity"
      />
    </View>
  );
}

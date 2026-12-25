/** Text input primitive: Paper outlined field with label + error support. */
import { useState } from 'react';
import { View } from 'react-native';
import { HelperText, TextInput as PaperInput, useTheme } from 'react-native-paper';
import type { StyleProp, ViewStyle } from 'react-native';

interface Props {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  secure?: boolean;
  keyboardType?: 'default' | 'email-address' | 'phone-pad' | 'numeric' | 'number-pad';
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters';
  multiline?: boolean;
  lines?: number;
  error?: string;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  /** Shows an eye toggle for password fields. */
  secureToggle?: boolean;
}

export function AppTextField({
  label,
  value,
  onChangeText,
  placeholder,
  secure = false,
  keyboardType = 'default',
  autoCapitalize = 'sentences',
  multiline = false,
  lines,
  error,
  disabled = false,
  style,
  secureToggle = false,
}: Props) {
  const [hidden, setHidden] = useState(secure);
  const theme = useTheme();
  return (
    <View style={[{ marginBottom: 14 }, style]}>
    <PaperInput
      label={label}
      value={value == null ? '' : String(value)}
      autoCorrect={!secure && keyboardType === 'default'}
      activeOutlineColor={theme.dark ? '#FFD65A' : '#815100'}
      outlineColor={theme.dark ? '#626B75' : '#B8C1CA'}
      outlineStyle={{ borderRadius: 12 }}
      onChangeText={onChangeText}
      placeholder={placeholder}
      secureTextEntry={secureToggle ? hidden : secure}
      keyboardType={keyboardType}
      autoCapitalize={secure || keyboardType === 'email-address' ? 'none' : autoCapitalize}
      multiline={multiline}
      numberOfLines={lines}
      error={!!error}
      disabled={disabled}
      mode="outlined"
      style={{ backgroundColor: theme.colors.surface }}
      accessibilityLabel={label}
      right={secureToggle ? <PaperInput.Icon icon={hidden ? 'eye' : 'eye-off'} onPress={() => setHidden((h) => !h)} accessibilityLabel={hidden ? 'Show password' : 'Hide password'} /> : undefined}
    />
    {!!error && <HelperText type="error" accessibilityRole="alert">{error}</HelperText>}
    </View>
  );
}

import React from 'react';
import {
  TouchableOpacity,
  Text,
  StyleSheet,
  ActivityIndicator,
  ViewStyle,
  TextStyle,
  StyleProp,
  Platform,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { BorderRadius, Spacing, useThemeColors } from '../constants/theme';

export interface ButtonProps {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'outline' | 'danger' | 'ghost';
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  loading?: boolean;
  icon?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  hapticFeedback?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  title,
  onPress,
  variant = 'primary',
  size = 'md',
  disabled = false,
  loading = false,
  icon,
  style,
  textStyle,
  hapticFeedback = true,
}) => {
  const colors = useThemeColors();

  const handlePress = () => {
    if (disabled || loading) return;
    if (hapticFeedback && Platform.OS !== 'web') {
      try {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
      } catch {}
    }
    onPress();
  };

  const getContainerStyles = (): ViewStyle => {
    let bg = colors.primary;
    let border = colors.primary;

    switch (variant) {
      case 'secondary':
        bg = colors.elevated;
        border = colors.borderLight;
        break;
      case 'outline':
        bg = 'transparent';
        border = colors.primary;
        break;
      case 'danger':
        bg = colors.danger;
        border = colors.danger;
        break;
      case 'ghost':
        bg = 'transparent';
        border = 'transparent';
        break;
      case 'primary':
      default:
        bg = colors.primary;
        border = colors.primary;
        break;
    }

    let paddingVertical = Spacing.sm + 4;
    let paddingHorizontal = Spacing.md;

    if (size === 'sm') {
      paddingVertical = Spacing.xs + 2;
      paddingHorizontal = Spacing.sm + 2;
    } else if (size === 'lg') {
      paddingVertical = Spacing.md;
      paddingHorizontal = Spacing.lg;
    }

    return {
      backgroundColor: disabled ? colors.surfaceHighlight : bg,
      borderColor: disabled ? colors.border : border,
      borderWidth: variant === 'outline' || variant === 'secondary' ? 1 : 0,
      paddingVertical,
      paddingHorizontal,
      opacity: disabled ? 0.5 : 1,
    };
  };

  const getTextStyles = (): TextStyle => {
    let color = colors.textInverse;

    switch (variant) {
      case 'secondary':
        color = colors.text;
        break;
      case 'outline':
      case 'ghost':
        color = colors.primary;
        break;
      case 'danger':
        color = '#FFFFFF';
        break;
      case 'primary':
      default:
        color = '#101214';
        break;
    }

    return {
      color: disabled ? colors.textMuted : color,
      fontSize: size === 'sm' ? 12 : size === 'lg' ? 16 : 14,
      fontWeight: '600',
      letterSpacing: 0.3,
    };
  };

  return (
    <TouchableOpacity
      style={[styles.base, getContainerStyles(), style]}
      onPress={handlePress}
      disabled={disabled || loading}
      activeOpacity={0.7}
    >
      {loading ? (
        <ActivityIndicator
          size="small"
          color={variant === 'primary' ? '#101214' : colors.primary}
        />
      ) : (
        <>
          {icon}
          <Text style={[getTextStyles(), icon ? { marginLeft: 8 } : null, textStyle]}>
            {title}
          </Text>
        </>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  base: {
    borderRadius: BorderRadius.md,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { BorderRadius, useThemeColors } from '../constants/theme';

export interface BadgeProps {
  label: string;
  variant?: 'gold' | 'silver' | 'bronze' | 'copper' | 'nickel' | 'default' | 'success' | 'warning' | 'danger' | 'info';
  size?: 'sm' | 'md';
  style?: StyleProp<ViewStyle>;
}

export const Badge: React.FC<BadgeProps> = ({
  label,
  variant = 'default',
  size = 'md',
  style,
}) => {
  const colors = useThemeColors();

  const getColors = () => {
    switch (variant) {
      case 'gold':
        return { bg: colors.primaryMuted, border: colors.primary, text: colors.primary };
      case 'silver':
        return { bg: `${colors.silver}22`, border: colors.silver, text: colors.silver };
      case 'bronze':
        return { bg: `${colors.bronze}22`, border: colors.bronze, text: colors.bronze };
      case 'copper':
        return { bg: `${colors.copper}22`, border: colors.copper, text: colors.copper };
      case 'nickel':
        return { bg: `${colors.nickel}22`, border: colors.nickel, text: colors.nickel };
      case 'success':
        return { bg: colors.successMuted, border: colors.success, text: colors.success };
      case 'warning':
        return { bg: colors.warningMuted, border: colors.warning, text: colors.warning };
      case 'danger':
        return { bg: colors.dangerMuted, border: colors.danger, text: colors.danger };
      case 'info':
        return { bg: colors.infoMuted, border: colors.info, text: colors.info };
      default:
        return { bg: colors.elevated, border: colors.border, text: colors.textSecondary };
    }
  };

  const palette = getColors();
  const isSm = size === 'sm';

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
          paddingVertical: isSm ? 2 : 4,
          paddingHorizontal: isSm ? 7 : 10,
        },
        style,
      ]}
    >
      <Text
        style={[
          styles.text,
          {
            color: palette.text,
            fontSize: isSm ? 10 : 12,
          },
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.full,
    borderWidth: 1,
    alignSelf: 'flex-start',
    justifyContent: 'center',
    alignItems: 'center',
  },
  text: {
    fontWeight: '600',
    letterSpacing: 0.3,
  },
});

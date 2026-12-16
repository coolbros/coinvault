import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { BorderRadius, Spacing, Typography, useThemeColors } from '../constants/theme';
import { Card } from './Card';

export interface StatCardProps {
  label: string;
  value: string | number;
  subtitle?: string;
  icon?: React.ReactNode;
  accentColor?: string;
  style?: StyleProp<ViewStyle>;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon,
  accentColor,
  style,
}) => {
  const colors = useThemeColors();

  return (
    <Card style={[styles.container, style]} variant="surface">
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: colors.textSecondary }]} numberOfLines={1}>
          {label}
        </Text>
        {icon && (
          <View
            style={[
              styles.iconWrapper,
              {
                backgroundColor: accentColor ? `${accentColor}1A` : colors.elevated,
                borderColor: accentColor ? `${accentColor}44` : colors.border,
              },
            ]}
          >
            {icon}
          </View>
        )}
      </View>

      <Text
        style={[
          styles.value,
          { color: accentColor || colors.primary },
        ]}
        numberOfLines={1}
        adjustsFontSizeToFit
      >
        {value}
      </Text>

      {subtitle ? (
        <Text style={[styles.subtitle, { color: colors.textMuted }]} numberOfLines={1}>
          {subtitle}
        </Text>
      ) : null}
    </Card>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: Spacing.md,
    minWidth: 140,
    flex: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.xs,
  },
  label: {
    ...Typography.caption,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    fontWeight: '600',
    flex: 1,
  },
  iconWrapper: {
    width: 28,
    height: 28,
    borderRadius: BorderRadius.sm,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
  },
  value: {
    ...Typography.header,
    fontWeight: '700',
    marginVertical: 2,
  },
  subtitle: {
    ...Typography.micro,
    marginTop: 2,
  },
});

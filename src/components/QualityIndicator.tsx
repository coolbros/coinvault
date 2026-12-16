import React from 'react';
import { View, Text, StyleSheet, ViewStyle, StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Spacing, Typography, useThemeColors } from '../constants/theme';

export interface QualityAssessment {
  blurScore: number;
  lightingScore: number;
  framingScore: number;
  isAcceptable: boolean;
  issues: string[];
}

export interface QualityIndicatorProps {
  assessment: QualityAssessment | null;
  label?: string;
  style?: StyleProp<ViewStyle>;
}

export const QualityIndicator: React.FC<QualityIndicatorProps> = ({
  assessment,
  label,
  style,
}) => {
  const colors = useThemeColors();
  if (!assessment) return null;

  const isGood = assessment.isAcceptable && assessment.issues.length === 0;
  const accent = isGood ? colors.success : colors.warning;
  const bg = isGood ? colors.successMuted : colors.warningMuted;

  return (
    <View
      style={[
        styles.container,
        {
          borderColor: accent,
          backgroundColor: bg,
        },
        style,
      ]}
    >
      <View style={styles.headerRow}>
        <Ionicons
          name={isGood ? 'checkmark-circle' : 'alert-circle'}
          size={18}
          color={accent}
          style={styles.icon}
        />
        <Text style={[styles.title, { color: accent }]}>
          {label ? `${label}: ` : ''}
          {isGood ? 'Optimal Photo Quality' : 'Photo Quality Notice'}
        </Text>
      </View>

      {assessment.issues.length > 0 ? (
        <View style={styles.issuesList}>
          {assessment.issues.map((issue, idx) => (
            <View key={idx} style={styles.issueItem}>
              <Text style={[styles.bullet, { color: colors.warning }]}>•</Text>
              <Text style={[styles.issueText, { color: colors.textSecondary }]}>{issue}</Text>
            </View>
          ))}
        </View>
      ) : null}

      <View style={[styles.metricsRow, { borderTopColor: colors.border }]}>
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Focus</Text>
          <Text style={[styles.metricValue, { color: colors.text }]}>
            {Math.round(assessment.blurScore * 100)}%
          </Text>
        </View>
        <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Lighting</Text>
          <Text style={[styles.metricValue, { color: colors.text }]}>
            {Math.round(assessment.lightingScore * 100)}%
          </Text>
        </View>
        <View style={[styles.metricDivider, { backgroundColor: colors.border }]} />
        <View style={styles.metric}>
          <Text style={[styles.metricLabel, { color: colors.textMuted }]}>Framing</Text>
          <Text style={[styles.metricValue, { color: colors.text }]}>
            {Math.round(assessment.framingScore * 100)}%
          </Text>
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.sm + 4,
    marginVertical: Spacing.xs,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  icon: {
    marginRight: Spacing.xs,
  },
  title: {
    ...Typography.caption,
    fontWeight: '700',
  },
  issuesList: {
    marginTop: Spacing.xs,
    paddingLeft: Spacing.xs,
  },
  issueItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginVertical: 1,
  },
  bullet: {
    marginRight: 6,
    fontSize: 12,
  },
  issueText: {
    ...Typography.caption,
    flex: 1,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    marginTop: Spacing.sm,
    paddingTop: Spacing.xs,
    borderTopWidth: 0.5,
  },
  metric: {
    alignItems: 'center',
  },
  metricLabel: {
    ...Typography.micro,
    textTransform: 'uppercase',
  },
  metricValue: {
    ...Typography.caption,
    fontWeight: '700',
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 16,
  },
});

import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { BorderRadius, Spacing, Typography, useThemeColors } from '../constants/theme';
import { useSettingsStore } from '../stores/settingsStore';

const SHELDON_PRESETS = [
  'G4', 'VG8', 'F12', 'VF20', 'VF30', 'XF40', 'XF45',
  'AU50', 'AU55', 'AU58', 'MS60', 'MS63', 'MS65', 'MS68', 'PF65',
];

const EUROPEAN_PRESETS = ['G', 'VG', 'F', 'VF', 'EF / XF', 'AU', 'UNC', 'FDC'];
const ADJECTIVAL_PRESETS = ['Good', 'Very Good', 'Fine', 'Very Fine', 'Extremely Fine', 'About Uncirculated', 'Uncirculated'];

export interface GradePickerProps {
  value: string;
  onChange: (grade: string) => void;
  label?: string;
}

export const GradePicker: React.FC<GradePickerProps> = ({
  value,
  onChange,
  label = 'CONDITION GRADE',
}) => {
  const colors = useThemeColors();
  const defaultGradingSystem = useSettingsStore((s) => s.defaultGradingSystem);

  const presets =
    defaultGradingSystem === 'european'
      ? EUROPEAN_PRESETS
      : defaultGradingSystem === 'adjectival'
      ? ADJECTIVAL_PRESETS
      : SHELDON_PRESETS;

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipsRow}
      >
        {presets.map((preset) => {
          const isSelected = value.trim().toUpperCase() === preset.toUpperCase();
          return (
            <TouchableOpacity
              key={preset}
              style={[
                styles.chip,
                {
                  backgroundColor: isSelected ? colors.primary : colors.elevated,
                  borderColor: isSelected ? colors.primary : colors.border,
                },
              ]}
              onPress={() => onChange(preset)}
            >
              <Text
                style={[
                  styles.chipText,
                  { color: isSelected ? '#101214' : colors.textSecondary },
                ]}
              >
                {preset}
              </Text>
            </TouchableOpacity>
          );
        })}
      </ScrollView>
      <TextInput
        style={[
          styles.input,
          {
            backgroundColor: colors.elevated,
            borderColor: colors.border,
            color: colors.text,
          },
        ]}
        value={value}
        onChangeText={onChange}
        placeholder="Or enter custom grade (e.g. AU55, MS64+, VF Details)"
        placeholderTextColor={colors.textMuted}
        autoCapitalize="characters"
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.sm,
  },
  label: {
    ...Typography.micro,
    letterSpacing: 0.6,
    marginBottom: 6,
  },
  chipsRow: {
    gap: 6,
    paddingBottom: Spacing.xs + 2,
  },
  chip: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
  },
  input: {
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    fontSize: 14,
  },
});

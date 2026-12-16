import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Pressable,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Spacing, Typography, useThemeColors } from '../constants/theme';

export interface ModalAction {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger' | 'cancel';
  icon?: keyof typeof Ionicons.glyphMap;
}

export interface ActionModalProps {
  visible: boolean;
  title: string;
  message?: string;
  actions: ModalAction[];
  onClose: () => void;
}

export const ActionModal: React.FC<ActionModalProps> = ({
  visible,
  title,
  message,
  actions,
  onClose,
}) => {
  const colors = useThemeColors();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable
          style={[
            styles.dialog,
            {
              backgroundColor: colors.surface,
              borderColor: colors.borderLight,
            },
          ]}
          onPress={(e) => e.stopPropagation()}
        >
          <Text style={[styles.title, { color: colors.text }]}>{title}</Text>
          {message ? (
            <Text style={[styles.message, { color: colors.textSecondary }]}>{message}</Text>
          ) : null}

          <View style={styles.actionsCol}>
            {actions.map((action, idx) => {
              const isPrimary = action.variant === 'primary';
              const isDanger = action.variant === 'danger';
              const isCancel = action.variant === 'cancel';

              const bg = isPrimary
                ? colors.primary
                : isDanger
                ? colors.danger
                : isCancel
                ? 'transparent'
                : colors.elevated;
              const textColor = isPrimary
                ? '#101214'
                : isDanger
                ? '#FFFFFF'
                : isCancel
                ? colors.textSecondary
                : colors.text;
              const borderColor = isCancel ? colors.border : 'transparent';

              return (
                <TouchableOpacity
                  key={idx}
                  style={[
                    styles.actionBtn,
                    {
                      backgroundColor: bg,
                      borderColor,
                      borderWidth: isCancel ? 1 : 0,
                    },
                  ]}
                  activeOpacity={0.75}
                  onPress={() => {
                    onClose();
                    action.onPress();
                  }}
                >
                  {action.icon ? (
                    <Ionicons
                      name={action.icon}
                      size={18}
                      color={textColor}
                      style={{ marginRight: 8 }}
                    />
                  ) : null}
                  <Text style={[styles.actionText, { color: textColor }]}>
                    {action.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Pressable>
      </Pressable>
    </Modal>
  );
};

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  dialog: {
    width: '100%',
    maxWidth: 400,
    borderRadius: BorderRadius.lg,
    borderWidth: 1,
    padding: Spacing.lg,
  },
  title: {
    ...Typography.title,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },
  message: {
    ...Typography.body,
    lineHeight: 20,
    marginBottom: Spacing.md,
  },
  actionsCol: {
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.sm + 4,
    paddingHorizontal: Spacing.md,
    borderRadius: BorderRadius.md,
  },
  actionText: {
    fontSize: 14,
    fontWeight: '700',
  },
});

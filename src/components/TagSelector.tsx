import React, { useState } from 'react';
import { View, Text, TouchableOpacity, TextInput, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BorderRadius, Spacing, Typography, useThemeColors } from '../constants/theme';
import { Tag } from '../db/schema';

const TAG_PALETTE = ['#C5A15A', '#4E9F6E', '#4A88BA', '#D48A37', '#9B59B6', '#C0C0C0'];

export interface TagSelectorProps {
  availableTags: Tag[];
  selectedTagIds: string[];
  onToggleTag: (tagId: string) => void;
  onCreateTag?: (name: string, color: string) => Tag | void;
  label?: string;
}

export const TagSelector: React.FC<TagSelectorProps> = ({
  availableTags,
  selectedTagIds,
  onToggleTag,
  onCreateTag,
  label = 'COLLECTION TAGS',
}) => {
  const colors = useThemeColors();
  const [isAdding, setIsAdding] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  const handleCreate = () => {
    const trimmed = newTagName.trim();
    if (!trimmed || !onCreateTag) return;
    const color = TAG_PALETTE[availableTags.length % TAG_PALETTE.length];
    const created = onCreateTag(trimmed, color);
    if (created && 'id' in created && !selectedTagIds.includes(created.id)) {
      onToggleTag(created.id);
    }
    setNewTagName('');
    setIsAdding(false);
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerRow}>
        <Text style={[styles.label, { color: colors.textMuted }]}>{label}</Text>
        {onCreateTag && (
          <TouchableOpacity onPress={() => setIsAdding((v) => !v)}>
            <Text style={[styles.addLink, { color: colors.primary }]}>
              {isAdding ? 'Cancel' : '+ New Tag'}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {isAdding && (
        <View style={styles.newTagRow}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.elevated,
                borderColor: colors.border,
                color: colors.text,
              },
            ]}
            value={newTagName}
            onChangeText={setNewTagName}
            placeholder="Tag name (e.g. Proof, Mint Error, Inherited)"
            placeholderTextColor={colors.textMuted}
            onSubmitEditing={handleCreate}
          />
          <TouchableOpacity
            style={[styles.createBtn, { backgroundColor: colors.primary }]}
            onPress={handleCreate}
          >
            <Ionicons name="checkmark" size={18} color="#101214" />
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.tagsWrap}>
        {availableTags.map((tag) => {
          const isSelected = selectedTagIds.includes(tag.id);
          return (
            <TouchableOpacity
              key={tag.id}
              style={[
                styles.tagChip,
                {
                  backgroundColor: isSelected ? `${tag.color}2A` : colors.elevated,
                  borderColor: isSelected ? tag.color : colors.border,
                },
              ]}
              onPress={() => onToggleTag(tag.id)}
            >
              <View style={[styles.dot, { backgroundColor: tag.color }]} />
              <Text
                style={[
                  styles.tagText,
                  { color: isSelected ? colors.text : colors.textSecondary },
                ]}
              >
                {tag.name}
              </Text>
              {isSelected && (
                <Ionicons name="checkmark-circle" size={14} color={tag.color} style={{ marginLeft: 4 }} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  label: {
    ...Typography.micro,
    letterSpacing: 0.6,
  },
  addLink: {
    ...Typography.micro,
    fontWeight: '700',
  },
  newTagRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: Spacing.sm,
  },
  input: {
    flex: 1,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    fontSize: 13,
  },
  createBtn: {
    width: 36,
    height: 36,
    borderRadius: BorderRadius.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  tagsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tagChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    marginRight: 6,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '600',
  },
});

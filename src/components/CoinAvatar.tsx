import React, { useState } from 'react';
import { View, Image, Text, StyleSheet, TouchableOpacity, ViewStyle, StyleProp } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useThemeColors } from '../constants/theme';

export interface CoinAvatarProps {
  obverseUri?: string | null;
  reverseUri?: string | null;
  metal?: string | null;
  denomination?: string | null;
  year?: number | null;
  size?: number;
  allowToggleSide?: boolean;
  style?: StyleProp<ViewStyle>;
}

export const CoinAvatar: React.FC<CoinAvatarProps> = ({
  obverseUri,
  reverseUri,
  metal,
  denomination,
  year,
  size = 72,
  allowToggleSide = true,
  style,
}) => {
  const colors = useThemeColors();
  const [showReverse, setShowReverse] = useState(false);

  const activeUri = showReverse ? reverseUri || obverseUri : obverseUri || reverseUri;
  const canToggle = allowToggleSide && !!obverseUri && !!reverseUri;

  const getMetalTheme = () => {
    const m = (metal || '').toLowerCase();
    if (m.includes('gold')) {
      return { border: colors.gold, bg: `${colors.gold}1A` };
    }
    if (m.includes('silver')) {
      return { border: colors.silver, bg: `${colors.silver}1A` };
    }
    if (m.includes('bronze')) {
      return { border: colors.bronze, bg: `${colors.bronze}1A` };
    }
    if (m.includes('copper')) {
      return { border: colors.copper, bg: `${colors.copper}1A` };
    }
    return { border: colors.primaryDark, bg: colors.elevated };
  };

  const theme = getMetalTheme();

  const containerStyle = {
    width: size,
    height: size,
    borderRadius: size / 2,
    borderWidth: 2,
    borderColor: theme.border,
    backgroundColor: theme.bg,
  };

  return (
    <TouchableOpacity
      activeOpacity={canToggle ? 0.75 : 1}
      onPress={() => {
        if (canToggle) setShowReverse((prev) => !prev);
      }}
      disabled={!canToggle}
      style={[styles.container, containerStyle, style]}
    >
      {activeUri ? (
        <Image
          source={{ uri: activeUri }}
          style={{
            width: size - 6,
            height: size - 6,
            borderRadius: (size - 6) / 2,
          }}
          resizeMode="cover"
        />
      ) : (
        <View style={[styles.placeholder, { borderRadius: (size - 6) / 2 }]}>
          <Ionicons name="disc-outline" size={size * 0.42} color={theme.border} />
          {denomination ? (
            <Text
              style={[
                styles.denomText,
                { color: colors.text, fontSize: Math.max(9, Math.floor(size * 0.14)) },
              ]}
              numberOfLines={1}
            >
              {denomination}
            </Text>
          ) : null}
          {year ? (
            <Text
              style={[
                styles.yearText,
                { color: colors.textSecondary, fontSize: Math.max(8, Math.floor(size * 0.12)) },
              ]}
              numberOfLines={1}
            >
              {year > 0 ? year : `${Math.abs(year)} BCE`}
            </Text>
          ) : null}
        </View>
      )}

      {canToggle && (
        <View style={[styles.sideBadge, { borderColor: colors.primary }]}>
          <Text style={[styles.sideBadgeText, { color: colors.primaryLight }]}>
            {showReverse ? 'REV' : 'OBV'}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    overflow: 'hidden',
    position: 'relative',
  },
  placeholder: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 2,
  },
  denomText: {
    fontWeight: '700',
    marginTop: 1,
  },
  yearText: {
    fontWeight: '500',
  },
  sideBadge: {
    position: 'absolute',
    bottom: 2,
    backgroundColor: '#000000AA',
    paddingHorizontal: 4,
    paddingVertical: 1,
    borderRadius: 4,
    borderWidth: 0.5,
  },
  sideBadgeText: {
    fontSize: 8,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
});

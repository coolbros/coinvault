import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, ActivityIndicator, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { initializeDatabase } from '../src/db/client';
import { Colors, Spacing, Typography, useThemeColors } from '../src/constants/theme';
import { useSettingsStore } from '../src/stores/settingsStore';
import { useCollectionStore } from '../src/stores/collectionStore';
import { ErrorBoundary } from '../src/components/ErrorBoundary';
import { Button } from '../src/components/Button';

export default function RootLayout() {
  const [isReady, setIsReady] = useState(false);
  const [initError, setInitError] = useState<string | null>(null);
  const themeMode = useSettingsStore((s) => s.themeMode);
  const colors = useThemeColors();
  const loadSpecimens = useCollectionStore((s) => s.loadSpecimens);
  const loadTags = useCollectionStore((s) => s.loadTags);

  const bootApp = useCallback(() => {
    setInitError(null);
    setIsReady(false);
    try {
      initializeDatabase();
      useSettingsStore.getState().loadPersistedSettings();
      loadSpecimens();
      loadTags();
      useSettingsStore.getState().loadSecureSettings();
      setIsReady(true);
    } catch (err: any) {
      console.error('Failed to initialize database:', err);
      setInitError(err?.message || 'Could not initialize local SQLite vault.');
      setIsReady(true);
    }
  }, [loadSpecimens, loadTags]);

  useEffect(() => {
    bootApp();
  }, [bootApp]);

  if (!isReady) {
    return (
      <View style={[styles.loadingContainer, { backgroundColor: colors.background }]}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={[styles.loadingText, { color: colors.primaryLight }]}>Loading CoinVault...</Text>
      </View>
    );
  }

  if (initError) {
    return (
      <SafeAreaProvider>
        <StatusBar style={themeMode === 'light' ? 'dark' : 'light'} />
        <View style={[styles.loadingContainer, { backgroundColor: colors.background, padding: Spacing.xl }]}>
          <Ionicons name="alert-circle-outline" size={56} color={colors.danger} />
          <Text style={[styles.errorTitle, { color: colors.text }]}>Vault Initialization Failed</Text>
          <Text style={[styles.errorDesc, { color: colors.textSecondary }]}>{initError}</Text>
          <Button title="Retry Initialization" onPress={bootApp} style={{ marginTop: Spacing.lg }} />
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar style={themeMode === 'light' ? 'dark' : 'light'} />
      <ErrorBoundary onReset={bootApp}>
        <Stack
          screenOptions={{
            headerStyle: {
              backgroundColor: colors.surface,
            },
            headerTintColor: colors.text,
            headerTitleStyle: {
              fontWeight: '700',
              color: colors.primary,
            },
            contentStyle: {
              backgroundColor: colors.background,
            },
          }}
        >
          <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
          <Stack.Screen
            name="specimen/[id]"
            options={{
              title: 'Specimen Details',
              headerBackTitle: 'Back',
            }}
          />
          <Stack.Screen
            name="specimen/new"
            options={{
              title: 'Add Specimen',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="specimen/edit/[id]"
            options={{
              title: 'Edit Specimen',
              presentation: 'modal',
            }}
          />
          <Stack.Screen
            name="coin-type/[id]"
            options={{
              title: 'Coin Type Details',
              headerBackTitle: 'Discover',
            }}
          />
          <Stack.Screen
            name="scan/confirm"
            options={{
              title: 'Review Attribution',
              headerBackVisible: false,
            }}
          />
          <Stack.Screen
            name="analytics"
            options={{
              title: 'Collection Analytics',
              headerBackTitle: 'Home',
            }}
          />
        </Stack>
      </ErrorBoundary>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: Colors.dark.background,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 16,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.5,
  },
  errorTitle: {
    ...Typography.title,
    marginTop: Spacing.md,
    textAlign: 'center',
  },
  errorDesc: {
    ...Typography.body,
    marginTop: Spacing.xs,
    textAlign: 'center',
    maxWidth: 320,
  },
});

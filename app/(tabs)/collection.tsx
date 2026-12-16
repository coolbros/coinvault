import React, { useState, useEffect, useCallback, memo, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  Modal,
  ScrollView,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Spacing, Typography, BorderRadius, ThemeColors, useThemeColors } from '../../src/constants/theme';
import { useCollectionStore } from '../../src/stores/collectionStore';
import { useSettingsStore } from '../../src/stores/settingsStore';
import { SearchBar } from '../../src/components/SearchBar';
import { CoinAvatar } from '../../src/components/CoinAvatar';
import { Badge } from '../../src/components/Badge';
import { Button } from '../../src/components/Button';
import { ActionModal } from '../../src/components/ActionModal';
import { Specimen } from '../../src/db/schema';
import { specimenRepository } from '../../src/db/repositories/specimenRepository';

const GridCoinCard = memo(function GridCoinCard({
  item,
  isSelected,
  isMultiSelectMode,
  colors,
  formatPrice,
  onPress,
  onLongPress,
  onToggleFavorite,
}: {
  item: Specimen;
  isSelected: boolean;
  isMultiSelectMode: boolean;
  colors: ThemeColors;
  formatPrice: (amount: number | null | undefined, sourceCurrency?: string) => string;
  onPress: () => void;
  onLongPress: () => void;
  onToggleFavorite: () => void;
}) {
  const ct = item.coin_type;
  const val = item.latest_valuation;
  const valMidpoint = val ? (val.estimated_value_min + val.estimated_value_max) / 2 : null;

  return (
    <TouchableOpacity
      style={[
        styles.gridCard,
        {
          backgroundColor: isSelected ? colors.primaryMuted : colors.surface,
          borderColor: isSelected ? colors.primary : colors.border,
        },
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.8}
    >
      {isMultiSelectMode && (
        <View style={styles.checkboxContainer}>
          <Ionicons
            name={isSelected ? 'checkbox' : 'square-outline'}
            size={20}
            color={isSelected ? colors.primary : colors.textMuted}
          />
        </View>
      )}

      <TouchableOpacity
        style={styles.favIconWrapper}
        onPress={onToggleFavorite}
        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
      >
        <Ionicons
          name={item.is_favorite === 1 ? 'heart' : 'heart-outline'}
          size={18}
          color={item.is_favorite === 1 ? '#E74C3C' : colors.textMuted}
        />
      </TouchableOpacity>

      <CoinAvatar
        obverseUri={item.obverse_image_path}
        reverseUri={item.reverse_image_path}
        metal={ct?.metal}
        denomination={ct?.denomination}
        year={ct?.year_start}
        size={76}
        style={styles.avatarMargin}
      />

      <Text style={[styles.gridDenom, { color: colors.text }]} numberOfLines={1}>
        {ct?.denomination || 'Coin Specimen'}
      </Text>
      <Text style={[styles.gridCountry, { color: colors.textSecondary }]} numberOfLines={1}>
        {ct?.country || 'Unknown'}{' '}
        {ct?.year_start
          ? `• ${ct.year_start > 0 ? ct.year_start : `${Math.abs(ct.year_start)} BCE`}`
          : ''}
      </Text>

      <View style={styles.gridBadgeRow}>
        {item.user_grade ? (
          <Badge label={item.user_grade} variant="success" size="sm" />
        ) : null}
        {ct?.metal ? (
          <Badge
            label={ct.metal.split(' ')[0]}
            variant={
              ct.metal.toLowerCase().includes('gold')
                ? 'gold'
                : ct.metal.toLowerCase().includes('silver')
                ? 'silver'
                : 'default'
            }
            size="sm"
          />
        ) : null}
      </View>

      <Text style={[styles.gridValuation, { color: colors.primary }]}>
        {valMidpoint !== null
          ? formatPrice(valMidpoint, val?.currency)
          : item.acquisition_price !== null
          ? formatPrice(item.acquisition_price, item.acquisition_currency)
          : '—'}
      </Text>
    </TouchableOpacity>
  );
});

const ListCoinCard = memo(function ListCoinCard({
  item,
  isSelected,
  isMultiSelectMode,
  colors,
  formatPrice,
  onPress,
  onLongPress,
  onToggleFavorite,
}: {
  item: Specimen;
  isSelected: boolean;
  isMultiSelectMode: boolean;
  colors: ThemeColors;
  formatPrice: (amount: number | null | undefined, sourceCurrency?: string) => string;
  onPress: () => void;
  onLongPress: () => void;
  onToggleFavorite: () => void;
}) {
  const ct = item.coin_type;
  const val = item.latest_valuation;
  const valMidpoint = val ? (val.estimated_value_min + val.estimated_value_max) / 2 : null;

  return (
    <TouchableOpacity
      style={[
        styles.listCard,
        {
          backgroundColor: isSelected ? colors.primaryMuted : colors.surface,
          borderColor: isSelected ? colors.primary : colors.border,
        },
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.8}
    >
      {isMultiSelectMode && (
        <View style={{ marginRight: 10 }}>
          <Ionicons
            name={isSelected ? 'checkbox' : 'square-outline'}
            size={22}
            color={isSelected ? colors.primary : colors.textMuted}
          />
        </View>
      )}

      <CoinAvatar
        obverseUri={item.obverse_image_path}
        reverseUri={item.reverse_image_path}
        metal={ct?.metal}
        denomination={ct?.denomination}
        year={ct?.year_start}
        size={56}
      />

      <View style={styles.listDetails}>
        <View style={styles.listHeaderRow}>
          <Text style={[styles.listTitle, { color: colors.text }]} numberOfLines={1}>
            {item.custom_name || `${ct?.country} ${ct?.denomination}`}
          </Text>
          <TouchableOpacity
            onPress={onToggleFavorite}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <Ionicons
              name={item.is_favorite === 1 ? 'heart' : 'heart-outline'}
              size={18}
              color={item.is_favorite === 1 ? '#E74C3C' : colors.textMuted}
            />
          </TouchableOpacity>
        </View>

        <Text style={[styles.listSubtitle, { color: colors.textSecondary }]} numberOfLines={1}>
          {ct?.country} •{' '}
          {ct?.year_start
            ? ct.year_start > 0
              ? ct.year_start
              : `${Math.abs(ct.year_start)} BCE`
            : 'Undated'}{' '}
          {ct?.mint ? `• ${ct.mint}` : ''}
        </Text>

        <View style={styles.listBadges}>
          {item.user_grade ? (
            <Badge label={item.user_grade} variant="success" size="sm" style={{ marginRight: 6 }} />
          ) : null}
          {ct?.metal ? (
            <Badge
              label={ct.metal.split(' ')[0]}
              variant={
                ct.metal.toLowerCase().includes('gold')
                  ? 'gold'
                  : ct.metal.toLowerCase().includes('silver')
                  ? 'silver'
                  : 'default'
              }
              size="sm"
              style={{ marginRight: 6 }}
            />
          ) : null}
          {item.tags?.slice(0, 1).map((t) => (
            <Badge key={t.id} label={t.name} variant="default" size="sm" />
          ))}
        </View>
      </View>

      <View style={styles.listPriceCol}>
        <Text style={[styles.listPriceText, { color: colors.primary }]}>
          {valMidpoint !== null
            ? formatPrice(valMidpoint, val?.currency)
            : item.acquisition_price !== null
            ? formatPrice(item.acquisition_price, item.acquisition_currency)
            : '—'}
        </Text>
        <Text style={[styles.listPriceLabel, { color: colors.textMuted }]}>
          {valMidpoint !== null ? 'EST. VALUE' : 'COST'}
        </Text>
      </View>
    </TouchableOpacity>
  );
});

export default function CollectionScreen() {
  const router = useRouter();
  const colors = useThemeColors();
  const {
    specimens,
    tags,
    isLoading,
    loadSpecimens,
    loadTags,
    searchQuery,
    setSearchQuery,
    viewMode,
    setViewMode,
    isMultiSelectMode,
    selectedSpecimenIds,
    toggleMultiSelectMode,
    toggleSelectSpecimenId,
    selectAllSpecimens,
    clearSelectedSpecimens,
    deleteSelectedSpecimens,
    toggleFavorite,
    isFavoriteFilter,
    selectedMetal,
    selectedCountry,
    selectedEra,
    selectedTagId,
    sortBy,
    sortOrder,
    setFilters,
    resetFilters,
  } = useCollectionStore();

  const formatPrice = useSettingsStore((s) => s.formatPrice);
  const [filterModalVisible, setFilterModalVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);

  useEffect(() => {
    loadSpecimens();
    loadTags();
  }, [loadSpecimens, loadTags]);

  const distinctValues = useMemo(() => specimenRepository.getDistinctFilterValues(), [specimens]);

  const hasActiveFilters = Boolean(
    selectedCountry || selectedMetal || selectedEra || selectedTagId || isFavoriteFilter
  );

  const selectedTag = useMemo(
    () => tags.find((t) => t.id === selectedTagId),
    [tags, selectedTagId]
  );

  const renderGridItem = useCallback(
    ({ item }: { item: Specimen }) => (
      <GridCoinCard
        item={item}
        isSelected={selectedSpecimenIds.includes(item.id)}
        isMultiSelectMode={isMultiSelectMode}
        colors={colors}
        formatPrice={formatPrice}
        onPress={() => {
          if (isMultiSelectMode) {
            toggleSelectSpecimenId(item.id);
          } else {
            router.push(`/specimen/${item.id}`);
          }
        }}
        onLongPress={() => {
          if (!isMultiSelectMode) {
            toggleMultiSelectMode(true);
            toggleSelectSpecimenId(item.id);
          }
        }}
        onToggleFavorite={() => toggleFavorite(item.id)}
      />
    ),
    [
      selectedSpecimenIds,
      isMultiSelectMode,
      colors,
      formatPrice,
      toggleSelectSpecimenId,
      toggleMultiSelectMode,
      toggleFavorite,
      router,
    ]
  );

  const renderListItem = useCallback(
    ({ item }: { item: Specimen }) => (
      <ListCoinCard
        item={item}
        isSelected={selectedSpecimenIds.includes(item.id)}
        isMultiSelectMode={isMultiSelectMode}
        colors={colors}
        formatPrice={formatPrice}
        onPress={() => {
          if (isMultiSelectMode) {
            toggleSelectSpecimenId(item.id);
          } else {
            router.push(`/specimen/${item.id}`);
          }
        }}
        onLongPress={() => {
          if (!isMultiSelectMode) {
            toggleMultiSelectMode(true);
            toggleSelectSpecimenId(item.id);
          }
        }}
        onToggleFavorite={() => toggleFavorite(item.id)}
      />
    ),
    [
      selectedSpecimenIds,
      isMultiSelectMode,
      colors,
      formatPrice,
      toggleSelectSpecimenId,
      toggleMultiSelectMode,
      toggleFavorite,
      router,
    ]
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Search and View Controls */}
      <View style={[styles.controlsBar, { borderBottomColor: colors.border }]}>
        <SearchBar
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search country, ruler, mint, catalog #..."
          style={{ flex: 1 }}
        />
        <TouchableOpacity
          style={[
            styles.iconBtn,
            {
              backgroundColor: colors.surface,
              borderColor: hasActiveFilters ? colors.primary : colors.border,
            },
          ]}
          onPress={() => setFilterModalVisible(true)}
        >
          <Ionicons
            name="filter"
            size={18}
            color={hasActiveFilters ? colors.primary : colors.textSecondary}
          />
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.iconBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
          onPress={() => setViewMode(viewMode === 'grid' ? 'list' : 'grid')}
        >
          <Ionicons
            name={viewMode === 'grid' ? 'list' : 'grid-outline'}
            size={18}
            color={colors.textSecondary}
          />
        </TouchableOpacity>
      </View>

      {/* Multi-Selection Control Banner */}
      {isMultiSelectMode ? (
        <View
          style={[
            styles.multiSelectBanner,
            { backgroundColor: colors.surface, borderBottomColor: colors.primaryDark },
          ]}
        >
          <Text style={[styles.selectedCountText, { color: colors.primary }]}>
            {selectedSpecimenIds.length} Selected
          </Text>
          <View style={styles.multiSelectActions}>
            <TouchableOpacity
              onPress={selectAllSpecimens}
              style={[styles.bannerBtn, { backgroundColor: colors.elevated }]}
            >
              <Text style={[styles.bannerBtnText, { color: colors.text }]}>Select All</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={clearSelectedSpecimens}
              style={[styles.bannerBtn, { backgroundColor: colors.elevated }]}
            >
              <Text style={[styles.bannerBtnText, { color: colors.text }]}>Clear</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => setDeleteConfirmVisible(true)}
              style={[styles.bannerBtn, { backgroundColor: colors.dangerMuted }]}
              disabled={selectedSpecimenIds.length === 0}
            >
              <Ionicons name="trash-outline" size={16} color={colors.danger} />
              <Text style={[styles.bannerBtnText, { color: colors.danger, marginLeft: 4 }]}>
                Delete
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => toggleMultiSelectMode(false)}
              style={[styles.bannerBtn, { backgroundColor: colors.elevated }]}
            >
              <Text style={[styles.bannerBtnText, { color: colors.text }]}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      ) : null}

      {/* Active Filter Chips */}
      {hasActiveFilters && (
        <View style={[styles.activeChipsRow, { borderBottomColor: colors.border }]}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {selectedCountry && (
              <Badge label={`Country: ${selectedCountry}`} style={styles.chip} variant="gold" />
            )}
            {selectedMetal && (
              <Badge label={`Metal: ${selectedMetal}`} style={styles.chip} variant="silver" />
            )}
            {selectedEra && (
              <Badge label={`Era: ${selectedEra}`} style={styles.chip} variant="info" />
            )}
            {selectedTag && (
              <Badge label={`Tag: ${selectedTag.name}`} style={styles.chip} variant="default" />
            )}
            {isFavoriteFilter && (
              <Badge label="Favorites Only" style={styles.chip} variant="warning" />
            )}
            <TouchableOpacity onPress={resetFilters} style={styles.clearChip}>
              <Text style={[styles.clearChipText, { color: colors.primary }]}>Clear All</Text>
            </TouchableOpacity>
          </ScrollView>
        </View>
      )}

      {/* Main Specimen List / Grid */}
      <FlatList
        data={specimens}
        key={viewMode}
        numColumns={viewMode === 'grid' ? 2 : 1}
        columnWrapperStyle={viewMode === 'grid' ? styles.gridRow : undefined}
        renderItem={viewMode === 'grid' ? renderGridItem : renderListItem}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        onRefresh={loadSpecimens}
        refreshing={isLoading}
        initialNumToRender={8}
        maxToRenderPerBatch={10}
        windowSize={7}
        removeClippedSubviews={true}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Ionicons name="albums-outline" size={56} color={colors.textMuted} />
            <Text style={[styles.emptyTitle, { color: colors.text }]}>No Specimens Found</Text>
            <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
              {searchQuery || hasActiveFilters
                ? 'Try adjusting your search criteria or clearing active filters.'
                : 'Your collection is empty. Scan physical coins or add them manually to build your inventory.'}
            </Text>
            <View style={styles.emptyButtonRow}>
              <Button
                title="Scan Coin"
                icon={<Ionicons name="scan" size={18} color="#101214" />}
                onPress={() => router.push('/(tabs)/scan')}
                style={{ marginRight: Spacing.sm }}
              />
              <Button
                title="Add Manually"
                variant="outline"
                onPress={() => router.push('/specimen/new')}
              />
            </View>
          </View>
        }
      />

      {/* Filter and Sort Modal */}
      <Modal
        visible={filterModalVisible}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setFilterModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.modalContent,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                Filter & Sort Collection
              </Text>
              <TouchableOpacity onPress={() => setFilterModalVisible(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              {/* Sort By */}
              <Text style={[styles.modalSectionTitle, { color: colors.textMuted }]}>SORT ORDER</Text>
              <View style={styles.filterOptionsGrid}>
                {[
                  { label: 'Recently Added', field: 'created_at', order: 'desc' },
                  { label: 'Oldest Added', field: 'created_at', order: 'asc' },
                  { label: 'Year (Newest)', field: 'year', order: 'desc' },
                  { label: 'Year (Oldest)', field: 'year', order: 'asc' },
                  { label: 'Estimated Value', field: 'value', order: 'desc' },
                  { label: 'Country (A-Z)', field: 'country', order: 'asc' },
                  { label: 'Denomination', field: 'denomination', order: 'asc' },
                ].map((s, idx) => {
                  const isActive = sortBy === s.field && sortOrder === s.order;
                  return (
                    <TouchableOpacity
                      key={idx}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: isActive ? colors.primaryDark : colors.elevated,
                          borderColor: isActive ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() =>
                        setFilters({ sortBy: s.field as any, sortOrder: s.order as any })
                      }
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: isActive ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Favorites Filter */}
              <Text style={[styles.modalSectionTitle, { color: colors.textMuted }]}>FAVORITES</Text>
              <TouchableOpacity
                style={[
                  styles.filterChip,
                  {
                    backgroundColor: isFavoriteFilter ? colors.primaryDark : colors.elevated,
                    borderColor: isFavoriteFilter ? colors.primary : colors.border,
                    alignSelf: 'flex-start',
                  },
                ]}
                onPress={() => setFilters({ isFavorite: !isFavoriteFilter })}
              >
                <Ionicons
                  name={isFavoriteFilter ? 'heart' : 'heart-outline'}
                  size={16}
                  color={isFavoriteFilter ? '#FFFFFF' : colors.textSecondary}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.filterChipText,
                    { color: isFavoriteFilter ? '#FFFFFF' : colors.textSecondary },
                  ]}
                >
                  Favorites Only
                </Text>
              </TouchableOpacity>

              {/* Country Filter */}
              {distinctValues.countries.length > 0 && (
                <>
                  <Text style={[styles.modalSectionTitle, { color: colors.textMuted }]}>
                    COUNTRY
                  </Text>
                  <View style={styles.filterOptionsGrid}>
                    {distinctValues.countries.map((country) => {
                      const isActive = selectedCountry === country;
                      return (
                        <TouchableOpacity
                          key={country}
                          style={[
                            styles.filterChip,
                            {
                              backgroundColor: isActive ? colors.primaryDark : colors.elevated,
                              borderColor: isActive ? colors.primary : colors.border,
                            },
                          ]}
                          onPress={() =>
                            setFilters({ country: isActive ? undefined : country })
                          }
                        >
                          <Text
                            style={[
                              styles.filterChipText,
                              { color: isActive ? '#FFFFFF' : colors.textSecondary },
                            ]}
                          >
                            {country}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}

              {/* Metal Filter */}
              <Text style={[styles.modalSectionTitle, { color: colors.textMuted }]}>
                METAL COMPOSITION
              </Text>
              <View style={styles.filterOptionsGrid}>
                {['Gold', 'Silver', 'Bronze', 'Copper', 'Nickel'].map((metal) => {
                  const isActive = selectedMetal === metal;
                  return (
                    <TouchableOpacity
                      key={metal}
                      style={[
                        styles.filterChip,
                        {
                          backgroundColor: isActive ? colors.primaryDark : colors.elevated,
                          borderColor: isActive ? colors.primary : colors.border,
                        },
                      ]}
                      onPress={() => setFilters({ metal: isActive ? undefined : metal })}
                    >
                      <Text
                        style={[
                          styles.filterChipText,
                          { color: isActive ? '#FFFFFF' : colors.textSecondary },
                        ]}
                      >
                        {metal}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              {/* Tags Filter */}
              {tags.length > 0 && (
                <>
                  <Text style={[styles.modalSectionTitle, { color: colors.textMuted }]}>TAGS</Text>
                  <View style={styles.filterOptionsGrid}>
                    {tags.map((tag) => {
                      const isActive = selectedTagId === tag.id;
                      return (
                        <TouchableOpacity
                          key={tag.id}
                          style={[
                            styles.filterChip,
                            {
                              backgroundColor: isActive ? colors.primaryDark : colors.elevated,
                              borderColor: isActive ? colors.primary : colors.border,
                            },
                          ]}
                          onPress={() =>
                            setFilters({ tagId: isActive ? undefined : tag.id })
                          }
                        >
                          <Text
                            style={[
                              styles.filterChipText,
                              { color: isActive ? '#FFFFFF' : colors.textSecondary },
                            ]}
                          >
                            {tag.name}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </>
              )}
            </ScrollView>

            <View style={[styles.modalFooter, { borderTopColor: colors.border }]}>
              <Button
                title="Reset Filters"
                variant="outline"
                onPress={() => {
                  resetFilters();
                  setFilterModalVisible(false);
                }}
                style={{ flex: 1, marginRight: Spacing.sm }}
              />
              <Button
                title="Apply"
                onPress={() => setFilterModalVisible(false)}
                style={{ flex: 1 }}
              />
            </View>
          </View>
        </View>
      </Modal>

      {/* Cross-platform Bulk Delete Confirmation */}
      <ActionModal
        visible={deleteConfirmVisible}
        title="Delete Selected Specimens"
        message={`Remove ${selectedSpecimenIds.length} physical specimen(s) from your vault? Underlying coin types remain preserved in the catalog.`}
        onClose={() => setDeleteConfirmVisible(false)}
        actions={[
          {
            label: `Delete ${selectedSpecimenIds.length} Specimen(s)`,
            variant: 'danger',
            icon: 'trash-outline',
            onPress: () => {
              deleteSelectedSpecimens();
            },
          },
          {
            label: 'Cancel',
            variant: 'cancel',
            onPress: () => {},
          },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  controlsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
    gap: Spacing.sm,
    borderBottomWidth: 1,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  multiSelectBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs + 2,
    borderBottomWidth: 1,
  },
  selectedCountText: { ...Typography.caption, fontWeight: '700' },
  multiSelectActions: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  bannerBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: BorderRadius.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  bannerBtnText: { ...Typography.micro },
  activeChipsRow: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderBottomWidth: 1,
  },
  chip: { marginRight: 8 },
  clearChip: { justifyContent: 'center', paddingHorizontal: 8 },
  clearChipText: { ...Typography.micro, fontWeight: '700' },
  listContent: { padding: Spacing.md, paddingBottom: Spacing.xxl },
  gridRow: {
    justifyContent: 'space-between',
    marginBottom: Spacing.sm,
  },
  gridCard: {
    width: '48.5%',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.sm + 2,
    alignItems: 'center',
    position: 'relative',
  },
  checkboxContainer: { position: 'absolute', top: 6, left: 6, zIndex: 10 },
  favIconWrapper: { position: 'absolute', top: 6, right: 6, zIndex: 10 },
  avatarMargin: { marginVertical: Spacing.xs },
  gridDenom: { ...Typography.caption, fontWeight: '700', marginTop: 4, textAlign: 'center' },
  gridCountry: { ...Typography.micro, marginTop: 1, textAlign: 'center' },
  gridBadgeRow: {
    flexDirection: 'row',
    gap: 4,
    marginTop: 6,
    marginBottom: 4,
    flexWrap: 'wrap',
    justifyContent: 'center',
  },
  gridValuation: { ...Typography.caption, fontWeight: '700', marginTop: 2 },
  listCard: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: BorderRadius.md,
    borderWidth: 1,
    padding: Spacing.sm + 2,
    marginBottom: Spacing.sm,
  },
  listDetails: { flex: 1, marginLeft: Spacing.md },
  listHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  listTitle: { ...Typography.subtitle, fontSize: 15, flex: 1, marginRight: 6 },
  listSubtitle: { ...Typography.caption, marginTop: 2 },
  listBadges: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 6 },
  listPriceCol: { alignItems: 'flex-end', marginLeft: Spacing.sm },
  listPriceText: { ...Typography.subtitle, fontWeight: '700' },
  listPriceLabel: { ...Typography.micro, marginTop: 1 },
  emptyContainer: { alignItems: 'center', paddingVertical: Spacing.xxl },
  emptyTitle: { ...Typography.title, marginTop: Spacing.md },
  emptySub: {
    ...Typography.body,
    textAlign: 'center',
    marginTop: Spacing.xs,
    marginBottom: Spacing.lg,
    paddingHorizontal: Spacing.lg,
  },
  emptyButtonRow: { flexDirection: 'row', gap: Spacing.sm },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.7)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: BorderRadius.xl,
    borderTopRightRadius: BorderRadius.xl,
    borderWidth: 1,
    maxHeight: '85%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.md,
    borderBottomWidth: 1,
  },
  modalTitle: { ...Typography.title, fontWeight: '700' },
  modalBody: { padding: Spacing.md },
  modalSectionTitle: {
    ...Typography.micro,
    letterSpacing: 0.8,
    marginTop: Spacing.md,
    marginBottom: Spacing.xs,
  },
  filterOptionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: BorderRadius.full,
    borderWidth: 1,
  },
  filterChipText: { ...Typography.caption, fontWeight: '600' },
  modalFooter: {
    flexDirection: 'row',
    padding: Spacing.md,
    borderTopWidth: 1,
  },
});

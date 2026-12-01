import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Search,
  Calendar,
  Receipt,
  FileSpreadsheet,
  ChevronRight,
  TrendingUp,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Card, Input, Button, Badge, EmptyState } from '../components/common';
import { billingService } from '../services/billingService';
import { BillDetailsModal } from './BillDetailsModal';

const DATE_FILTERS = [
  { id: 'all', label: 'All Bills' },
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
];

export const HistoryScreen = ({ route, navigation }) => {
  const [bills, setBills] = useState([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [dateFilter, setDateFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'paid' | 'cancelled'
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Bill Details Modal
  const [detailsModalVisible, setDetailsModalVisible] = useState(false);
  const [selectedBillId, setSelectedBillId] = useState(null);

  useEffect(() => {
    if (route.params?.selectedBillId) {
      setSelectedBillId(route.params.selectedBillId);
      setDetailsModalVisible(true);
    }
  }, [route.params?.selectedBillId]);

  const loadBills = useCallback(async () => {
    try {
      const records = await billingService.getBills({
        search: searchQuery,
        dateFilter: dateFilter,
        paymentStatus: statusFilter,
      });
      setBills(records);
    } catch (err) {
      console.error('Failed to load bills history:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [searchQuery, dateFilter, statusFilter]);

  useFocusEffect(
    useCallback(() => {
      loadBills();
    }, [loadBills])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadBills();
  };

  // Filtered Summary Stats
  const validBills = bills.filter(b => b.paymentStatus !== 'cancelled');
  const totalRevenue = validBills.reduce((acc, b) => acc + (Number(b.finalAmount) || 0), 0);

  const renderBillItem = ({ item }) => {
    const isCancelled = item.paymentStatus === 'cancelled';
    const formattedDate = item.createdAt
      ? new Date(item.createdAt).toLocaleDateString('en-IN', {
          day: '2-digit',
          month: 'short',
        })
      : '';
    const formattedTime = item.createdAt
      ? new Date(item.createdAt).toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';

    return (
      <Card
        style={[styles.billCard, isCancelled && styles.billCardCancelled]}
        onPress={() => {
          setSelectedBillId(item.id);
          setDetailsModalVisible(true);
        }}
      >
        <View style={styles.billCardLeft}>
          <View style={[styles.billIconCircle, isCancelled && styles.billIconCircleCancelled]}>
            <Receipt size={20} color={isCancelled ? colors.danger : colors.primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.billNumberText}>{item.billNumber}</Text>
            <Text style={styles.billCustomerText}>
              {item.customerName ? `${item.customerName} • ` : ''}
              {formattedDate} {formattedTime}
            </Text>
          </View>
        </View>

        <View style={styles.billCardRight}>
          <Text style={[styles.billAmountText, isCancelled && styles.billAmountCancelled]}>
            ₹{Number(item.finalAmount).toFixed(2)}
          </Text>
          <View style={styles.badgeRow}>
            <Badge
              label={isCancelled ? 'CANCELLED' : (item.paymentMethod || 'cash').toUpperCase()}
              variant={isCancelled ? 'danger' : 'success'}
              size="sm"
            />
          </View>
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Header & Search */}
        <View style={styles.topContainer}>
          <Text style={styles.screenTitle}>Sales & Invoices</Text>

          {/* Search Input */}
          <Input
            placeholder="Search by invoice number or customer..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            onClear={() => setSearchQuery('')}
            prefix={<Search size={18} color={colors.textSecondary} />}
            containerStyle={{ marginBottom: spacing.sm }}
            style={{ minHeight: 44 }}
          />

          {/* Date Filter Tabs */}
          <FlatList
            horizontal
            data={DATE_FILTERS}
            keyExtractor={item => item.id}
            showsHorizontalScrollIndicator={false}
            style={styles.filtersScroll}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.filterChip, dateFilter === item.id && styles.filterChipActive]}
                onPress={() => setDateFilter(item.id)}
              >
                <Text style={[styles.filterChipText, dateFilter === item.id && styles.filterChipTextActive]}>
                  {item.label}
                </Text>
              </TouchableOpacity>
            )}
          />

          {/* Filtered Period Revenue Summary Banner */}
          <View style={styles.summaryBanner}>
            <View style={styles.summaryCol}>
              <Text style={styles.summaryBannerSub}>TOTAL REVENUE</Text>
              <Text style={styles.summaryBannerAmount}>₹{totalRevenue.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.summaryDivider} />
            <View style={styles.summaryCol}>
              <Text style={styles.summaryBannerSub}>TOTAL INVOICES</Text>
              <Text style={styles.summaryBannerCount}>
                {validBills.length} {validBills.length === 1 ? 'bill' : 'bills'}
              </Text>
            </View>
          </View>
        </View>

        {/* Bills List */}
        <FlatList
          data={bills}
          keyExtractor={item => item.id}
          renderItem={renderBillItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
          ListEmptyComponent={
            !loading && (
              <EmptyState
                icon={<Receipt size={36} color={colors.primary} />}
                title="No Invoices Found"
                description={
                  searchQuery
                    ? `No bills matched "${searchQuery}". Try a different date range or search keyword.`
                    : 'Generated sales receipts will appear here chronologically.'
                }
                actionTitle="Create a Bill"
                onAction={() => navigation.navigate('Billing')}
              />
            )
          }
        />

        {/* Bill Details Modal */}
        <BillDetailsModal
          visible={detailsModalVisible}
          billId={selectedBillId}
          onClose={() => setDetailsModalVisible(false)}
          onBillUpdated={loadBills}
        />
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.background,
  },
  container: {
    flex: 1,
  },
  topContainer: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  screenTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  filtersScroll: {
    marginBottom: spacing.sm,
  },
  filterChip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  filterChipText: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  filterChipTextActive: {
    color: colors.textInverse,
  },
  summaryBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.primarySubtle,
    borderRadius: radii.md,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    marginTop: 2,
  },
  summaryCol: {
    flex: 1,
    alignItems: 'center',
  },
  summaryBannerSub: {
    ...typography.captionBold,
    fontSize: 10,
    color: colors.primaryHover,
    letterSpacing: 0.5,
  },
  summaryBannerAmount: {
    ...typography.h3,
    color: colors.primary,
    marginTop: 2,
  },
  summaryBannerCount: {
    ...typography.h3,
    color: colors.text,
    marginTop: 2,
  },
  summaryDivider: {
    width: 1,
    height: 24,
    backgroundColor: colors.primaryBorder,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  billCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  billCardCancelled: {
    opacity: 0.7,
    backgroundColor: '#FFF5F5',
  },
  billCardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  billIconCircle: {
    width: 40,
    height: 40,
    borderRadius: radii.md,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  billIconCircleCancelled: {
    backgroundColor: '#FEE2E2',
  },
  billNumberText: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 15,
  },
  billCustomerText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  billCardRight: {
    alignItems: 'flex-end',
  },
  billAmountText: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 16,
    marginBottom: 4,
  },
  billAmountCancelled: {
    color: colors.danger,
    textDecorationLine: 'line-through',
  },
  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
});

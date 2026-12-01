import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  RefreshControl,
  TouchableOpacity,
  SafeAreaView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  ShoppingCart,
  QrCode,
  PackagePlus,
  Package,
  Clock,
  HardDriveDownload,
  AlertTriangle,
  TrendingUp,
  Receipt,
  ChevronRight,
  Sparkles,
} from 'lucide-react-native';
import { colors, spacing, typography, radii, shadows } from '../theme';
import { Card, Button, Badge, EmptyState } from '../components/common';
import { billingService } from '../services/billingService';
import { productService } from '../services/productService';
import { settingsService } from '../services/settingsService';
import { useTranslation } from '../i18n';

export const HomeScreen = ({ navigation }) => {
  const { t, translatePaymentMethod } = useTranslation();
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [shopName, setShopName] = useState('');
  const [stats, setStats] = useState({
    todaySales: 0,
    todayCount: 0,
    averageBill: 0,
    totalProducts: 0,
    lowStockCount: 0,
    lowStockProducts: [],
    recentBills: [],
  });

  const loadDashboardData = useCallback(async () => {
    try {
      const [dashStats, shopDetails] = await Promise.all([
        billingService.getDashboardStats(),
        settingsService.getShopDetails(),
      ]);
      setStats(dashStats);
      if (shopDetails && shopDetails.name) {
        setShopName(shopDetails.name);
      }
    } catch (error) {
      console.error('Failed to load dashboard:', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadDashboardData();
    }, [loadDashboardData])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadDashboardData();
  };

  const handleLoadDemoData = async () => {
    try {
      setLoading(true);
      await productService.loadDemoProducts();
      await loadDashboardData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.container}
        contentContainerStyle={styles.contentContainer}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} colors={[colors.primary]} />}
      >
        {/* Header / Store Greeting */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>{t('home.greeting')}</Text>
            <Text style={styles.storeName}>{shopName || t('home.defaultShopName')}</Text>
          </View>
          <View style={styles.statusBadge}>
            <View style={styles.onlineDot} />
            <Text style={styles.statusText}>{t('home.offlineActive')}</Text>
          </View>
        </View>

        {/* Sales Hero Card */}
        <Card style={styles.heroCard}>
          <View style={styles.heroTop}>
            <View>
              <Text style={styles.heroLabel}>{t('home.todaysTotalSales')}</Text>
              <Text style={styles.heroAmount}>₹{stats.todaySales.toLocaleString('en-IN')}</Text>
            </View>
            <View style={styles.heroIconBadge}>
              <TrendingUp size={28} color={colors.primary} />
            </View>
          </View>

          <View style={styles.statsRow}>
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.todayCount}</Text>
              <Text style={styles.statLabel}>{t('home.billsGenerated')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>₹{stats.averageBill}</Text>
              <Text style={styles.statLabel}>{t('home.avgBillSize')}</Text>
            </View>
            <View style={styles.statDivider} />
            <View style={styles.statBox}>
              <Text style={styles.statValue}>{stats.totalProducts}</Text>
              <Text style={styles.statLabel}>{t('home.productsInCatalog')}</Text>
            </View>
          </View>
        </Card>

        {/* Low Stock Alert Banner (if applicable) */}
        {stats.lowStockCount > 0 ? (
          <TouchableOpacity
            activeOpacity={0.8}
            style={styles.alertCard}
            onPress={() => navigation.navigate('Products', { filter: 'low_stock' })}
          >
            <View style={styles.alertIconWrapper}>
              <AlertTriangle size={20} color="#B45309" />
            </View>
            <View style={styles.alertTextWrapper}>
              <Text style={styles.alertTitle}>
                {stats.lowStockCount === 1
                  ? t('home.lowStockCountSingle')
                  : t('home.lowStockCountPlural', { count: stats.lowStockCount })}
              </Text>
              <Text style={styles.alertSubtitle}>{t('home.lowStockSubtitle')}</Text>
            </View>
            <ChevronRight size={18} color="#B45309" />
          </TouchableOpacity>
        ) : null}

        {/* Demo Data Quick Action (if catalog is empty) */}
        {stats.totalProducts === 0 && (
          <Card style={styles.demoCard}>
            <View style={styles.demoHeader}>
              <Sparkles size={20} color={colors.primary} />
              <Text style={styles.demoTitle}>{t('home.demoTitle')}</Text>
            </View>
            <Text style={styles.demoDesc}>{t('home.demoDesc')}</Text>
            <Button
              title={t('home.loadSampleProducts')}
              onPress={handleLoadDemoData}
              variant="secondary"
              size="sm"
              loading={loading}
            />
          </Card>
        )}

        {/* Quick Actions Grid */}
        <Text style={styles.sectionTitle}>{t('home.quickActions')}</Text>
        <View style={styles.quickGrid}>
          {/* New Bill */}
          <TouchableOpacity
            style={[styles.quickCard, styles.quickCardPrimary]}
            onPress={() => navigation.navigate('Billing', { startNewBill: Date.now() })}
            activeOpacity={0.8}
          >
            <View style={[styles.quickIconCircle, { backgroundColor: '#FFFFFF' }]}>
              <ShoppingCart size={24} color={colors.primary} />
            </View>
            <Text style={styles.quickCardPrimaryTitle}>{t('home.newBill')}</Text>
            <Text style={styles.quickCardPrimarySub}>{t('home.startCheckout')}</Text>
          </TouchableOpacity>

          {/* Scan Barcode */}
          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => navigation.navigate('Billing', { openScanner: true })}
            activeOpacity={0.8}
          >
            <View style={[styles.quickIconCircle, { backgroundColor: colors.primarySubtle }]}>
              <QrCode size={22} color={colors.primary} />
            </View>
            <Text style={styles.quickTitle}>{t('home.scanBarcode')}</Text>
            <Text style={styles.quickSub}>{t('home.cameraScanner')}</Text>
          </TouchableOpacity>

          {/* Add Product */}
          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => navigation.navigate('AddEditProduct')}
            activeOpacity={0.8}
          >
            <View style={[styles.quickIconCircle, { backgroundColor: '#FEF3C7' }]}>
              <PackagePlus size={22} color="#B45309" />
            </View>
            <Text style={styles.quickTitle}>{t('home.addProduct')}</Text>
            <Text style={styles.quickSub}>{t('home.newItem')}</Text>
          </TouchableOpacity>

          {/* Product Catalog */}
          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => navigation.navigate('Products')}
            activeOpacity={0.8}
          >
            <View style={[styles.quickIconCircle, { backgroundColor: '#E0E7FF' }]}>
              <Package size={22} color="#4338CA" />
            </View>
            <Text style={styles.quickTitle}>{t('home.catalog')}</Text>
            <Text style={styles.quickSub}>{t('home.searchInventory')}</Text>
          </TouchableOpacity>

          {/* Sales History */}
          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => navigation.navigate('History')}
            activeOpacity={0.8}
          >
            <View style={[styles.quickIconCircle, { backgroundColor: '#F3E8FF' }]}>
              <Clock size={22} color="#7E22CE" />
            </View>
            <Text style={styles.quickTitle}>{t('home.salesHistory')}</Text>
            <Text style={styles.quickSub}>{t('home.invoicesReceipts')}</Text>
          </TouchableOpacity>

          {/* Backup Excel */}
          <TouchableOpacity
            style={styles.quickCard}
            onPress={() => navigation.navigate('Settings', { screen: 'BackupRestore' })}
            activeOpacity={0.8}
          >
            <View style={[styles.quickIconCircle, { backgroundColor: '#CCFBF1' }]}>
              <HardDriveDownload size={22} color="#0F766E" />
            </View>
            <Text style={styles.quickTitle}>{t('home.excelBackup')}</Text>
            <Text style={styles.quickSub}>{t('home.exportData')}</Text>
          </TouchableOpacity>
        </View>

        {/* Recent Transactions Section */}
        <View style={styles.recentHeaderRow}>
          <Text style={styles.sectionTitle}>{t('home.recentInvoices')}</Text>
          <TouchableOpacity onPress={() => navigation.navigate('History')}>
            <Text style={styles.seeAllText}>{t('home.viewAll')}</Text>
          </TouchableOpacity>
        </View>

        {stats.recentBills.length === 0 ? (
          <EmptyState
            icon={<Receipt size={32} color={colors.primary} />}
            title={t('home.noSalesTitle')}
            description={t('home.noSalesDesc')}
            actionTitle={t('home.startNewBill')}
            onAction={() => navigation.navigate('Billing', { startNewBill: Date.now() })}
          />
        ) : (
          stats.recentBills.map(bill => (
            <Card
              key={bill.id}
              style={styles.transactionCard}
              onPress={() => navigation.navigate('BillDetails', { billId: bill.id })}
            >
              <View style={styles.transLeft}>
                <View style={styles.transIconCircle}>
                  <Receipt size={18} color={colors.primary} />
                </View>
                <View>
                  <Text style={styles.transBillNum}>{bill.billNumber}</Text>
                  <Text style={styles.transMeta}>
                    {bill.customerName ? `${bill.customerName} • ` : ''}
                    {bill.createdAt ? new Date(bill.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : ''}
                  </Text>
                </View>
              </View>

              <View style={styles.transRight}>
                <Text style={styles.transAmount}>₹{Number(bill.finalAmount).toFixed(2)}</Text>
                <Badge
                  label={
                    bill.paymentStatus === 'cancelled'
                      ? t('paymentMethods.cancelled')
                      : translatePaymentMethod(bill.paymentMethod || 'cash')
                  }
                  variant={bill.paymentStatus === 'cancelled' ? 'danger' : 'success'}
                  size="sm"
                />
              </View>
            </Card>
          ))
        )}
      </ScrollView>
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
  contentContainer: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  greeting: {
    ...typography.caption,
    color: colors.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  storeName: {
    ...typography.h2,
    color: colors.text,
    marginTop: 2,
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.full,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: colors.primary,
    marginRight: 6,
  },
  statusText: {
    ...typography.captionBold,
    fontSize: 11,
    color: colors.primaryHover,
  },
  heroCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
    marginBottom: spacing.lg,
  },
  heroTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.md,
  },
  heroLabel: {
    ...typography.captionBold,
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  heroAmount: {
    ...typography.priceLarge,
    color: colors.primary,
    marginTop: 4,
  },
  heroIconBadge: {
    width: 48,
    height: 48,
    borderRadius: radii.md,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    ...typography.h3,
    color: colors.text,
  },
  statLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 2,
    textAlign: 'center',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
  alertCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FEF3C7',
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  alertIconWrapper: {
    marginRight: spacing.sm,
  },
  alertTextWrapper: {
    flex: 1,
  },
  alertTitle: {
    ...typography.captionBold,
    color: '#92400E',
    fontSize: 13,
  },
  alertSubtitle: {
    ...typography.caption,
    color: '#B45309',
    marginTop: 1,
  },
  demoCard: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primaryBorder,
    marginBottom: spacing.lg,
  },
  demoHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  demoTitle: {
    ...typography.captionBold,
    color: colors.primaryHover,
    fontSize: 13,
    marginLeft: spacing.xs,
  },
  demoDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.md,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    marginBottom: spacing.lg,
  },
  quickCard: {
    width: '48%',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    ...shadows.card,
  },
  quickCardPrimary: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  quickIconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
  },
  quickTitle: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
  },
  quickSub: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
    marginTop: 1,
  },
  quickCardPrimaryTitle: {
    ...typography.bodyBold,
    color: colors.textInverse,
    fontSize: 14,
  },
  quickCardPrimarySub: {
    ...typography.caption,
    color: 'rgba(255, 255, 255, 0.85)',
    fontSize: 11,
    marginTop: 1,
  },
  recentHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  seeAllText: {
    ...typography.captionBold,
    color: colors.primary,
  },
  transactionCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    marginBottom: spacing.sm,
  },
  transLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  transIconCircle: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  transBillNum: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
  },
  transMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  transRight: {
    alignItems: 'flex-end',
  },
  transAmount: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 15,
    marginBottom: 4,
  },
});

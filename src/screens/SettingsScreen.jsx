import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Switch,
  Alert,
  SafeAreaView,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Store,
  Receipt,
  Boxes,
  HardDriveDownload,
  Info,
  Sparkles,
  Save,
  ChevronRight,
  ShieldCheck,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Card, Input, Button, Badge } from '../components/common';
import { settingsService } from '../services/settingsService';
import { productService } from '../services/productService';

const PAYMENT_OPTIONS = [
  { id: 'cash', label: 'Cash' },
  { id: 'upi', label: 'UPI' },
  { id: 'card', label: 'Card' },
  { id: 'other', label: 'Other' },
];

export const SettingsScreen = ({ navigation }) => {
  // Shop Details State
  const [shopName, setShopName] = useState('');
  const [shopAddress, setShopAddress] = useState('');
  const [shopPhone, setShopPhone] = useState('');
  const [shopGstin, setShopGstin] = useState('');
  const [merchantUpiId, setMerchantUpiId] = useState('');
  const [invoiceFooter, setInvoiceFooter] = useState('');

  // Billing Settings State
  const [defaultPaymentMethod, setDefaultPaymentMethod] = useState('cash');
  const [billPrefix, setBillPrefix] = useState('INV');
  const [allowItemDiscount, setAllowItemDiscount] = useState(true);
  const [allowBillDiscount, setAllowBillDiscount] = useState(true);
  const [defaultTaxRate, setDefaultTaxRate] = useState(0);

  // Inventory Settings State
  const [enableStockTracking, setEnableStockTracking] = useState(true);
  const [lowStockThreshold, setLowStockThreshold] = useState('5');

  // Loading & Feedback
  const [loading, setLoading] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const loadSettings = useCallback(async () => {
    try {
      const [shop, billing, inventory] = await Promise.all([
        settingsService.getShopDetails(),
        settingsService.getBillingSettings(),
        settingsService.getInventorySettings(),
      ]);

      setShopName(shop.name || '');
      setShopAddress(shop.address || '');
      setShopPhone(shop.phone || '');
      setShopGstin(shop.gstin || '');
      setMerchantUpiId(shop.merchantUpiId || '');
      setInvoiceFooter(shop.invoiceFooter || '');

      setDefaultPaymentMethod(billing.defaultPaymentMethod || 'cash');
      setBillPrefix(billing.billPrefix || 'INV');
      setAllowItemDiscount(billing.allowItemDiscount !== false);
      setAllowBillDiscount(billing.allowBillDiscount !== false);
      setDefaultTaxRate(billing.defaultTaxRate || 0);

      setEnableStockTracking(inventory.enableStockTracking !== false);
      setLowStockThreshold(String(inventory.lowStockThreshold || '5'));
    } catch (e) {
      console.error('Error loading settings:', e);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings])
  );

  const handleSaveAll = async () => {
    try {
      setLoading(true);
      await Promise.all([
        settingsService.saveShopDetails({
          name: shopName.trim(),
          address: shopAddress.trim(),
          phone: shopPhone.trim(),
          gstin: shopGstin.trim(),
          merchantUpiId: merchantUpiId.trim(),
          invoiceFooter: invoiceFooter.trim(),
        }),
        settingsService.saveBillingSettings({
          defaultPaymentMethod,
          currency: '₹',
          billPrefix: billPrefix.trim() || 'INV',
          allowItemDiscount,
          allowBillDiscount,
          defaultTaxRate: Number(defaultTaxRate) || 0,
        }),
        settingsService.saveInventorySettings({
          enableStockTracking,
          lowStockThreshold: Number(lowStockThreshold) || 5,
        }),
      ]);

      setSaveSuccess(true);
      setTimeout(() => setSaveSuccess(false), 2500);
      Alert.alert('Settings Saved', 'All shop, billing and inventory settings have been updated.');
    } catch (err) {
      Alert.alert('Error', err.message || 'Failed to save settings');
    } finally {
      setLoading(false);
    }
  };

  const handleLoadDemoProducts = async () => {
    try {
      setLoading(true);
      const count = await productService.loadDemoProducts();
      Alert.alert(
        'Sample Catalog Loaded',
        count > 0
          ? `${count} sample retail products with barcodes, prices, and stock have been added to your catalog.`
          : 'Sample products already exist in your catalog.'
      );
    } catch (e) {
      Alert.alert('Error', 'Failed to load demo data');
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
      >
        <Text style={styles.screenTitle}>Settings & Preferences</Text>

        {/* 1. SHOP DETAILS */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Store size={20} color={colors.primary} />
            <Text style={styles.sectionTitle}>Shop Details (Invoice Header)</Text>
          </View>

          <Input
            label="Shop / Business Name"
            value={shopName}
            onChangeText={setShopName}
            placeholder="e.g. Smart Kirana & General Store"
          />

          <Input
            label="Shop Address"
            value={shopAddress}
            onChangeText={setShopAddress}
            placeholder="e.g. Shop No. 4, Market Complex, Pune"
          />

          <Input
            label="Contact Phone Number"
            value={shopPhone}
            onChangeText={setShopPhone}
            placeholder="e.g. +91 98765 43210"
            keyboardType="phone-pad"
          />

          <Input
            label="GSTIN / Tax ID (Optional)"
            value={shopGstin}
            onChangeText={setShopGstin}
            placeholder="e.g. 27AAAAA0000A1Z5"
            autoCapitalize="characters"
          />

          <Input
            label="Merchant UPI ID (For Customer Payment QR)"
            value={merchantUpiId}
            onChangeText={setMerchantUpiId}
            placeholder="e.g. yourstore@upi or 9876543210@paytm"
            helperText="Generates offline payment QR code with invoice amount"
          />

          <Input
            label="Invoice Footer Note"
            value={invoiceFooter}
            onChangeText={setInvoiceFooter}
            placeholder="e.g. Thank you! Visit again."
          />
        </Card>

        {/* 2. BILLING SETTINGS */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Receipt size={20} color={colors.primary} />
            <Text style={styles.sectionTitle}>Billing Preferences</Text>
          </View>

          {/* Default Payment Method */}
          <Text style={styles.subLabel}>Default Payment Mode</Text>
          <View style={styles.chipsRow}>
            {PAYMENT_OPTIONS.map(m => (
              <TouchableOpacity
                key={m.id}
                style={[styles.chip, defaultPaymentMethod === m.id && styles.chipActive]}
                onPress={() => setDefaultPaymentMethod(m.id)}
              >
                <Text style={[styles.chipText, defaultPaymentMethod === m.id && styles.chipTextActive]}>
                  {m.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Input
            label="Bill Number Prefix"
            value={billPrefix}
            onChangeText={setBillPrefix}
            placeholder="INV"
            autoCapitalize="characters"
            containerStyle={{ marginTop: spacing.md }}
          />

          {/* Toggle Item Discount */}
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Enable Item-Level Discount</Text>
              <Text style={styles.switchDesc}>Allow shopkeeper to apply discount per product in cart</Text>
            </View>
            <Switch
              value={allowItemDiscount}
              onValueChange={setAllowItemDiscount}
              trackColor={{ false: colors.border, true: colors.primarySubtle }}
              thumbColor={allowItemDiscount ? colors.primary : '#9CA3AF'}
            />
          </View>

          {/* Toggle Bill Discount */}
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Enable Bill-Level Discount</Text>
              <Text style={styles.switchDesc}>Allow overall discount on total bill amount</Text>
            </View>
            <Switch
              value={allowBillDiscount}
              onValueChange={setAllowBillDiscount}
              trackColor={{ false: colors.border, true: colors.primarySubtle }}
              thumbColor={allowBillDiscount ? colors.primary : '#9CA3AF'}
            />
          </View>
        </Card>

        {/* 3. INVENTORY SETTINGS */}
        <Card style={styles.sectionCard}>
          <View style={styles.sectionHeader}>
            <Boxes size={20} color={colors.primary} />
            <Text style={styles.sectionTitle}>Inventory & Stock</Text>
          </View>

          {/* Toggle Stock Tracking */}
          <View style={styles.switchRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.switchTitle}>Track Product Stock</Text>
              <Text style={styles.switchDesc}>Automatically deduct sold quantities on successful checkout</Text>
            </View>
            <Switch
              value={enableStockTracking}
              onValueChange={setEnableStockTracking}
              trackColor={{ false: colors.border, true: colors.primarySubtle }}
              thumbColor={enableStockTracking ? colors.primary : '#9CA3AF'}
            />
          </View>

          {enableStockTracking && (
            <Input
              label="Low-Stock Alert Threshold"
              value={lowStockThreshold}
              onChangeText={setLowStockThreshold}
              placeholder="5"
              keyboardType="number-pad"
              helperText="Items with stock at or below this number trigger low-stock alerts"
              containerStyle={{ marginTop: spacing.sm }}
            />
          )}
        </Card>

        {/* 4. BACKUP & RESTORE LINK */}
        <TouchableOpacity
          activeOpacity={0.8}
          style={styles.backupNavCard}
          onPress={() => navigation.navigate('BackupRestore')}
        >
          <View style={styles.backupNavLeft}>
            <View style={styles.backupIconCircle}>
              <HardDriveDownload size={24} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.backupNavTitle}>Backup & Restore (Excel / XLSX)</Text>
              <Text style={styles.backupNavSub}>Export to Google Drive, share reports, or restore database</Text>
            </View>
          </View>
          <ChevronRight size={20} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* 5. DEMO DATA LOADER */}
        <Card style={styles.demoCard}>
          <View style={styles.demoTopRow}>
            <Sparkles size={20} color={colors.primary} />
            <Text style={styles.demoTitle}>Sample Product Catalog</Text>
          </View>
          <Text style={styles.demoDesc}>
            Load 10 realistic retail & kirana items (Tea, Oil, Atta, Soap, Dolo, Maggi, etc.) with real barcodes to test scanner & billing.
          </Text>
          <Button
            title="Load Sample Products"
            onPress={handleLoadDemoProducts}
            variant="secondary"
            size="md"
            loading={loading}
          />
        </Card>

        {/* 6. APP INFO & SAFETY */}
        <Card style={styles.infoCard}>
          <View style={styles.infoHeaderRow}>
            <ShieldCheck size={20} color={colors.primary} />
            <Text style={styles.infoTitle}>Smart Billing POS</Text>
            <Badge label="v1.0.0 Offline" variant="primary" size="sm" style={{ marginLeft: 8 }} />
          </View>
          <Text style={styles.infoText}>
            • Architecture: 100% Offline-First (No internet required)
          </Text>
          <Text style={styles.infoText}>
            • Local Database: WatermelonDB backed by native SQLite
          </Text>
          <Text style={styles.infoText}>
            • Privacy: Zero external telemetry, cloud tracking, or remote servers
          </Text>
        </Card>

        {/* Save All Button */}
        <Button
          title={saveSuccess ? 'Settings Saved ✓' : 'Save All Settings'}
          onPress={handleSaveAll}
          variant="primary"
          size="lg"
          icon={<Save size={20} color={colors.textInverse} />}
          loading={loading}
          style={styles.saveButton}
        />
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
  screenTitle: {
    ...typography.h2,
    color: colors.text,
    marginBottom: spacing.md,
  },
  sectionCard: {
    marginBottom: spacing.lg,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.md,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginLeft: spacing.sm,
  },
  subLabel: {
    ...typography.captionBold,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  chipsRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  chip: {
    flex: 1,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
    borderWidth: 1,
    borderColor: colors.border,
  },
  chipActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  chipText: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.primary,
  },
  switchRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  switchTitle: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
  },
  switchDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
    maxWidth: 240,
  },
  backupNavCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.lg,
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
    ...shadows.card,
  },
  backupNavLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  backupIconCircle: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  backupNavTitle: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 15,
  },
  backupNavSub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  demoCard: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primaryBorder,
    marginBottom: spacing.lg,
  },
  demoTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  demoTitle: {
    ...typography.captionBold,
    color: colors.primaryHover,
    fontSize: 14,
    marginLeft: spacing.xs,
  },
  demoDesc: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.md,
    lineHeight: 18,
  },
  infoCard: {
    marginBottom: spacing.xl,
  },
  infoHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  infoTitle: {
    ...typography.bodyBold,
    color: colors.text,
    marginLeft: spacing.xs,
  },
  infoText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginVertical: 2,
    lineHeight: 18,
  },
  saveButton: {
    marginBottom: spacing.xxl,
  },
});

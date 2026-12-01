import React, { useState, useEffect, useMemo, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  KeyboardAvoidingView,
  Platform,
  Alert,
  DeviceEventEmitter,
} from 'react-native';
import {
  ArrowLeft,
  User,
  CreditCard,
  Banknote,
  Smartphone,
  Layers,
  Receipt,
  CheckCircle2,
  QrCode,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Button, Input, Card, Badge, EmptyState } from '../components/common';
import { billingService } from '../services/billingService';
import { settingsService } from '../services/settingsService';
import { BillSuccessModal } from './BillSuccessModal';

const PAYMENT_METHODS = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'upi', label: 'UPI', icon: Smartphone },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'other', label: 'Other', icon: Layers },
];

export const PaymentScreen = ({ route, navigation }) => {
  const {
    cart = [],
    initialBillDiscount = '0',
    initialPaymentMethod = '',
    initialCustomer = {},
  } = route?.params || {};

  const [billDiscount, setBillDiscount] = useState(String(initialBillDiscount || '0'));
  const [paymentMethod, setPaymentMethod] = useState(initialPaymentMethod || 'cash');
  const [customerName, setCustomerName] = useState(initialCustomer?.name || '');
  const [customerPhone, setCustomerPhone] = useState(initialCustomer?.phone || '');
  const [customerAddress, setCustomerAddress] = useState(initialCustomer?.address || '');

  const [billingSettings, setBillingSettings] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [paymentCompleted, setPaymentCompleted] = useState(false);

  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [lastCreatedBill, setLastCreatedBill] = useState(null);
  const [lastCreatedItems, setLastCreatedItems] = useState([]);

  const loadSettings = useCallback(async () => {
    try {
      const settings = await settingsService.getBillingSettings();
      setBillingSettings(settings || {});
      if (!initialPaymentMethod && settings?.defaultPaymentMethod) {
        setPaymentMethod(settings.defaultPaymentMethod);
      }
    } catch (err) {
      console.warn('Failed to load billing settings on payment screen:', err);
    }
  }, [initialPaymentMethod]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const billSummary = useMemo(() => {
    return billingService.calculateBillTotals(cart, billDiscount);
  }, [cart, billDiscount]);

  const selectedMethodLabel = useMemo(() => {
    return PAYMENT_METHODS.find(m => m.id === paymentMethod)?.label || 'Cash';
  }, [paymentMethod]);

  const handleGoBack = () => {
    if (paymentCompleted) {
      navigation.navigate('MainTabs', { screen: 'Billing' });
      return;
    }

    navigation.navigate('MainTabs', {
      screen: 'Billing',
      params: {
        draftPayment: {
          billDiscount,
          paymentMethod,
          customer: {
            name: customerName,
            phone: customerPhone,
            address: customerAddress,
          },
        },
      },
    });
  };

  const handleCompletePayment = async () => {
    if (paymentCompleted) {
      setSuccessModalVisible(true);
      return;
    }

    if (!cart || cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add products before completing payment.');
      return;
    }

    try {
      setSubmitting(true);
      const customer = {
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
      };

      const bill = await billingService.createBill({
        customer,
        items: cart,
        billDiscount: Number(billDiscount) || 0,
        paymentMethod,
      });

      setPaymentCompleted(true);
      DeviceEventEmitter.emit('BILL_COMPLETED');
      setLastCreatedBill(bill);
      setLastCreatedItems(billSummary.items);
      setSuccessModalVisible(true);
    } catch (err) {
      Alert.alert('Payment Failed', err.message || 'Could not complete bill');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCloseSuccessModal = useCallback(() => {
    setSuccessModalVisible(false);
    setLastCreatedBill(null);
    setLastCreatedItems([]);
    navigation.navigate('MainTabs', { screen: 'Billing' });
  }, [navigation]);

  const handleStartNewBill = useCallback(() => {
    setSuccessModalVisible(false);
    setLastCreatedBill(null);
    setLastCreatedItems([]);
    navigation.navigate('MainTabs', {
      screen: 'Billing',
      params: { startNewBill: Date.now() },
    });
  }, [navigation]);

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Bar */}
        <View style={styles.header}>
          <TouchableOpacity
            onPress={handleGoBack}
            style={styles.backButton}
            hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          >
            <ArrowLeft size={22} color={colors.text} />
          </TouchableOpacity>

          <View style={styles.headerTextWrap}>
            <Text style={styles.headerTitle}>Payment & Checkout</Text>
            <Text style={styles.headerSubtitle}>
              {cart.length} {cart.length === 1 ? 'item' : 'items'} in current bill
            </Text>
          </View>
        </View>

        {cart.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              icon={<Receipt size={36} color={colors.primary} />}
              title="No Items in Bill"
              description="Add products to your bill before proceeding to payment."
              actionTitle="Back to Billing"
              onAction={handleGoBack}
            />
          </View>
        ) : (
          <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          >
            <ScrollView
              style={styles.scroll}
              contentContainerStyle={styles.scrollContent}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {/* Total of Bill Summary Card */}
              <Card style={styles.totalCard}>
                <View style={styles.totalHeroRow}>
                  <View>
                    <Text style={styles.totalHeroLabel}>TOTAL OF BILL</Text>
                    <Text style={styles.totalHeroAmount}>
                      ₹{billSummary.finalAmount.toFixed(2)}
                    </Text>
                  </View>
                  <Badge
                    label={`${cart.length} ${cart.length === 1 ? 'item' : 'items'}`}
                    variant="primary"
                    size="md"
                  />
                </View>

                <View style={styles.divider} />

                <View style={styles.summaryLine}>
                  <Text style={styles.summaryLabel}>Subtotal</Text>
                  <Text style={styles.summaryValue}>₹{billSummary.subtotal.toFixed(2)}</Text>
                </View>

                {billSummary.itemDiscountTotal > 0 && (
                  <View style={styles.summaryLine}>
                    <Text style={styles.summaryLabel}>Item Discounts</Text>
                    <Text style={[styles.summaryValue, styles.discountText]}>
                      -₹{billSummary.itemDiscountTotal.toFixed(2)}
                    </Text>
                  </View>
                )}

                {billSummary.billDiscount > 0 && (
                  <View style={styles.summaryLine}>
                    <Text style={styles.summaryLabel}>Bill Discount</Text>
                    <Text style={[styles.summaryValue, styles.discountText]}>
                      -₹{billSummary.billDiscount.toFixed(2)}
                    </Text>
                  </View>
                )}

                {billSummary.taxTotal > 0 && (
                  <View style={styles.summaryLine}>
                    <Text style={styles.summaryLabel}>GST / Tax</Text>
                    <Text style={styles.summaryValue}>+₹{billSummary.taxTotal.toFixed(2)}</Text>
                  </View>
                )}

                {billingSettings.allowBillDiscount !== false && (
                  <View style={styles.billDiscountRow}>
                    <Text style={styles.billDiscountLabel}>Bill-Level Discount (₹)</Text>
                    <Input
                      placeholder="0"
                      value={billDiscount}
                      onChangeText={setBillDiscount}
                      keyboardType="decimal-pad"
                      containerStyle={styles.billDiscountInputWrap}
                      style={styles.billDiscountInputBox}
                      inputStyle={styles.billDiscountInputText}
                    />
                  </View>
                )}
              </Card>

              {/* Payment Method Card */}
              <Card style={styles.sectionCard}>
                <Text style={styles.sectionTitle}>Payment Method</Text>
                <Text style={styles.sectionSubtitle}>Choose how the customer is paying</Text>

                <View style={styles.paymentMethodsGrid}>
                  {PAYMENT_METHODS.map(m => {
                    const Icon = m.icon;
                    const isSelected = paymentMethod === m.id;
                    return (
                      <TouchableOpacity
                        key={m.id}
                        style={[
                          styles.paymentMethodCard,
                          isSelected && styles.paymentMethodCardActive,
                        ]}
                        onPress={() => setPaymentMethod(m.id)}
                        activeOpacity={0.8}
                      >
                        <View
                          style={[
                            styles.paymentIconWrap,
                            isSelected && styles.paymentIconWrapActive,
                          ]}
                        >
                          <Icon
                            size={20}
                            color={isSelected ? colors.primary : colors.textSecondary}
                          />
                        </View>
                        <Text
                          style={[
                            styles.paymentMethodText,
                            isSelected && styles.paymentMethodTextActive,
                          ]}
                        >
                          {m.label}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {paymentMethod === 'upi' && (
                  <View style={styles.upiNotice}>
                    <QrCode size={16} color={colors.primaryHover} />
                    <Text style={styles.upiNoticeText}>
                      Dynamic UPI QR code will appear on the receipt popup after payment completion.
                    </Text>
                  </View>
                )}
              </Card>

              {/* Customer Details Card */}
              <Card style={styles.sectionCard}>
                <View style={styles.customerHeaderRow}>
                  <View style={styles.customerIconBadge}>
                    <User size={16} color={colors.primary} />
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.sectionTitle}>Customer Details</Text>
                    <Text style={styles.sectionSubtitle}>Optional — printed on invoice & PDF</Text>
                  </View>
                </View>

                <Input
                  label="Customer Name"
                  value={customerName}
                  onChangeText={setCustomerName}
                  placeholder="e.g. Ramesh Kumar"
                />
                <Input
                  label="Mobile Phone"
                  value={customerPhone}
                  onChangeText={setCustomerPhone}
                  placeholder="e.g. 9876543210"
                  keyboardType="phone-pad"
                />
                <Input
                  label="Address"
                  value={customerAddress}
                  onChangeText={setCustomerAddress}
                  placeholder="e.g. Flat 102, City"
                  containerStyle={styles.lastInput}
                />
              </Card>
            </ScrollView>

            {/* Fixed Bottom Action Bar */}
            <View style={[styles.bottomBar, shadows.modal]}>
              <View style={styles.bottomTotalWrap}>
                <Text style={styles.bottomTotalSub}>
                  PAY VIA {selectedMethodLabel.toUpperCase()}
                </Text>
                <Text style={styles.bottomTotalAmount}>
                  ₹{billSummary.finalAmount.toFixed(2)}
                </Text>
              </View>

              <Button
                title="Complete Bill"
                onPress={handleCompletePayment}
                variant="primary"
                size="lg"
                loading={submitting}
                icon={<CheckCircle2 size={18} color={colors.textInverse} />}
                style={styles.completeButton}
              />
            </View>
          </KeyboardAvoidingView>
        )}

        {/* Bill Success Modal */}
        <BillSuccessModal
          visible={successModalVisible}
          bill={lastCreatedBill}
          items={lastCreatedItems}
          onClose={handleCloseSuccessModal}
          onStartNewBill={handleStartNewBill}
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
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    width: 38,
    height: 38,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
  },
  headerTextWrap: {
    flex: 1,
  },
  headerTitle: {
    ...typography.h3,
    color: colors.text,
    fontSize: 17,
  },
  headerSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  totalCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  totalHeroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  totalHeroLabel: {
    ...typography.captionBold,
    color: colors.textSecondary,
    letterSpacing: 0.6,
    fontSize: 11,
  },
  totalHeroAmount: {
    ...typography.priceLarge,
    color: colors.primary,
    fontSize: 30,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 3,
  },
  summaryLabel: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 14,
  },
  summaryValue: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
  },
  discountText: {
    color: colors.danger,
  },
  billDiscountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  billDiscountLabel: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 13,
  },
  billDiscountInputWrap: {
    marginBottom: 0,
    width: 110,
  },
  billDiscountInputBox: {
    minHeight: 40,
  },
  billDiscountInputText: {
    textAlign: 'right',
    fontWeight: '600',
  },
  sectionCard: {
    padding: spacing.lg,
    marginBottom: spacing.md,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    fontSize: 16,
  },
  sectionSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
    marginBottom: spacing.md,
  },
  paymentMethodsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  paymentMethodCard: {
    width: '48.5%',
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.md,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginBottom: spacing.sm,
  },
  paymentMethodCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySubtle,
  },
  paymentIconWrap: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  paymentIconWrapActive: {
    backgroundColor: '#FFFFFF',
  },
  paymentMethodText: {
    ...typography.bodyBold,
    color: colors.textSecondary,
    fontSize: 14,
  },
  paymentMethodTextActive: {
    color: colors.primary,
  },
  upiNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    padding: spacing.sm,
    marginTop: spacing.xs,
  },
  upiNoticeText: {
    ...typography.caption,
    color: '#065F46',
    flex: 1,
    marginLeft: spacing.sm,
  },
  customerHeaderRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: spacing.xs,
  },
  customerIconBadge: {
    width: 32,
    height: 32,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  lastInput: {
    marginBottom: 0,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  bottomTotalWrap: {
    flex: 1,
    marginRight: spacing.md,
  },
  bottomTotalSub: {
    ...typography.captionBold,
    color: colors.textSecondary,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  bottomTotalAmount: {
    ...typography.priceLarge,
    color: colors.primary,
    fontSize: 24,
  },
  completeButton: {
    minWidth: 168,
  },
});

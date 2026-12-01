import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
} from 'react-native';
import {
  Printer,
  Share2,
  XCircle,
  Receipt,
  User,
  Calendar,
  CreditCard,
} from 'lucide-react-native';
import { colors, spacing, radii, typography } from '../theme';
import { Modal, Button, Badge } from '../components/common';
import { billingService } from '../services/billingService';
import { pdfService } from '../services/pdfService';
import { settingsService } from '../services/settingsService';

export const BillDetailsModal = ({
  visible,
  billId,
  onClose,
  onBillUpdated,
}) => {
  const [billData, setBillData] = useState(null);
  const [shopDetails, setShopDetails] = useState({});
  const [loading, setLoading] = useState(true);
  const [printing, setPrinting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const loadBillDetails = useCallback(async () => {
    try {
      setLoading(true);
      const [details, shop] = await Promise.all([
        billingService.getBillWithItems(billId),
        settingsService.getShopDetails(),
      ]);
      setBillData(details);
      setShopDetails(shop);
    } catch (err) {
      console.error('Error loading bill details:', err);
    } finally {
      setLoading(false);
    }
  }, [billId]);

  useEffect(() => {
    if (visible && billId) {
      loadBillDetails();
    }
  }, [visible, billId, loadBillDetails]);

  if (!visible || !billData || !billData.bill) return null;

  const { bill, items } = billData;
  const isCancelled = bill.paymentStatus === 'cancelled';

  const handlePrint = async () => {
    try {
      setPrinting(true);
      await pdfService.printInvoice({
        bill,
        items,
        shopDetails,
        upiUri: null,
      });
    } catch (e) {
      console.error('Print error:', e);
    } finally {
      setPrinting(false);
    }
  };

  const handleShare = async () => {
    try {
      setSharing(true);
      const { filePath } = await pdfService.saveInvoiceHtmlFile({
        bill,
        items,
        shopDetails,
        upiUri: null,
      });
      await pdfService.shareInvoice({
        filePath,
        billNumber: bill.billNumber,
      });
    } catch (e) {
      console.error('Share error:', e);
    } finally {
      setSharing(false);
    }
  };

  const handleCancelBill = () => {
    Alert.alert(
      'Cancel Bill',
      `Are you sure you want to cancel bill ${bill.billNumber}? Sold quantities will be restored to product inventory.`,
      [
        { text: 'Back', style: 'cancel' },
        {
          text: 'Confirm Cancellation',
          style: 'destructive',
          onPress: async () => {
            try {
              await billingService.cancelBill(bill.id, 'Customer cancellation');
              await loadBillDetails();
              if (onBillUpdated) onBillUpdated();
            } catch (err) {
              Alert.alert('Error', err.message || 'Could not cancel bill');
            }
          },
        },
      ]
    );
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={bill.billNumber}
      subtitle={
        bill.createdAt
          ? new Date(bill.createdAt).toLocaleDateString('en-IN', {
              day: '2-digit',
              month: 'short',
              year: 'numeric',
              hour: '2-digit',
              minute: '2-digit',
            })
          : ''
      }
      footer={
        <View style={styles.footerRow}>
          <Button
            title="Print"
            onPress={handlePrint}
            variant="secondary"
            size="md"
            icon={<Printer size={18} color={colors.primary} />}
            loading={printing}
            style={{ flex: 1, marginRight: spacing.xs }}
          />
          <Button
            title="Share"
            onPress={handleShare}
            variant="outline"
            size="md"
            icon={<Share2 size={18} color={colors.text} />}
            loading={sharing}
            style={{ flex: 1, marginRight: spacing.xs }}
          />
          {!isCancelled && (
            <Button
              title="Cancel Bill"
              onPress={handleCancelBill}
              variant="danger"
              size="md"
              icon={<XCircle size={18} color={colors.textInverse} />}
              style={{ flex: 1 }}
            />
          )}
        </View>
      }
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Status Banner */}
        <View style={styles.statusRow}>
          <Badge
            label={isCancelled ? 'BILL CANCELLED' : 'PAID INVOICE'}
            variant={isCancelled ? 'danger' : 'success'}
            size="md"
          />
          <Badge
            label={(bill.paymentMethod || 'cash').toUpperCase()}
            variant="neutral"
            size="md"
          />
        </View>

        {/* Customer Information (if present) */}
        {bill.customerName ? (
          <View style={styles.customerBox}>
            <View style={styles.customerHeader}>
              <User size={14} color={colors.textSecondary} />
              <Text style={styles.customerHeaderTitle}>Customer</Text>
            </View>
            <Text style={styles.customerNameText}>{bill.customerName}</Text>
            {bill.customerPhone ? <Text style={styles.customerSubText}>Phone: {bill.customerPhone}</Text> : null}
            {bill.customerAddress ? <Text style={styles.customerSubText}>{bill.customerAddress}</Text> : null}
          </View>
        ) : null}

        {/* Billed Items Table */}
        <Text style={styles.sectionHeader}>Items ({items.length})</Text>
        <View style={styles.itemsTable}>
          {items.map((item, idx) => (
            <View key={item.id || idx} style={styles.itemRow}>
              <View style={{ flex: 1, marginRight: spacing.sm }}>
                <Text style={styles.itemRowName}>{item.productName}</Text>
                <Text style={styles.itemRowMeta}>
                  {item.quantity} {item.unit || 'pcs'} × ₹{Number(item.unitPrice).toFixed(2)}
                  {item.discount > 0 ? ` (Disc: -₹${Number(item.discount).toFixed(2)})` : ''}
                </Text>
              </View>
              <Text style={styles.itemRowTotal}>₹{Number(item.total).toFixed(2)}</Text>
            </View>
          ))}
        </View>

        {/* Bill Summary Breakdown */}
        <View style={styles.summaryCard}>
          <View style={styles.summaryLine}>
            <Text style={styles.summaryLabel}>Subtotal</Text>
            <Text style={styles.summaryValue}>₹{Number(bill.subtotal).toFixed(2)}</Text>
          </View>

          {bill.itemDiscountTotal > 0 && (
            <View style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>Item Discounts</Text>
              <Text style={[styles.summaryValue, { color: colors.danger }]}>
                -₹{Number(bill.itemDiscountTotal).toFixed(2)}
              </Text>
            </View>
          )}

          {bill.billDiscount > 0 && (
            <View style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>Bill Discount</Text>
              <Text style={[styles.summaryValue, { color: colors.danger }]}>
                -₹{Number(bill.billDiscount).toFixed(2)}
              </Text>
            </View>
          )}

          {bill.taxTotal > 0 && (
            <View style={styles.summaryLine}>
              <Text style={styles.summaryLabel}>GST / Tax</Text>
              <Text style={styles.summaryValue}>+₹{Number(bill.taxTotal).toFixed(2)}</Text>
            </View>
          )}

          <View style={styles.grandTotalDivider} />

          <View style={styles.summaryLine}>
            <Text style={styles.grandTotalLabel}>Grand Total</Text>
            <Text style={styles.grandTotalValue}>₹{Number(bill.finalAmount).toFixed(2)}</Text>
          </View>
        </View>

        {bill.notes ? (
          <View style={styles.notesBox}>
            <Text style={styles.notesLabel}>Notes / Reason:</Text>
            <Text style={styles.notesText}>{bill.notes}</Text>
          </View>
        ) : null}
      </ScrollView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  statusRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  customerBox: {
    backgroundColor: colors.surfaceMuted,
    padding: spacing.md,
    borderRadius: radii.md,
    marginBottom: spacing.md,
  },
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 4,
  },
  customerHeaderTitle: {
    ...typography.captionBold,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  customerNameText: {
    ...typography.bodyBold,
    color: colors.text,
  },
  customerSubText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 1,
  },
  sectionHeader: {
    ...typography.bodyBold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  itemsTable: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.borderLight,
    borderRadius: radii.md,
    marginBottom: spacing.md,
  },
  itemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  itemRowName: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
  },
  itemRowMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemRowTotal: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 14,
  },
  summaryCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginVertical: 3,
  },
  summaryLabel: {
    ...typography.body,
    color: colors.textSecondary,
    fontSize: 13,
  },
  summaryValue: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 13,
  },
  grandTotalDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.sm,
  },
  grandTotalLabel: {
    ...typography.h3,
    color: colors.text,
  },
  grandTotalValue: {
    ...typography.h2,
    color: colors.primary,
  },
  notesBox: {
    padding: spacing.sm,
    backgroundColor: '#FEF3C7',
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  notesLabel: {
    ...typography.captionBold,
    color: '#92400E',
  },
  notesText: {
    ...typography.caption,
    color: '#B45309',
    marginTop: 2,
  },
});

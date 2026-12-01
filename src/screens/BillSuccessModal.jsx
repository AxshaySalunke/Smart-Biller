import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Alert,
} from 'react-native';
import QRCode from 'react-native-qrcode-svg';
import {
  CheckCircle,
  Printer,
  Share2,
  PlusCircle,
  QrCode,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Modal, Button, Badge, Input } from '../components/common';
import { pdfService } from '../services/pdfService';
import { settingsService } from '../services/settingsService';

export const BillSuccessModal = ({
  visible,
  bill,
  items,
  onClose,
  onStartNewBill,
}) => {
  const [shopDetails, setShopDetails] = useState({});
  const [upiUri, setUpiUri] = useState(null);
  const [upiIdInput, setUpiIdInput] = useState('');
  const [upiError, setUpiError] = useState('');
  const [savingUpi, setSavingUpi] = useState(false);
  const [printing, setPrinting] = useState(false);
  const [sharing, setSharing] = useState(false);

  const isUpiPayment = (bill?.paymentMethod || '').toLowerCase() === 'upi';

  const loadSettingsAndUpi = useCallback(async () => {
    try {
      const details = await settingsService.getShopDetails();
      const safeDetails = details || {};
      setShopDetails(safeDetails);
      setUpiError('');

      const savedUpi = safeDetails.merchantUpiId ? safeDetails.merchantUpiId.trim() : '';
      setUpiIdInput(savedUpi);

      if (bill && (bill.paymentMethod || '').toLowerCase() === 'upi' && savedUpi) {
        const uri = pdfService.generateUpiUri({
          merchantUpiId: savedUpi,
          shopName: safeDetails.name,
          amount: bill.finalAmount,
          billNumber: bill.billNumber,
        });
        setUpiUri(uri);
      } else {
        setUpiUri(null);
      }
    } catch (e) {
      console.warn('Error loading shop settings for bill:', e);
    }
  }, [bill]);

  useEffect(() => {
    if (visible && bill) {
      loadSettingsAndUpi();
    }
  }, [visible, bill, loadSettingsAndUpi]);

  if (!visible || !bill) {
    return null;
  }

  const handleSaveUpiId = async () => {
    const trimmedUpi = upiIdInput.trim();
    if (!trimmedUpi || !trimmedUpi.includes('@') || /\s/.test(trimmedUpi)) {
      setUpiError('Please enter a valid UPI ID (e.g. yourshop@upi)');
      return;
    }

    try {
      setSavingUpi(true);
      setUpiError('');
      const updatedDetails = {
        ...shopDetails,
        merchantUpiId: trimmedUpi,
      };
      await settingsService.saveShopDetails(updatedDetails);
      setShopDetails(updatedDetails);

      const uri = pdfService.generateUpiUri({
        merchantUpiId: trimmedUpi,
        shopName: updatedDetails.name,
        amount: bill.finalAmount,
        billNumber: bill.billNumber,
      });
      setUpiUri(uri);
    } catch (err) {
      setUpiError(err.message || 'Failed to save UPI ID');
    } finally {
      setSavingUpi(false);
    }
  };

  const handlePrint = async () => {
    try {
      setPrinting(true);
      await pdfService.printInvoice({
        bill,
        items,
        shopDetails,
        upiUri,
      });
    } catch (err) {
      console.error('Print failed:', err);
      Alert.alert('Print Failed', err.message || 'Unable to print invoice.');
    } finally {
      setPrinting(false);
    }
  };

  const handleShare = async () => {
    try {
      setSharing(true);
      const { filePath } = await pdfService.saveInvoicePdfFile({
        bill,
        items,
        shopDetails,
        upiUri,
      });
      await pdfService.shareInvoice({
        filePath,
        billNumber: bill.billNumber,
      });
    } catch (err) {
      console.error('Share failed:', err);
      Alert.alert('Share Failed', err.message || 'Unable to generate PDF invoice.');
    } finally {
      setSharing(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title="Bill Completed Successfully"
      subtitle="Saved permanently to offline database"
      footer={
        <View style={styles.footerRow}>
          <Button
            title="Start New Bill"
            onPress={onStartNewBill}
            variant="primary"
            size="lg"
            icon={<PlusCircle size={20} color={colors.textInverse} />}
            style={styles.startNewBillBtn}
          />
        </View>
      }
    >
      <View style={styles.container}>
        {/* Success Icon */}
        <View style={styles.successIconCircle}>
          <CheckCircle size={44} color={colors.primary} />
        </View>

        {/* Amount */}
        <Text style={styles.grandTotalLabel}>TOTAL AMOUNT PAID</Text>
        <Text style={styles.grandTotalValue}>₹{Number(bill.finalAmount).toFixed(2)}</Text>

        {/* Bill Metadata Card */}
        <View style={styles.metaCard}>
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Invoice No.</Text>
            <Text style={styles.metaValueBold}>{bill.billNumber}</Text>
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Payment Mode</Text>
            <Badge
              label={(bill.paymentMethod || 'cash').toUpperCase()}
              variant="success"
              size="sm"
            />
          </View>
          <View style={styles.metaDivider} />
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Items Billed</Text>
            <Text style={styles.metaValue}>
              {items?.length === 1 ? '1 item' : `${items ? items.length : 0} items`}
            </Text>
          </View>
          {bill.customerName ? (
            <>
              <View style={styles.metaDivider} />
              <View style={styles.metaRow}>
                <Text style={styles.metaLabel}>Customer</Text>
                <Text style={styles.metaValue}>{bill.customerName} {bill.customerPhone ? `(${bill.customerPhone})` : ''}</Text>
              </View>
            </>
          ) : null}
        </View>

        {/* Dynamic UPI Payment QR (shown only when UPI payment is selected) */}
        {isUpiPayment ? (
          upiUri ? (
            <View style={styles.qrContainer}>
              <Text style={styles.qrHeader}>Customer UPI Payment QR</Text>
              <Text style={styles.qrSub}>
                Scan with any UPI app to pay ₹{Number(bill.finalAmount).toFixed(2)}
              </Text>
              <View style={styles.qrWrapper}>
                <QRCode value={upiUri} size={150} />
              </View>
              <Text style={styles.qrMerchant}>{shopDetails.merchantUpiId}</Text>
            </View>
          ) : (
            <View style={styles.upiSetupCard}>
              <View style={styles.upiSetupHeader}>
                <QrCode size={18} color={colors.primary} />
                <Text style={styles.upiSetupTitle}>Enter Merchant UPI ID for QR</Text>
              </View>
              <Text style={styles.upiSetupSub}>
                Add your UPI ID once to show the ₹{Number(bill.finalAmount).toFixed(2)} payment QR code.
              </Text>
              <Input
                value={upiIdInput}
                onChangeText={val => {
                  setUpiIdInput(val);
                  if (upiError) {
                    setUpiError('');
                  }
                }}
                placeholder="e.g. yourshop@upi"
                autoCapitalize="none"
                keyboardType="email-address"
                error={upiError}
                containerStyle={styles.upiInputContainer}
              />
              <Button
                title="Save & Generate QR"
                onPress={handleSaveUpiId}
                variant="primary"
                size="md"
                loading={savingUpi}
              />
            </View>
          )
        ) : null}

        {/* Action Buttons: Print & Share */}
        <View style={styles.actionsRow}>
          <Button
            title="Print Invoice"
            onPress={handlePrint}
            variant="secondary"
            size="md"
            icon={<Printer size={18} color={colors.primary} />}
            loading={printing}
            style={styles.printBtn}
          />
          <Button
            title="Share Receipt"
            onPress={handleShare}
            variant="outline"
            size="md"
            icon={<Share2 size={18} color={colors.text} />}
            loading={sharing}
            style={styles.shareBtn}
          />
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
  },
  successIconCircle: {
    width: 68,
    height: 68,
    borderRadius: radii.full,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: spacing.sm,
    borderWidth: 1.5,
    borderColor: colors.primaryBorder,
  },
  grandTotalLabel: {
    ...typography.captionBold,
    color: colors.textSecondary,
    letterSpacing: 0.5,
  },
  grandTotalValue: {
    ...typography.priceLarge,
    color: colors.primary,
    fontSize: 32,
    marginVertical: spacing.xs,
  },
  metaCard: {
    width: '100%',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    marginVertical: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 4,
  },
  metaDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: 4,
  },
  metaLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  metaValue: {
    ...typography.body,
    color: colors.text,
    fontSize: 13,
  },
  metaValueBold: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 13,
  },
  qrContainer: {
    width: '100%',
    backgroundColor: '#ECFDF5',
    borderRadius: radii.lg,
    padding: spacing.md,
    alignItems: 'center',
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  qrHeader: {
    ...typography.bodyBold,
    color: colors.primaryHover,
    fontSize: 13,
  },
  qrSub: {
    ...typography.caption,
    color: '#065F46',
    marginBottom: spacing.md,
    textAlign: 'center',
  },
  qrWrapper: {
    backgroundColor: '#FFFFFF',
    padding: spacing.md,
    borderRadius: radii.md,
    ...shadows.card,
  },
  qrMerchant: {
    ...typography.captionBold,
    color: colors.textSecondary,
    marginTop: spacing.sm,
  },
  upiSetupCard: {
    width: '100%',
    backgroundColor: colors.primarySubtle,
    borderRadius: radii.lg,
    padding: spacing.md,
    marginBottom: spacing.lg,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  upiSetupHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.xs,
  },
  upiSetupTitle: {
    ...typography.bodyBold,
    color: colors.primaryHover,
    marginLeft: spacing.xs,
    fontSize: 14,
  },
  upiSetupSub: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.md,
  },
  upiInputContainer: {
    marginBottom: spacing.sm,
  },
  actionsRow: {
    flexDirection: 'row',
    width: '100%',
    marginTop: spacing.xs,
  },
  printBtn: {
    flex: 1,
    marginRight: spacing.sm,
    paddingHorizontal: spacing.sm,
  },
  shareBtn: {
    flex: 1,
    paddingHorizontal: spacing.sm,
  },
  footerRow: {
    width: '100%',
  },
  startNewBillBtn: {
    width: '100%',
  },
});

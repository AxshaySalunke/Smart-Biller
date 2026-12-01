import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import DocumentPicker, { types } from 'react-native-document-picker';
import {
  HardDriveDownload,
  UploadCloud,
  FileSpreadsheet,
  RotateCcw,
  ShieldCheck,
  AlertTriangle,
  CheckCircle2,
  Package,
  TrendingUp,
  Boxes,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Card, Button, Modal, Badge } from '../components/common';
import { excelService } from '../services/excelService';
import { settingsService } from '../services/settingsService';

export const BackupRestoreScreen = ({ navigation }) => {
  const [backupInfo, setBackupInfo] = useState({ date: null, filename: null, status: null });
  const [loadingAction, setLoadingAction] = useState(''); // 'export_full', 'export_products', etc.

  // Import / Preview Modal State
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [previewData, setPreviewData] = useState(null);
  const [selectedFilePath, setSelectedFilePath] = useState('');
  const [duplicateHandling, setDuplicateHandling] = useState('skip'); // 'skip' | 'update' | 'new'
  const [importSummaryModal, setImportSummaryModalVisible] = useState(false);
  const [importResults, setImportResults] = useState(null);

  // Restore Modal State
  const [restoreConfirmModal, setRestoreConfirmModal] = useState(false);

  useEffect(() => {
    loadBackupInfo();
  }, []);

  const loadBackupInfo = async () => {
    const info = await settingsService.getLastBackupInfo();
    setBackupInfo(info);
  };

  // Helper for Exporting and Sharing
  const handleExport = async (type) => {
    try {
      setLoadingAction(type);
      let result;
      let title = 'Export';

      if (type === 'full') {
        title = 'Smart Billing Full Backup';
        result = await excelService.exportFullBackup();
      } else if (type === 'products') {
        title = 'Products Catalog Export';
        result = await excelService.exportProductsOnly();
      } else if (type === 'sales') {
        title = 'Sales Report Export';
        result = await excelService.exportSalesReport();
      } else if (type === 'inventory') {
        title = 'Inventory Report Export';
        result = await excelService.exportInventoryReport();
      }

      await loadBackupInfo();

      // Open native Android share sheet (User can save to Google Drive, WhatsApp, Files, Email)
      await excelService.shareExcelFile(result.filePath, title);
    } catch (err) {
      if (err.message && !err.message.includes('User did not share')) {
        Alert.alert('Export Failed', err.message || 'Could not export file');
      }
    } finally {
      setLoadingAction('');
    }
  };

  // Document Picker for Excel Import
  const handlePickExcelFile = async (isForFullRestore = false) => {
    try {
      const res = await DocumentPicker.pick({
        type: [types.xlsx, types.xls, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
        copyTo: 'cachesDirectory',
      });

      const file = res[0];
      const filePath = file.fileCopyUri || file.uri;

      // Normalize file path for android
      const cleanPath = filePath.replace('file://', '');
      setSelectedFilePath(cleanPath);

      if (isForFullRestore) {
        setRestoreConfirmModal(true);
      } else {
        // Preview Product Import
        setLoadingAction('preview_import');
        const preview = await excelService.previewExcelImport(cleanPath);
        setPreviewData(preview);
        setPreviewModalVisible(true);
      }
    } catch (err) {
      if (!DocumentPicker.isCancel(err)) {
        Alert.alert('File Picker Error', err.message || 'Failed to select file');
      }
    } finally {
      setLoadingAction('');
    }
  };

  // Execute Product Import
  const handleExecuteImport = async () => {
    if (!previewData) return;
    try {
      setLoadingAction('executing_import');
      const results = await excelService.executeProductImport({
        validRows: previewData.validRows,
        duplicateRows: previewData.duplicateBarcodeRows,
        duplicateHandling,
      });

      setPreviewModalVisible(false);
      setImportResults(results);
      setImportSummaryModalVisible(true);
    } catch (err) {
      Alert.alert('Import Failed', err.message || 'Could not import products');
    } finally {
      setLoadingAction('');
    }
  };

  // Execute Full Restore
  const handleExecuteRestore = async () => {
    if (!selectedFilePath) return;
    try {
      setLoadingAction('executing_restore');
      setRestoreConfirmModal(false);

      const res = await excelService.restoreFullBackup(selectedFilePath);

      Alert.alert(
        'Restore Complete',
        `Database restored successfully!\n\nProducts: ${res.productsCount}\nBills: ${res.billsCount}\n\nA safety backup was saved: ${res.safetyBackupFilename}`,
        [{ text: 'OK', onPress: () => navigation.goBack() }]
      );
    } catch (err) {
      Alert.alert('Restore Failed', err.message || 'Could not restore backup file');
    } finally {
      setLoadingAction('');
    }
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      {/* Offline Storage Notice Banner */}
      <Card style={styles.warningCard}>
        <View style={styles.warningIconWrapper}>
          <AlertTriangle size={24} color="#B45309" />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.warningTitle}>100% Offline Local Storage</Text>
          <Text style={styles.warningDesc}>
            Your data is stored locally on this device. Export regular backups to prevent data loss if your device is lost, damaged or reset.
          </Text>
        </View>
      </Card>

      {/* Last Backup Status Card */}
      <Card style={styles.statusCard}>
        <View style={styles.statusHeaderRow}>
          <ShieldCheck size={22} color={colors.primary} />
          <Text style={styles.statusCardTitle}>Backup Status</Text>
        </View>

        <View style={styles.metaRow}>
          <Text style={styles.metaLabel}>Last Exported:</Text>
          <Text style={styles.metaValue}>
            {backupInfo.date
              ? new Date(backupInfo.date).toLocaleString('en-IN')
              : 'Never backed up'}
          </Text>
        </View>

        {backupInfo.filename ? (
          <View style={styles.metaRow}>
            <Text style={styles.metaLabel}>Last File:</Text>
            <Text style={styles.metaValue} numberOfLines={1}>
              {backupInfo.filename}
            </Text>
          </View>
        ) : null}
      </Card>

      {/* Backup Exports Section */}
      <Text style={styles.sectionTitle}>Export & Share Data (Excel / XLSX)</Text>

      {/* Export Full Backup Button */}
      <Button
        title="Export Full Backup (.xlsx)"
        onPress={() => handleExport('full')}
        variant="primary"
        size="lg"
        icon={<HardDriveDownload size={20} color={colors.textInverse} />}
        loading={loadingAction === 'full'}
        style={styles.actionBtn}
      />
      <Text style={styles.btnHint}>
        Exports complete workbook with all 6 sheets: Products, Bills, Items, Inventory, Customers & Settings. Can be saved directly to Google Drive.
      </Text>

      <View style={styles.quickExportGrid}>
        <TouchableOpacity
          style={styles.exportSmallCard}
          onPress={() => handleExport('products')}
        >
          <Package size={22} color={colors.primary} />
          <Text style={styles.exportSmallTitle}>Products Only</Text>
          <Text style={styles.exportSmallSub}>Export catalog</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exportSmallCard}
          onPress={() => handleExport('sales')}
        >
          <TrendingUp size={22} color={colors.primary} />
          <Text style={styles.exportSmallTitle}>Sales Report</Text>
          <Text style={styles.exportSmallSub}>Invoices history</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.exportSmallCard}
          onPress={() => handleExport('inventory')}
        >
          <Boxes size={22} color={colors.primary} />
          <Text style={styles.exportSmallTitle}>Stock Report</Text>
          <Text style={styles.exportSmallSub}>Inventory value</Text>
        </TouchableOpacity>
      </View>

      {/* Import & Restore Section */}
      <Text style={[styles.sectionTitle, { marginTop: spacing.xl }]}>Import & Restore</Text>

      {/* Import Products from Excel */}
      <Button
        title="Import Products from Excel"
        onPress={() => handlePickExcelFile(false)}
        variant="secondary"
        size="lg"
        icon={<UploadCloud size={20} color={colors.primary} />}
        loading={loadingAction === 'preview_import'}
        style={styles.actionBtn}
      />
      <Text style={styles.btnHint}>
        Select an Excel (.xlsx) file to preview, validate columns, handle duplicate barcodes, and import new items into your catalog.
      </Text>

      {/* Full Restore Button */}
      <Button
        title="Restore Full Database Backup"
        onPress={() => handlePickExcelFile(true)}
        variant="outline"
        size="lg"
        icon={<RotateCcw size={20} color={colors.danger} />}
        style={[styles.actionBtn, { borderColor: colors.danger }]}
        textStyle={{ color: colors.danger }}
      />
      <Text style={styles.btnHint}>
        Restore full database from an existing Smart Billing backup. An automatic safety backup will be created before restoring.
      </Text>

      {/* Excel Import Preview Modal */}
      {previewData && (
        <Modal
          visible={previewModalVisible}
          onClose={() => setPreviewModalVisible(false)}
          title="Preview Excel Import"
          subtitle={`Sheet: "${previewData.sheetName}" • ${previewData.totalRows} rows found`}
          footer={
            <View style={{ flexDirection: 'row' }}>
              <Button
                title="Cancel"
                onPress={() => setPreviewModalVisible(false)}
                variant="ghost"
                style={{ flex: 1, marginRight: spacing.sm }}
              />
              <Button
                title="Proceed with Import"
                onPress={handleExecuteImport}
                variant="primary"
                loading={loadingAction === 'executing_import'}
                style={{ flex: 2 }}
              />
            </View>
          }
        >
          <ScrollView showsVerticalScrollIndicator={false}>
            {/* Stats Breakdown */}
            <View style={styles.previewStatsRow}>
              <View style={styles.previewStatCol}>
                <Text style={styles.previewStatValue}>{previewData.validCount}</Text>
                <Text style={styles.previewStatLabel}>Valid Items</Text>
              </View>
              <View style={styles.previewStatCol}>
                <Text style={[styles.previewStatValue, { color: colors.warning }]}>
                  {previewData.duplicateCount}
                </Text>
                <Text style={styles.previewStatLabel}>Barcode Matches</Text>
              </View>
              <View style={styles.previewStatCol}>
                <Text style={[styles.previewStatValue, { color: colors.danger }]}>
                  {previewData.invalidCount}
                </Text>
                <Text style={styles.previewStatLabel}>Invalid Rows</Text>
              </View>
            </View>

            {/* Duplicate Barcode Policy Selection */}
            {previewData.duplicateCount > 0 && (
              <View style={styles.policyBox}>
                <Text style={styles.policyTitle}>Duplicate Barcode Handling Policy</Text>
                <Text style={styles.policySub}>
                  {previewData.duplicateCount} items in the Excel file share barcodes with existing products:
                </Text>

                <TouchableOpacity
                  style={[styles.policyOption, duplicateHandling === 'skip' && styles.policyOptionActive]}
                  onPress={() => setDuplicateHandling('skip')}
                >
                  <Text style={[styles.policyOptionText, duplicateHandling === 'skip' && styles.policyOptionTextActive]}>
                    • Skip duplicates (Keep existing products unchanged)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.policyOption, duplicateHandling === 'update' && styles.policyOptionActive]}
                  onPress={() => setDuplicateHandling('update')}
                >
                  <Text style={[styles.policyOptionText, duplicateHandling === 'update' && styles.policyOptionTextActive]}>
                    • Update existing products (Overwrite with Excel data)
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.policyOption, duplicateHandling === 'new' && styles.policyOptionActive]}
                  onPress={() => setDuplicateHandling('new')}
                >
                  <Text style={[styles.policyOptionText, duplicateHandling === 'new' && styles.policyOptionTextActive]}>
                    • Import as new item (Clear barcode to prevent clash)
                  </Text>
                </TouchableOpacity>
              </View>
            )}

            {/* Sample Valid Rows Preview */}
            <Text style={styles.previewSectionHeader}>Sample Valid Rows Preview</Text>
            {previewData.validRows.slice(0, 3).map((r, i) => (
              <View key={i} style={styles.sampleRow}>
                <Text style={styles.sampleName}>{r.name}</Text>
                <Text style={styles.sampleMeta}>
                  {r.barcode ? `Barcode: ${r.barcode} • ` : ''}
                  Selling: ₹{r.sellingPrice} • Stock: {r.stockQuantity}
                </Text>
              </View>
            ))}

            {/* Invalid Rows Explanation */}
            {previewData.invalidRows.length > 0 && (
              <View style={styles.invalidBox}>
                <Text style={styles.invalidTitle}>Invalid Rows (Will be skipped)</Text>
                {previewData.invalidRows.slice(0, 3).map((inv, idx) => (
                  <Text key={idx} style={styles.invalidText}>
                    Row {inv.rowNumber}: {inv.reason}
                  </Text>
                ))}
              </View>
            )}
          </ScrollView>
        </Modal>
      )}

      {/* Import Results Modal */}
      {importResults && (
        <Modal
          visible={importSummaryModal}
          onClose={() => setImportSummaryModalVisible(false)}
          title="Import Summary"
          subtitle="Excel products processed"
          footer={
            <Button
              title="Close"
              onPress={() => {
                setImportSummaryModalVisible(false);
                navigation.navigate('Products');
              }}
              variant="primary"
            />
          }
        >
          <View style={{ alignItems: 'center', paddingVertical: spacing.md }}>
            <CheckCircle2 size={48} color={colors.primary} style={{ marginBottom: spacing.md }} />
            <Text style={styles.importSuccessCount}>{importResults.imported} Products Imported</Text>
            {importResults.updated > 0 && (
              <Text style={styles.importSubCount}>{importResults.updated} Products Updated</Text>
            )}
            {importResults.skipped > 0 && (
              <Text style={styles.importSubCount}>{importResults.skipped} Duplicate Rows Skipped</Text>
            )}
            {importResults.failed > 0 && (
              <Text style={[styles.importSubCount, { color: colors.danger }]}>
                {importResults.failed} Rows Failed
              </Text>
            )}
          </View>
        </Modal>
      )}

      {/* Full Restore Confirmation Dialog */}
      <Modal
        visible={restoreConfirmModal}
        onClose={() => setRestoreConfirmModal(false)}
        title="Confirm Full Database Restore"
        subtitle="This is a destructive operation"
        footer={
          <View style={{ flexDirection: 'row' }}>
            <Button
              title="Cancel"
              onPress={() => setRestoreConfirmModal(false)}
              variant="ghost"
              style={{ flex: 1, marginRight: spacing.sm }}
            />
            <Button
              title="Yes, Restore Data"
              onPress={handleExecuteRestore}
              variant="danger"
              loading={loadingAction === 'executing_restore'}
              style={{ flex: 2 }}
            />
          </View>
        }
      >
        <View style={styles.restoreWarningBox}>
          <AlertTriangle size={32} color={colors.danger} style={{ marginBottom: spacing.sm }} />
          <Text style={styles.restoreWarningTitle}>Warning: Existing Data Will Be Replaced</Text>
          <Text style={styles.restoreWarningText}>
            Restoring from this backup file will overwrite current products, sales history, and bills with the records in the backup.
          </Text>
          <Text style={styles.restoreSafetyNote}>
            🛡️ A safety backup of your current database will be automatically created before restoration proceeds.
          </Text>
        </View>
      </Modal>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  warningCard: {
    flexDirection: 'row',
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
    marginBottom: spacing.lg,
  },
  warningIconWrapper: {
    marginRight: spacing.md,
  },
  warningTitle: {
    ...typography.captionBold,
    color: '#92400E',
    fontSize: 14,
  },
  warningDesc: {
    ...typography.caption,
    color: '#B45309',
    marginTop: 2,
    lineHeight: 18,
  },
  statusCard: {
    marginBottom: spacing.lg,
  },
  statusHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
  },
  statusCardTitle: {
    ...typography.h3,
    color: colors.text,
    marginLeft: spacing.sm,
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 3,
  },
  metaLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  metaValue: {
    ...typography.captionBold,
    color: colors.text,
    maxWidth: 220,
  },
  sectionTitle: {
    ...typography.h3,
    color: colors.text,
    marginBottom: spacing.sm,
  },
  actionBtn: {
    marginBottom: spacing.xs,
  },
  btnHint: {
    ...typography.caption,
    color: colors.textSecondary,
    marginBottom: spacing.lg,
    lineHeight: 16,
  },
  quickExportGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  exportSmallCard: {
    width: '31%',
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    ...shadows.card,
  },
  exportSmallTitle: {
    ...typography.captionBold,
    color: colors.text,
    marginTop: 6,
    textAlign: 'center',
  },
  exportSmallSub: {
    ...typography.caption,
    fontSize: 10,
    color: colors.textSecondary,
    marginTop: 1,
  },
  previewStatsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
  },
  previewStatCol: {
    alignItems: 'center',
    flex: 1,
  },
  previewStatValue: {
    ...typography.h2,
    color: colors.primary,
  },
  previewStatLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  policyBox: {
    backgroundColor: '#FEF3C7',
    borderRadius: radii.md,
    padding: spacing.md,
    marginBottom: spacing.md,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  policyTitle: {
    ...typography.captionBold,
    color: '#92400E',
    fontSize: 13,
  },
  policySub: {
    ...typography.caption,
    color: '#B45309',
    marginTop: 2,
    marginBottom: spacing.sm,
  },
  policyOption: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    borderRadius: radii.sm,
    backgroundColor: '#FFFFFF',
    marginBottom: 4,
  },
  policyOptionActive: {
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primary,
  },
  policyOptionText: {
    ...typography.caption,
    color: colors.text,
  },
  policyOptionTextActive: {
    ...typography.captionBold,
    color: colors.primaryHover,
  },
  previewSectionHeader: {
    ...typography.bodyBold,
    color: colors.text,
    marginVertical: spacing.xs,
  },
  sampleRow: {
    backgroundColor: colors.surfaceMuted,
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginBottom: 4,
  },
  sampleName: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 13,
  },
  sampleMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  invalidBox: {
    backgroundColor: '#FEE2E2',
    padding: spacing.md,
    borderRadius: radii.md,
    marginTop: spacing.md,
  },
  invalidTitle: {
    ...typography.captionBold,
    color: colors.danger,
    marginBottom: 4,
  },
  invalidText: {
    ...typography.caption,
    color: '#991B1B',
  },
  importSuccessCount: {
    ...typography.h2,
    color: colors.primary,
    marginBottom: 4,
  },
  importSubCount: {
    ...typography.body,
    color: colors.textSecondary,
    marginVertical: 2,
  },
  restoreWarningBox: {
    alignItems: 'center',
    paddingVertical: spacing.md,
  },
  restoreWarningTitle: {
    ...typography.h3,
    color: colors.danger,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  restoreWarningText: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.md,
  },
  restoreSafetyNote: {
    ...typography.captionBold,
    color: colors.primaryHover,
    textAlign: 'center',
  },
});

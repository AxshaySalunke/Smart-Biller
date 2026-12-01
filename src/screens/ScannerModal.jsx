import React, { useState, useEffect, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Platform,
  PermissionsAndroid,
  Vibration,
  TextInput,
} from 'react-native';
import { Camera, CameraType } from 'react-native-camera-kit';
import { X, Zap, ZapOff, Keyboard, Camera as CameraIcon } from 'lucide-react-native';
import { colors, spacing, radii, typography } from '../theme';
import { Button } from '../components/common';

export const ScannerModal = ({
  visible,
  onClose,
  onBarcodeScanned,
  title = 'Scan Product QR / Barcode',
}) => {
  const [hasPermission, setHasPermission] = useState(false);
  const [torchMode, setTorchMode] = useState('off');
  const [manualMode, setManualMode] = useState(false);
  const [manualBarcode, setManualBarcode] = useState('');
  const lastScannedTime = useRef(0);
  const lastScannedCode = useRef('');

  useEffect(() => {
    if (visible) {
      checkCameraPermission();
    }
  }, [visible]);

  const checkCameraPermission = async () => {
    if (Platform.OS === 'android') {
      try {
        const granted = await PermissionsAndroid.request(
          PermissionsAndroid.PERMISSIONS.CAMERA,
          {
            title: 'Camera Permission Needed',
            message: 'Smart Billing requires camera access to scan product retail barcodes offline.',
            buttonPositive: 'Allow',
            buttonNegative: 'Cancel',
          }
        );
        setHasPermission(granted === PermissionsAndroid.RESULTS.GRANTED);
      } catch (err) {
        console.warn('Camera permission check error:', err);
        setHasPermission(false);
      }
    } else {
      setHasPermission(true);
    }
  };

  const handleBarcodeRead = event => {
    const code = event.nativeEvent ? event.nativeEvent.codeStringValue : event.codeStringValue;
    if (!code || !code.trim()) return;

    const trimmedCode = code.trim();
    const now = Date.now();

    // Duplicate scan protection / debounce (1.5 seconds)
    if (trimmedCode === lastScannedCode.current && now - lastScannedTime.current < 1500) {
      return;
    }

    lastScannedTime.current = now;
    lastScannedCode.current = trimmedCode;

    // Haptic feedback
    try {
      Vibration.vibrate(80);
    } catch (_) {}

    if (onBarcodeScanned) {
      onBarcodeScanned(trimmedCode);
    }
  };

  const handleManualSubmit = () => {
    if (!manualBarcode.trim()) return;
    const code = manualBarcode.trim();
    setManualBarcode('');
    setManualMode(false);
    if (onBarcodeScanned) {
      onBarcodeScanned(code);
    }
  };

  if (!visible) return null;

  return (
    <View style={styles.overlay}>
      {/* Top Header Controls */}
      <View style={styles.topBar}>
        <TouchableOpacity style={styles.iconButton} onPress={onClose}>
          <X size={24} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>{title}</Text>

        <View style={styles.topRightActions}>
          <TouchableOpacity
            style={[styles.iconButton, torchMode === 'on' && styles.iconButtonActive]}
            onPress={() => setTorchMode(prev => (prev === 'on' ? 'off' : 'on'))}
          >
            {torchMode === 'on' ? <Zap size={22} color={colors.primary} /> : <ZapOff size={22} color="#FFFFFF" />}
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.iconButton, manualMode && styles.iconButtonActive, { marginLeft: spacing.sm }]}
            onPress={() => setManualMode(!manualMode)}
          >
            {manualMode ? <CameraIcon size={22} color={colors.primary} /> : <Keyboard size={22} color="#FFFFFF" />}
          </TouchableOpacity>
        </View>
      </View>

      {/* Main Scanner View or Manual Input */}
      {manualMode ? (
        <View style={styles.manualContainer}>
          <Text style={styles.manualTitle}>Enter Barcode Manually</Text>
          <Text style={styles.manualSubtitle}>
            Type the number printed below the barcode on the product packaging
          </Text>

          <View style={styles.manualInputRow}>
            <TextInput
              style={styles.manualInput}
              value={manualBarcode}
              onChangeText={setManualBarcode}
              placeholder="e.g. 8901030865412"
              placeholderTextColor="#9CA3AF"
              keyboardType="number-pad"
              autoFocus
              onSubmitEditing={handleManualSubmit}
            />
          </View>

          <Button
            title="Search / Add Barcode"
            onPress={handleManualSubmit}
            variant="primary"
            size="lg"
            disabled={!manualBarcode.trim()}
          />
        </View>
      ) : !hasPermission ? (
        <View style={styles.permissionContainer}>
          <CameraIcon size={54} color="#9CA3AF" />
          <Text style={styles.permissionTitle}>Camera Access Required</Text>
          <Text style={styles.permissionDesc}>
            To scan retail barcodes, please grant camera permission or use manual barcode entry.
          </Text>
          <Button
            title="Grant Camera Access"
            onPress={checkCameraPermission}
            variant="primary"
            style={{ marginBottom: spacing.md }}
          />
          <Button
            title="Enter Barcode Manually"
            onPress={() => setManualMode(true)}
            variant="secondary"
          />
        </View>
      ) : (
        <View style={styles.cameraWrapper}>
          <Camera
            style={StyleSheet.absoluteFill}
            cameraType={CameraType.Back}
            scanBarcode={true}
            onReadCode={handleBarcodeRead}
            torchMode={torchMode}
          />

          {/* Viewfinder Overlay Frame */}
          <View style={styles.viewfinderOverlay}>
            <View style={styles.unfocusedContainer} />
            <View style={styles.middleRow}>
              <View style={styles.unfocusedContainer} />
              <View style={styles.scannerBox}>
                <View style={[styles.corner, styles.cornerTL]} />
                <View style={[styles.corner, styles.cornerTR]} />
                <View style={[styles.corner, styles.cornerBL]} />
                <View style={[styles.corner, styles.cornerBR]} />
                <View style={styles.scanLaser} />
              </View>
              <View style={styles.unfocusedContainer} />
            </View>
            <View style={styles.unfocusedContainer}>
              <Text style={styles.instructionText}>
                Align barcode within frame to scan automatically
              </Text>
            </View>
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#0F172A',
    zIndex: 9999,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: Platform.OS === 'ios' ? 50 : 20,
    paddingBottom: spacing.md,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    zIndex: 10,
  },
  headerTitle: {
    ...typography.bodyBold,
    color: '#FFFFFF',
    fontSize: 16,
  },
  topRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: 'rgba(255, 255, 255, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonActive: {
    backgroundColor: '#FFFFFF',
  },
  cameraWrapper: {
    flex: 1,
    position: 'relative',
  },
  viewfinderOverlay: {
    ...StyleSheet.absoluteFillObject,
    flexDirection: 'column',
  },
  unfocusedContainer: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.55)',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
  },
  middleRow: {
    flexDirection: 'row',
    height: 240,
  },
  scannerBox: {
    width: 280,
    height: 240,
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  corner: {
    position: 'absolute',
    width: 24,
    height: 24,
    borderColor: colors.primary,
  },
  cornerTL: {
    top: 0,
    left: 0,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderTopLeftRadius: radii.sm,
  },
  cornerTR: {
    top: 0,
    right: 0,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderTopRightRadius: radii.sm,
  },
  cornerBL: {
    bottom: 0,
    left: 0,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderBottomLeftRadius: radii.sm,
  },
  cornerBR: {
    bottom: 0,
    right: 0,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderBottomRightRadius: radii.sm,
  },
  scanLaser: {
    width: '90%',
    height: 2,
    backgroundColor: colors.primary,
    opacity: 0.8,
  },
  instructionText: {
    ...typography.caption,
    color: '#FFFFFF',
    fontSize: 13,
    textAlign: 'center',
    marginTop: spacing.md,
  },
  manualContainer: {
    flex: 1,
    padding: spacing.xl,
    backgroundColor: colors.surface,
    borderTopLeftRadius: radii.xl,
    borderTopRightRadius: radii.xl,
    justifyContent: 'center',
  },
  manualTitle: {
    ...typography.h2,
    color: colors.text,
    textAlign: 'center',
    marginBottom: spacing.xs,
  },
  manualSubtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
  manualInputRow: {
    marginBottom: spacing.xl,
  },
  manualInput: {
    ...typography.h2,
    fontSize: 22,
    color: colors.text,
    borderWidth: 2,
    borderColor: colors.primary,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.lg,
    textAlign: 'center',
    backgroundColor: '#FFFFFF',
  },
  permissionContainer: {
    flex: 1,
    backgroundColor: colors.surface,
    padding: spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
  permissionTitle: {
    ...typography.h3,
    color: colors.text,
    marginTop: spacing.md,
    marginBottom: spacing.xs,
  },
  permissionDesc: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
    marginBottom: spacing.xl,
  },
});

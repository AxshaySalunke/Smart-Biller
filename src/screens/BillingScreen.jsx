import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  FlatList,
  DeviceEventEmitter,
} from 'react-native';
import {
  QrCode,
  Search,
  Plus,
  Minus,
  Trash2,
  Tag,
  ArrowRight,
  CirclePause,
  Play,
  Clock,
  ChevronRight,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Button, Input, Card, Modal } from '../components/common';
import { productService } from '../services/productService';
import { billingService } from '../services/billingService';
import { settingsService } from '../services/settingsService';
import { pausedBillsService, PAUSED_BILLS_CHANGED_EVENT } from '../services/pausedBillsService';
import {
  normalizeUnit,
  isPieceUnit,
  getSelectableUnitsForProduct,
  getCanonicalDisplayUnit,
  getUnitChipLabel,
  convertQuantity,
  convertUnitPrice,
  formatQuantity,
  formatUnitPrice,
} from '../utils/units';
import { ScannerModal } from './ScannerModal';
import { useTranslation } from '../i18n';

export const BillingScreen = ({ route, navigation }) => {
  const { t, translateCategory, translateUnit } = useTranslation();
  // Cart state
  const [cart, setCart] = useState([]);
  const [billDiscount, setBillDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('cash');

  // Draft Customer state (synced if navigating back from Payment screen)
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  // Scanner Modal
  const [scannerVisible, setScannerVisible] = useState(false);

  // Search Catalog State
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);

  // Manual Item Addition State
  const [showManualForm, setShowManualForm] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualPrice, setManualPrice] = useState('');
  const [manualQty, setManualQty] = useState('1');
  const [manualUnit, setManualUnit] = useState('pcs');
  const [manualError, setManualError] = useState('');
  const [manualSuggestions, setManualSuggestions] = useState([]);
  const [selectedManualProduct, setSelectedManualProduct] = useState(null);

  // Paused Bills State
  const [pausedBills, setPausedBills] = useState([]);
  const [pausedModalVisible, setPausedModalVisible] = useState(false);

  // Settings
  const [billingSettings, setBillingSettings] = useState({});

  const loadPausedBills = useCallback(async () => {
    try {
      const list = await pausedBillsService.getPausedBills();
      setPausedBills(list);
    } catch (err) {
      console.warn('Failed to load paused bills:', err);
    }
  }, []);

  const loadSettings = useCallback(async () => {
    const settings = await settingsService.getBillingSettings();
    setBillingSettings(settings);
    if (settings.defaultPaymentMethod) {
      setPaymentMethod(settings.defaultPaymentMethod);
    }
  }, []);

  useEffect(() => {
    loadSettings();
    loadPausedBills();
    const sub = DeviceEventEmitter.addListener(PAUSED_BILLS_CHANGED_EVENT, list => {
      if (Array.isArray(list)) {
        setPausedBills(
          [...list].sort((a, b) => (Number(b.pausedAt) || 0) - (Number(a.pausedAt) || 0))
        );
      } else {
        loadPausedBills();
      }
    });
    return () => sub.remove();
  }, [loadSettings, loadPausedBills]);

  useEffect(() => {
    if (route.params?.openScanner) {
      setScannerVisible(true);
      navigation.setParams({ openScanner: undefined });
    }
  }, [route.params?.openScanner, navigation]);

  useEffect(() => {
    if (route.params?.openPausedBills) {
      loadPausedBills();
      setPausedModalVisible(true);
      navigation.setParams({ openPausedBills: undefined });
    }
  }, [route.params?.openPausedBills, loadPausedBills, navigation]);

  // Product Search autocomplete
  useEffect(() => {
    if (searchQuery.trim().length > 0) {
      setIsSearching(true);
      const timer = setTimeout(async () => {
        const results = await productService.getProducts({ search: searchQuery });
        setSearchResults(results.slice(0, 6));
        setIsSearching(false);
      }, 150);
      return () => clearTimeout(timer);
    } else {
      setSearchResults([]);
      setIsSearching(false);
    }
  }, [searchQuery]);

  // Manual Product Name catalog autocomplete
  useEffect(() => {
    const query = manualName.trim();
    if (!query || (selectedManualProduct && selectedManualProduct.name === manualName)) {
      setManualSuggestions([]);
      return;
    }

    const timer = setTimeout(async () => {
      const results = await productService.getProducts({ search: query });
      setManualSuggestions(results.slice(0, 6));
    }, 150);
    return () => clearTimeout(timer);
  }, [manualName, selectedManualProduct]);

  // Cart Calculations
  const billSummary = useMemo(() => {
    return billingService.calculateBillTotals(cart, billDiscount);
  }, [cart, billDiscount]);

  const availableManualUnits = useMemo(() => {
    return getSelectableUnitsForProduct(selectedManualProduct);
  }, [selectedManualProduct]);

  // Add product to cart
  const addProductToCart = useCallback(
    product => {
      const rawProductUnit = normalizeUnit(product.unit);
      const productUnit = rawProductUnit || 'pcs';
      const productPrice = Number(product.sellingPrice) || 0;
      setCart(prevCart => {
        const existingIndex = prevCart.findIndex(
          item =>
            item.id === product.id &&
            Number(item.unitPrice) === productPrice &&
            (item.unit || 'pcs') === productUnit
        );
        if (existingIndex > -1) {
          // Increment quantity
          const updated = [...prevCart];
          const current = updated[existingIndex];
          const nextQty = Number(((Number(current.quantity) || 1) + 1).toFixed(3));
          updated[existingIndex] = {
            ...current,
            quantity: nextQty,
            quantityText: String(nextQty),
          };
          return updated;
        } else {
          // Add new item snapshot
          const newItem = {
            id: product.id,
            productId: product.id,
            barcode: product.barcode || '',
            name: product.name,
            productName: product.name,
            unit: productUnit,
            baseUnit: rawProductUnit,
            unitPrice: productPrice,
            baseUnitPrice: productPrice,
            purchasePrice: Number(product.purchasePrice) || 0,
            quantity: 1,
            quantityText: '1',
            discount: 0,
            taxPercentage: Number(product.taxPercentage) || 0,
          };
          return [...prevCart, newItem];
        }
      });
      setSearchQuery('');
      setSearchResults([]);
    },
    []
  );

  useEffect(() => {
    const addedProductId = route.params?.addedProductId;
    if (!addedProductId) {
      return;
    }

    let isActive = true;
    const addSavedProduct = async () => {
      try {
        const product = await productService.getProductById(addedProductId);
        if (isActive && product) {
          addProductToCart(product);
        }
      } catch (err) {
        console.error('Failed to add newly created product to cart:', err);
      } finally {
        navigation.setParams({ addedProductId: undefined });
      }
    };

    addSavedProduct();
    return () => {
      isActive = false;
    };
  }, [route.params?.addedProductId, addProductToCart, navigation]);

  const handleSelectManualProduct = product => {
    const nextUnit = normalizeUnit(product.unit) || 'pcs';
    setSelectedManualProduct(product);
    setManualName(product.name || '');
    setManualPrice(
      product.sellingPrice !== undefined && product.sellingPrice !== null
        ? String(product.sellingPrice)
        : ''
    );
    setManualUnit(nextUnit);
    if (isPieceUnit(nextUnit)) {
      const intQty = Math.max(1, Math.round(Number(manualQty) || 1));
      setManualQty(String(intQty));
    }
    setManualSuggestions([]);
    if (manualError) {
      setManualError('');
    }
  };

  const handleSelectManualUnit = nextUnit => {
    setManualUnit(nextUnit);
    if (isPieceUnit(nextUnit)) {
      const intQty = Math.max(1, Math.round(Number(manualQty) || 1));
      setManualQty(String(intQty));
    }
    if (
      selectedManualProduct &&
      selectedManualProduct.sellingPrice !== undefined &&
      selectedManualProduct.sellingPrice !== null
    ) {
      const baseUnit = normalizeUnit(selectedManualProduct.unit);
      if (baseUnit) {
        const converted = convertUnitPrice(
          Number(selectedManualProduct.sellingPrice) || 0,
          baseUnit,
          nextUnit
        );
        setManualPrice(String(converted));
      }
    }
  };

  const handleManualQtyChange = val => {
    const cleaned = isPieceUnit(manualUnit) ? val.replace(/[^0-9]/g, '') : val;
    setManualQty(cleaned);
    if (manualError) {
      setManualError('');
    }
  };

  const handleManualNameChange = val => {
    setManualName(val);
    if (selectedManualProduct && selectedManualProduct.name !== val) {
      setSelectedManualProduct(null);
    }
    if (manualError) {
      setManualError('');
    }
  };

  // Add manual item directly to cart
  const handleAddManualItem = () => {
    const trimmedName = manualName.trim();
    if (!trimmedName) {
      setManualError(t('billing.errItemName'));
      return;
    }

    const parsedPrice = Number(manualPrice);
    if (manualPrice.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setManualError(t('billing.errValidPrice'));
      return;
    }

    const parsedQty = Number(manualQty);
    if (manualQty.trim() === '' || Number.isNaN(parsedQty) || parsedQty <= 0) {
      setManualError(t('billing.errQtyGreaterZero'));
      return;
    }

    const matchedProduct = selectedManualProduct;
    const baseProductUnit = normalizeUnit(matchedProduct?.unit);
    const resolvedUnit = normalizeUnit(manualUnit) || baseProductUnit || 'pcs';
    const finalQty = isPieceUnit(resolvedUnit) ? Math.max(1, Math.round(parsedQty)) : parsedQty;
    const baseProductPrice =
      matchedProduct && baseProductUnit
        ? Number(matchedProduct.sellingPrice) || parsedPrice
        : parsedPrice;

    if (matchedProduct) {
      setCart(prevCart => {
        const existingIndex = prevCart.findIndex(
          item =>
            item.productId === matchedProduct.id &&
            Number(item.unitPrice) === parsedPrice &&
            (item.unit || 'pcs') === resolvedUnit
        );
        if (existingIndex > -1) {
          const updated = [...prevCart];
          const current = updated[existingIndex];
          const nextQty = Number(((Number(current.quantity) || 1) + finalQty).toFixed(3));
          updated[existingIndex] = {
            ...current,
            quantity: nextQty,
            quantityText: String(nextQty),
          };
          return updated;
        }
        return [
          ...prevCart,
          {
            id: matchedProduct.id,
            productId: matchedProduct.id,
            barcode: matchedProduct.barcode || '',
            name: trimmedName,
            productName: trimmedName,
            unit: resolvedUnit,
            baseUnit: baseProductUnit,
            unitPrice: parsedPrice,
            baseUnitPrice: baseProductPrice,
            purchasePrice: Number(matchedProduct.purchasePrice) || 0,
            quantity: finalQty,
            quantityText: String(finalQty),
            discount: 0,
            taxPercentage: Number(matchedProduct.taxPercentage) || 0,
          },
        ];
      });
    } else {
      const defaultTax = Number(billingSettings.defaultTaxRate) || 0;
      const manualItem = {
        id: `manual-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        productId: '',
        barcode: '',
        name: trimmedName,
        productName: trimmedName,
        unit: resolvedUnit,
        baseUnit: '',
        unitPrice: parsedPrice,
        baseUnitPrice: parsedPrice,
        purchasePrice: 0,
        quantity: finalQty,
        quantityText: String(finalQty),
        discount: 0,
        taxPercentage: defaultTax,
      };
      setCart(prevCart => [...prevCart, manualItem]);
    }

    setManualName('');
    setManualPrice('');
    setManualQty('1');
    setManualUnit('pcs');
    setManualError('');
    setManualSuggestions([]);
    setSelectedManualProduct(null);
    setShowManualForm(false);
  };

  // Barcode scanned handler
  const handleBarcodeScanned = async scannedCode => {
    try {
      const product = await productService.getProductByBarcode(scannedCode);
      if (product) {
        addProductToCart(product);
      } else {
        // Unknown barcode: navigate to Add Product screen
        setScannerVisible(false);
        navigation.navigate('AddEditProduct', {
          initialBarcode: scannedCode,
          returnToBilling: true,
        });
      }
    } catch (error) {
      console.error('Barcode handle error:', error);
    }
  };

  // Update item quantity
  const updateQuantity = (index, delta) => {
    setCart(prevCart => {
      const updated = [...prevCart];
      const item = updated[index];
      const newQty = Number(((Number(item.quantity) || 1) + delta).toFixed(3));
      if (newQty <= 0) {
        return prevCart.filter((_, i) => i !== index);
      }
      updated[index] = {
        ...item,
        quantity: newQty,
        quantityText: String(newQty),
      };
      return updated;
    });
  };

  const setItemQuantityText = (index, rawText) => {
    setCart(prevCart => {
      const updated = [...prevCart];
      const item = updated[index];
      if (!item) return prevCart;
      const unitStr = item.unit || 'pcs';
      const cleaned = isPieceUnit(unitStr)
        ? rawText.replace(/[^0-9]/g, '')
        : rawText.replace(/[^0-9.]/g, '').replace(/(\..*)\./g, '$1');
      const parsed = Number(cleaned);
      updated[index] = {
        ...item,
        quantityText: cleaned,
        quantity: !Number.isNaN(parsed) && parsed > 0 ? parsed : item.quantity,
      };
      return updated;
    });
  };

  const finalizeItemQuantity = index => {
    setCart(prevCart => {
      const updated = [...prevCart];
      const item = updated[index];
      if (!item) return prevCart;
      const parsed = Number(item.quantityText);
      const validQty = !Number.isNaN(parsed) && parsed > 0 ? parsed : Number(item.quantity) || 1;
      const normalizedQty = isPieceUnit(item.unit || 'pcs')
        ? Math.max(1, Math.round(validQty))
        : validQty;
      updated[index] = {
        ...item,
        quantity: normalizedQty,
        quantityText: String(normalizedQty),
      };
      return updated;
    });
  };

  const updateItemUnit = (index, nextUnit) => {
    setCart(prevCart => {
      const updated = [...prevCart];
      const item = updated[index];
      if (!item || item.unit === nextUnit) return prevCart;

      const prevUnit = item.unit || 'pcs';
      const baseUnit = normalizeUnit(item.baseUnit);
      const nextPrice = baseUnit
        ? convertUnitPrice(item.baseUnitPrice ?? item.unitPrice, baseUnit, nextUnit)
        : convertUnitPrice(item.unitPrice, prevUnit, nextUnit);
      const convertedQty = convertQuantity(Number(item.quantity) || 1, prevUnit, nextUnit);
      const nextQty = isPieceUnit(nextUnit)
        ? Math.max(1, Math.round(convertedQty))
        : convertedQty > 0
          ? convertedQty
          : 1;

      updated[index] = {
        ...item,
        unit: nextUnit,
        unitPrice: nextPrice,
        quantity: nextQty,
        quantityText: String(nextQty),
      };
      return updated;
    });
  };

  // Update item discount
  const updateItemDiscount = (index, discountVal) => {
    setCart(prevCart => {
      const updated = [...prevCart];
      updated[index] = {
        ...updated[index],
        discount: Number(discountVal) || 0,
      };
      return updated;
    });
  };

  // Remove item from cart
  const removeItem = index => {
    setCart(prevCart => prevCart.filter((_, i) => i !== index));
  };

  const updateManualField = setter => val => {
    setter(val);
    if (manualError) {
      setManualError('');
    }
  };

  const resetBillState = useCallback(() => {
    setCart([]);
    setBillDiscount('0');
    setPaymentMethod(billingSettings.defaultPaymentMethod || 'cash');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setSearchQuery('');
    setSearchResults([]);
    setShowManualForm(false);
    setManualName('');
    setManualPrice('');
    setManualQty('1');
    setManualUnit('pcs');
    setManualError('');
    setManualSuggestions([]);
    setSelectedManualProduct(null);
  }, [billingSettings.defaultPaymentMethod]);

  useEffect(() => {
    const draft = route.params?.draftPayment;
    if (!draft) {
      return;
    }
    if (draft.billDiscount !== undefined) {
      setBillDiscount(String(draft.billDiscount));
    }
    if (draft.paymentMethod) {
      setPaymentMethod(draft.paymentMethod);
    }
    if (draft.customer) {
      setCustomerName(draft.customer.name || '');
      setCustomerPhone(draft.customer.phone || '');
      setCustomerAddress(draft.customer.address || '');
    }
    navigation.setParams({ draftPayment: undefined });
  }, [route.params?.draftPayment, navigation]);

  useEffect(() => {
    const subscription = DeviceEventEmitter.addListener('BILL_COMPLETED', () => {
      resetBillState();
    });
    return () => subscription.remove();
  }, [resetBillState]);

  useEffect(() => {
    if (route.params?.startNewBill) {
      resetBillState();
      setScannerVisible(false);
      loadSettings();
      navigation.setParams({ startNewBill: undefined });
    }
  }, [route.params?.startNewBill, resetBillState, loadSettings, navigation]);

  // Clear entire cart with confirmation
  const handleClearCart = () => {
    if (cart.length === 0) return;
    Alert.alert(t('billing.clearCartTitle'), t('billing.clearCartMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('billing.clearAll'),
        style: 'destructive',
        onPress: resetBillState,
      },
    ]);
  };

  const normalizeCartItems = useCallback(items => {
    return items.map(item => {
      const parsed = Number(item.quantityText);
      const validQty = !Number.isNaN(parsed) && parsed > 0 ? parsed : Number(item.quantity) || 1;
      const finalQty = isPieceUnit(item.unit || 'pcs')
        ? Math.max(1, Math.round(validQty))
        : validQty;
      return {
        ...item,
        quantity: finalQty,
        quantityText: String(finalQty),
      };
    });
  }, []);

  const handlePauseCurrentBill = async () => {
    if (cart.length === 0) {
      return;
    }

    const normalizedCart = normalizeCartItems(cart);
    await pausedBillsService.pauseBill({
      cart: normalizedCart,
      billDiscount,
      paymentMethod,
      customer: {
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
      },
      totalAmount: billSummary.finalAmount,
    });
    resetBillState();
    Alert.alert(t('billing.billPausedNoticeTitle'), t('billing.billPausedNoticeMsg'));
  };

  const applyResumedBill = pausedBill => {
    if (!pausedBill) {
      return;
    }
    setCart(normalizeCartItems(pausedBill.cart || []));
    setBillDiscount(String(pausedBill.billDiscount || '0'));
    setPaymentMethod(pausedBill.paymentMethod || billingSettings.defaultPaymentMethod || 'cash');
    setCustomerName(pausedBill.customer?.name || '');
    setCustomerPhone(pausedBill.customer?.phone || '');
    setCustomerAddress(pausedBill.customer?.address || '');
    setShowManualForm(false);
    setSearchQuery('');
    setSearchResults([]);
  };

  const handleResumePausedBill = async pausedBill => {
    if (!pausedBill) {
      return;
    }

    const performResume = async pauseActiveFirst => {
      if (pauseActiveFirst && cart.length > 0) {
        await pausedBillsService.pauseBill({
          cart: normalizeCartItems(cart),
          billDiscount,
          paymentMethod,
          customer: {
            name: customerName,
            phone: customerPhone,
            address: customerAddress,
          },
          totalAmount: billSummary.finalAmount,
        });
      }
      const resumed = await pausedBillsService.resumePausedBill(pausedBill.id);
      if (resumed) {
        applyResumedBill(resumed);
      }
      setPausedModalVisible(false);
    };

    if (cart.length > 0) {
      Alert.alert(t('billing.pauseCurrentTitle'), t('billing.pauseCurrentMsg'), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('billing.pauseCurrentAndResume'),
          onPress: () => performResume(true),
        },
      ]);
      return;
    }

    await performResume(false);
  };

  const handleDiscardPausedBill = pausedBill => {
    Alert.alert(t('billing.discardPausedTitle'), t('billing.discardPausedMsg'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('billing.discardBtn'),
        style: 'destructive',
        onPress: () => pausedBillsService.removePausedBill(pausedBill.id),
      },
    ]);
  };

  // Navigate to dedicated payment screen
  const handleProceedToPayment = () => {
    if (cart.length === 0) {
      Alert.alert(t('billing.emptyCartTitle'), t('billing.emptyCartMsg'));
      return;
    }

    const normalizedCart = normalizeCartItems(cart);

    navigation.navigate('Payment', {
      cart: normalizedCart,
      initialBillDiscount: billDiscount,
      initialPaymentMethod: paymentMethod,
      initialCustomer: {
        name: customerName,
        phone: customerPhone,
        address: customerAddress,
      },
    });
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Action Bar */}
        <View style={styles.topBar}>
          {/* Search Input */}
          <View style={styles.searchContainer}>
            <Input
              placeholder={t('billing.searchPlaceholder')}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onClear={() => setSearchQuery('')}
              prefix={<Search size={18} color={colors.textSecondary} />}
              containerStyle={{ marginBottom: 0 }}
              style={styles.searchInput}
            />

            {/* Autocomplete Search Dropdown */}
            {searchResults.length > 0 && (
              <View style={[styles.searchDropdown, shadows.modal]}>
                <FlatList
                  data={searchResults}
                  keyExtractor={item => item.id}
                  keyboardShouldPersistTaps="handled"
                  renderItem={({ item }) => {
                    const productUnit = item.unit || 'pcs';
                    const displayProductUnit = translateUnit(productUnit);
                    return (
                      <TouchableOpacity
                        style={styles.searchResultRow}
                        onPress={() => addProductToCart(item)}
                      >
                        <View style={styles.searchResultInfo}>
                          <Text style={styles.searchResultName} numberOfLines={1}>
                            {item.name}
                          </Text>
                          <Text style={styles.searchResultMeta} numberOfLines={1}>
                            {item.barcode ? `${item.barcode} • ` : ''}
                            {translateCategory(item.category)} • {t('common.stock')}: {item.stockQuantity} {displayProductUnit}
                          </Text>
                        </View>
                        <View style={styles.searchResultRight}>
                          <Text style={styles.searchResultPrice}>
                            ₹{Number(item.sellingPrice).toFixed(2)}
                          </Text>
                          <Text style={styles.searchResultUnit}>/ {displayProductUnit}</Text>
                        </View>
                        <View style={styles.addIconCircle}>
                          <Plus size={16} color={colors.primary} />
                        </View>
                      </TouchableOpacity>
                    );
                  }}
                />
              </View>
            )}
          </View>

          {/* Scan Product Button */}
          <TouchableOpacity
            style={styles.scannerButton}
            onPress={() => setScannerVisible(true)}
            activeOpacity={0.8}
          >
            <QrCode size={18} color={colors.textInverse} />
            <Text style={styles.scannerButtonText}>{t('billing.scanProduct')}</Text>
          </TouchableOpacity>
        </View>

        {/* Paused Bills Banner */}
        {pausedBills.length > 0 && (
          <TouchableOpacity
            style={styles.pausedBanner}
            activeOpacity={0.85}
            onPress={() => setPausedModalVisible(true)}
          >
            <View style={styles.pausedBannerLeft}>
              <CirclePause size={18} color="#B45309" />
              <Text style={styles.pausedBannerText}>
                {pausedBills.length === 1
                  ? t('billing.pausedBannerSingle')
                  : t('billing.pausedBannerPlural', { count: pausedBills.length })}
              </Text>
            </View>
            <View style={styles.pausedBannerAction}>
              <Text style={styles.pausedBannerActionText}>{t('billing.resumeAction')}</Text>
              <ChevronRight size={15} color="#B45309" />
            </View>
          </TouchableOpacity>
        )}

        {/* Cart Item List */}
        <ScrollView
          style={styles.cartList}
          contentContainerStyle={styles.cartListContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {(cart.length === 0 || showManualForm) && (
            <Card style={styles.manualCard}>
              <View style={styles.manualCardHeader}>
                <View style={styles.manualHeaderLeft}>
                  <View style={styles.manualIconBadge}>
                    <Plus size={18} color={colors.primary} />
                  </View>
                  <View style={styles.manualHeaderTextWrap}>
                    <Text style={styles.manualCardTitle}>{t('billing.addManualTitle')}</Text>
                    <Text style={styles.manualCardSubtitle}>{t('billing.addManualSubtitle')}</Text>
                  </View>
                </View>
                {cart.length > 0 && (
                  <TouchableOpacity onPress={() => setShowManualForm(false)}>
                    <Text style={styles.manualHideText}>{t('common.hide')}</Text>
                  </TouchableOpacity>
                )}
              </View>

              {manualError ? (
                <View style={styles.manualErrorBox}>
                  <Text style={styles.manualErrorText}>{manualError}</Text>
                </View>
              ) : null}

              <View style={styles.manualNameWrapper}>
                <Input
                  label={t('billing.productNameLabel')}
                  placeholder={t('billing.productNamePlaceholder')}
                  value={manualName}
                  onChangeText={handleManualNameChange}
                  onClear={() => handleManualNameChange('')}
                />

                {manualSuggestions.length > 0 && (
                  <View style={[styles.manualSuggestionsDropdown, shadows.modal]}>
                    <ScrollView
                      nestedScrollEnabled
                      keyboardShouldPersistTaps="handled"
                      style={styles.manualSuggestionsScroll}
                    >
                      {manualSuggestions.map(item => {
                        const productUnit = item.unit || 'pcs';
                        const displayProductUnit = translateUnit(productUnit);
                        return (
                          <TouchableOpacity
                            key={item.id}
                            style={styles.searchResultRow}
                            onPress={() => handleSelectManualProduct(item)}
                          >
                            <View style={styles.manualSuggestionInfo}>
                              <Text style={styles.searchResultName} numberOfLines={1}>
                                {item.name}
                              </Text>
                              <Text style={styles.searchResultMeta} numberOfLines={1}>
                                {item.barcode ? `${item.barcode} • ` : ''}
                                {translateCategory(item.category)} • {t('common.stock')}: {item.stockQuantity} {displayProductUnit}
                              </Text>
                            </View>
                            <View style={styles.searchResultRight}>
                              <Text style={styles.searchResultPrice}>
                                ₹{Number(item.sellingPrice).toFixed(2)}
                              </Text>
                              <Text style={styles.searchResultUnit}>/ {displayProductUnit}</Text>
                            </View>
                          </TouchableOpacity>
                        );
                      })}
                    </ScrollView>
                  </View>
                )}
              </View>

              <View style={styles.manualRow}>
                <Input
                  label={t('billing.pricePerUnitLabel', { unit: translateUnit(manualUnit || 'pcs') })}
                  placeholder={t('billing.pricePlaceholder')}
                  value={manualPrice}
                  onChangeText={updateManualField(setManualPrice)}
                  keyboardType="decimal-pad"
                  containerStyle={styles.manualPriceInput}
                />
                <Input
                  label={
                    isPieceUnit(manualUnit)
                      ? t('billing.countLabel', { unit: translateUnit(manualUnit || 'pcs') })
                      : t('billing.quantityLabel', { unit: translateUnit(manualUnit || 'pcs') })
                  }
                  placeholder={t('billing.quantityPlaceholder')}
                  value={manualQty}
                  onChangeText={handleManualQtyChange}
                  keyboardType={isPieceUnit(manualUnit) ? 'number-pad' : 'decimal-pad'}
                  containerStyle={styles.manualQtyInput}
                />
              </View>

              <Text style={styles.manualUnitLabel}>
                {t('billing.unitLabel')}
                {selectedManualProduct?.unit
                  ? t('billing.productUnitHint', { unit: translateUnit(selectedManualProduct.unit) })
                  : t('billing.allUnitsHint')}
              </Text>
              <View style={styles.manualUnitRow}>
                {availableManualUnits.map(u => {
                  const active = manualUnit === u;
                  const unitLabel = translateUnit(u) || getUnitChipLabel(u);
                  return (
                    <TouchableOpacity
                      key={u}
                      style={[styles.unitChip, active && styles.unitChipActive]}
                      onPress={() => handleSelectManualUnit(u)}
                    >
                      <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>
                        {unitLabel}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button
                title={t('billing.addToBill')}
                onPress={handleAddManualItem}
                variant="primary"
                size="md"
                icon={<Plus size={18} color={colors.textInverse} />}
              />
            </Card>
          )}

          {cart.length > 0 && (
            <>
              {/* Cart Header */}
              <View style={styles.cartHeaderRow}>
                <Text style={styles.cartSectionTitle}>
                  {t('billing.itemsInBill', { count: cart.length })}
                </Text>
                <View style={styles.cartHeaderActions}>
                  {!showManualForm && (
                    <TouchableOpacity
                      style={styles.addManualChip}
                      onPress={() => setShowManualForm(true)}
                    >
                      <Plus size={14} color={colors.primary} />
                      <Text style={styles.addManualChipText}>{t('billing.addManually')}</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={handleClearCart}>
                    <Text style={styles.clearCartText}>{t('billing.clearAll')}</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Cart Items List */}
              {cart.map((item, index) => {
                const itemUnit = item.unit || 'pcs';
                const displayUnit = getCanonicalDisplayUnit(itemUnit);
                const localizedDisplayUnit = translateUnit(displayUnit);
                const localizedItemUnit = translateUnit(itemUnit);
                const isConvertedDisplay = displayUnit !== itemUnit;
                const displayQty = isConvertedDisplay
                  ? convertQuantity(item.quantity, itemUnit, displayUnit)
                  : Number(item.quantity) || 0;
                const displayUnitPrice = isConvertedDisplay
                  ? convertUnitPrice(item.unitPrice, itemUnit, displayUnit)
                  : Number(item.unitPrice) || 0;
                const itemTotal = Number(item.quantity) * Number(item.unitPrice) - Number(item.discount || 0);
                const selectableUnits = getSelectableUnitsForProduct(
                  item.baseUnit ? { unit: item.baseUnit } : null
                );
                const pieceMode = isPieceUnit(itemUnit);
                return (
                  <Card key={`${item.id}-${index}`} style={styles.cartItemCard}>
                    <View style={styles.cartItemTop}>
                      <View style={styles.cartItemInfo}>
                        <View style={styles.itemTitleRow}>
                          <Text style={styles.itemName}>{item.name}</Text>
                          <View style={styles.itemUnitBadge}>
                            <Text style={styles.itemUnitBadgeText}>{localizedDisplayUnit}</Text>
                          </View>
                        </View>
                        <Text style={styles.itemMeta}>
                          {isConvertedDisplay ? `${formatQuantity(displayQty)} ${localizedDisplayUnit} • ` : ''}
                          ₹{formatUnitPrice(displayUnitPrice)} / {localizedDisplayUnit}
                          {item.taxPercentage > 0 ? ` • ${t('common.gstTax')} ${item.taxPercentage}%` : ''}
                        </Text>
                      </View>

                      {/* Line Item Total */}
                      <Text style={styles.itemTotalAmount}>₹{Math.max(0, itemTotal).toFixed(2)}</Text>

                      {/* Remove Button */}
                      <TouchableOpacity
                        onPress={() => removeItem(index)}
                        style={styles.deleteButton}
                        hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                      >
                        <Trash2 size={16} color={colors.danger} />
                      </TouchableOpacity>
                    </View>

                    {/* Unit Selector (shown for convertible/missing-unit products) */}
                    {selectableUnits.length > 1 && (
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={styles.cartUnitRow}
                        keyboardShouldPersistTaps="handled"
                      >
                        {selectableUnits.map(u => {
                          const active = itemUnit === u;
                          const unitLabel = translateUnit(u) || getUnitChipLabel(u);
                          return (
                            <TouchableOpacity
                              key={u}
                              style={[styles.cartUnitChip, active && styles.cartUnitChipActive]}
                              onPress={() => updateItemUnit(index, u)}
                            >
                              <Text
                                style={[
                                  styles.cartUnitChipText,
                                  active && styles.cartUnitChipTextActive,
                                ]}
                              >
                                {unitLabel}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                    )}

                    {/* Quantity Selector & Item Discount */}
                    <View style={styles.cartItemBottom}>
                      {/* Quantity Stepper */}
                      <View style={styles.stepperContainer}>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => updateQuantity(index, -1)}
                        >
                          <Minus size={16} color={colors.text} />
                        </TouchableOpacity>
                        <View style={styles.stepValueWrap}>
                          <TextInput
                            value={item.quantityText ?? String(item.quantity)}
                            onChangeText={val => setItemQuantityText(index, val)}
                            onEndEditing={() => finalizeItemQuantity(index)}
                            keyboardType={pieceMode ? 'number-pad' : 'decimal-pad'}
                            selectTextOnFocus
                            style={styles.stepQtyInput}
                          />
                          <Text style={styles.stepUnit}>{localizedItemUnit}</Text>
                        </View>
                        <TouchableOpacity
                          style={styles.stepBtn}
                          onPress={() => updateQuantity(index, 1)}
                        >
                          <Plus size={16} color={colors.text} />
                        </TouchableOpacity>
                      </View>

                      {/* Optional Item Discount */}
                      {billingSettings.allowItemDiscount !== false && (
                        <View style={styles.itemDiscountWrapper}>
                          <Tag size={14} color={colors.textSecondary} style={{ marginRight: 4 }} />
                          <Text style={styles.discLabel}>{t('billing.discLabel')}</Text>
                          <Input
                            placeholder="0"
                            value={item.discount ? String(item.discount) : ''}
                            onChangeText={val => updateItemDiscount(index, val)}
                            keyboardType="decimal-pad"
                            containerStyle={{ marginBottom: 0, width: 60 }}
                            style={styles.itemDiscInput}
                            inputStyle={{ paddingVertical: 2, fontSize: 13, textAlign: 'center' }}
                          />
                        </View>
                      )}
                    </View>
                  </Card>
                );
              })}
            </>
          )}
        </ScrollView>

        {/* Bottom Checkout Summary Bar */}
        {cart.length > 0 && (
          <View style={[styles.bottomBar, shadows.modal]}>
            <View style={styles.summaryBreakdown}>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>{t('billing.subtotalLabel')}</Text>
                <Text style={styles.summaryValue}>₹{billSummary.subtotal.toFixed(2)}</Text>
              </View>
              {billSummary.itemDiscountTotal + billSummary.billDiscount > 0 && (
                <View style={styles.summaryLine}>
                  <Text style={styles.summaryLabel}>{t('billing.totalDiscountsLabel')}</Text>
                  <Text style={[styles.summaryValue, { color: colors.danger }]}>
                    -₹{(billSummary.itemDiscountTotal + billSummary.billDiscount).toFixed(2)}
                  </Text>
                </View>
              )}
              {billSummary.taxTotal > 0 && (
                <View style={styles.summaryLine}>
                  <Text style={styles.summaryLabel}>{t('billing.gstTaxLabel')}</Text>
                  <Text style={styles.summaryValue}>+₹{billSummary.taxTotal.toFixed(2)}</Text>
                </View>
              )}
            </View>

            <View style={styles.grandTotalRow}>
              <Text style={styles.grandTotalSub}>{t('billing.totalPayable')}</Text>
              <Text style={styles.grandTotalText}>₹{billSummary.finalAmount.toFixed(2)}</Text>
            </View>

            <View style={styles.checkoutActionRow}>
              <TouchableOpacity
                style={styles.pauseBillButton}
                onPress={handlePauseCurrentBill}
                activeOpacity={0.8}
              >
                <CirclePause size={18} color="#B45309" />
                <Text style={styles.pauseBillButtonText} numberOfLines={1}>
                  {t('billing.pauseBill')}
                </Text>
              </TouchableOpacity>

              <Button
                title={t('billing.proceedToPayment')}
                onPress={handleProceedToPayment}
                variant="primary"
                size="lg"
                icon={<ArrowRight size={18} color={colors.textInverse} />}
                style={styles.completeBillButton}
              />
            </View>
          </View>
        )}

        {/* Paused Bills Modal */}
        <Modal
          visible={pausedModalVisible}
          onClose={() => setPausedModalVisible(false)}
          title={t('billing.pausedModalTitle')}
          subtitle={t('billing.pausedModalSub')}
        >
          <View>
            {pausedBills.map(paused => {
              const firstNames = (paused.cart || [])
                .slice(0, 2)
                .map(i => i.name)
                .filter(Boolean)
                .join(', ');
              const extraCount = Math.max(0, (paused.cart || []).length - 2);
              const itemsPreview =
                extraCount > 0
                  ? `${firstNames} ${t('billing.pausedItemsMore', { count: extraCount })}`
                  : firstNames;
              const timeStr = paused.pausedAt
                ? new Date(paused.pausedAt).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : '';

              return (
                <View key={paused.id} style={styles.pausedItemCard}>
                  <View style={styles.pausedItemHeader}>
                    <View style={styles.pausedItemTitleWrap}>
                      <Text style={styles.pausedCustomerName} numberOfLines={1}>
                        {paused.customer?.name ? paused.customer.name : t('home.walkInCustomer')}
                      </Text>
                      <View style={styles.pausedTimeRow}>
                        <Clock size={12} color={colors.textSecondary} />
                        <Text style={styles.pausedTimeText}>
                          {timeStr} • {paused.itemCount}{' '}
                          {paused.itemCount === 1 ? t('common.item') : t('common.items')}
                        </Text>
                      </View>
                    </View>
                    <Text style={styles.pausedAmountText}>
                      ₹{Number(paused.totalAmount || 0).toFixed(2)}
                    </Text>
                  </View>

                  {itemsPreview ? (
                    <Text style={styles.pausedItemsPreview} numberOfLines={1}>
                      {itemsPreview}
                    </Text>
                  ) : null}

                  <View style={styles.pausedCardActions}>
                    <TouchableOpacity
                      style={styles.discardPausedBtn}
                      onPress={() => handleDiscardPausedBill(paused)}
                    >
                      <Trash2 size={16} color={colors.danger} />
                    </TouchableOpacity>
                    <Button
                      title={t('billing.resumeBtn')}
                      onPress={() => handleResumePausedBill(paused)}
                      variant="primary"
                      size="sm"
                      icon={<Play size={14} color={colors.textInverse} />}
                      style={styles.resumePausedBtn}
                    />
                  </View>
                </View>
              );
            })}
          </View>
        </Modal>

        {/* Scanner Modal */}
        <ScannerModal
          visible={scannerVisible}
          onClose={() => setScannerVisible(false)}
          onBarcodeScanned={code => {
            setScannerVisible(false);
            handleBarcodeScanned(code);
          }}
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
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
    zIndex: 20,
  },
  searchContainer: {
    flex: 1,
    position: 'relative',
    marginRight: spacing.sm,
  },
  searchInput: {
    minHeight: 46,
    backgroundColor: colors.surfaceMuted,
  },
  searchDropdown: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    maxHeight: 280,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    zIndex: 100,
  },
  searchResultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  searchResultName: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
  },
  searchResultInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  searchResultMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  searchResultRight: {
    alignItems: 'flex-end',
    marginRight: spacing.sm,
  },
  searchResultPrice: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 15,
  },
  searchResultUnit: {
    ...typography.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  addIconCircle: {
    width: 28,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.primarySubtle,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scannerButton: {
    flexDirection: 'row',
    height: 46,
    paddingHorizontal: spacing.md,
    borderRadius: radii.md,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    ...shadows.button,
  },
  scannerButtonText: {
    ...typography.captionBold,
    color: colors.textInverse,
    fontSize: 13,
    marginLeft: 6,
  },
  cartList: {
    flex: 1,
    padding: spacing.lg,
  },
  cartListContent: {
    paddingBottom: spacing.xxxl,
  },
  manualCard: {
    padding: spacing.lg,
    marginBottom: spacing.lg,
  },
  manualCardHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  manualHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: spacing.sm,
  },
  manualHeaderTextWrap: {
    flex: 1,
  },
  manualIconBadge: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  manualCardTitle: {
    ...typography.h3,
    color: colors.text,
    fontSize: 16,
  },
  manualCardSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  manualHideText: {
    ...typography.captionBold,
    color: colors.textSecondary,
    paddingVertical: 4,
  },
  manualErrorBox: {
    backgroundColor: colors.dangerLight,
    borderRadius: radii.sm,
    padding: spacing.sm,
    marginBottom: spacing.md,
  },
  manualErrorText: {
    ...typography.captionBold,
    color: colors.danger,
  },
  manualRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  manualNameWrapper: {
    position: 'relative',
    zIndex: 15,
  },
  manualSuggestionsDropdown: {
    marginTop: -spacing.sm,
    marginBottom: spacing.md,
    maxHeight: 220,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    overflow: 'hidden',
  },
  manualSuggestionsScroll: {
    maxHeight: 220,
  },
  manualSuggestionInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  manualPriceInput: {
    flex: 1,
    marginRight: spacing.sm,
  },
  manualQtyInput: {
    width: 110,
  },
  manualUnitLabel: {
    ...typography.captionBold,
    color: colors.text,
    marginBottom: spacing.xs,
  },
  manualUnitRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginBottom: spacing.lg,
  },
  unitChip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.xs,
    marginBottom: spacing.xs,
  },
  unitChipActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  unitChipText: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  unitChipTextActive: {
    color: colors.primary,
  },
  cartHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  cartHeaderActions: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  addManualChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radii.full,
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    marginRight: spacing.md,
  },
  addManualChipText: {
    ...typography.captionBold,
    color: colors.primary,
    marginLeft: 4,
  },
  cartSectionTitle: {
    ...typography.h3,
    color: colors.text,
  },
  clearCartText: {
    ...typography.captionBold,
    color: colors.danger,
  },
  cartItemCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cartItemTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  cartItemInfo: {
    flex: 1,
    marginRight: spacing.sm,
  },
  itemTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  itemName: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 15,
    marginRight: spacing.xs,
  },
  itemUnitBadge: {
    backgroundColor: colors.primarySubtle,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
    borderRadius: radii.full,
    paddingHorizontal: 8,
    paddingVertical: 1,
  },
  itemUnitBadgeText: {
    ...typography.captionBold,
    color: colors.primary,
    fontSize: 11,
  },
  itemMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  itemTotalAmount: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 16,
    marginRight: spacing.md,
  },
  deleteButton: {
    padding: 4,
  },
  cartItemBottom: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  cartUnitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: spacing.sm,
  },
  cartUnitChip: {
    paddingHorizontal: spacing.sm,
    paddingVertical: 4,
    borderRadius: radii.full,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    marginRight: spacing.xs,
  },
  cartUnitChipActive: {
    backgroundColor: colors.primarySubtle,
    borderColor: colors.primary,
  },
  cartUnitChipText: {
    ...typography.captionBold,
    color: colors.textSecondary,
    fontSize: 11,
  },
  cartUnitChipTextActive: {
    color: colors.primary,
  },
  stepperContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  stepBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  stepValueWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  stepQtyInput: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
    minWidth: 36,
    maxWidth: 68,
    paddingVertical: 2,
    paddingHorizontal: 4,
    textAlign: 'center',
  },
  stepUnit: {
    ...typography.captionBold,
    color: colors.textSecondary,
    fontSize: 12,
    marginRight: 4,
  },
  itemDiscountWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  discLabel: {
    ...typography.caption,
    color: colors.textSecondary,
    marginRight: 4,
  },
  itemDiscInput: {
    minHeight: 32,
    paddingHorizontal: 6,
  },
  bottomBar: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  summaryBreakdown: {
    marginBottom: spacing.sm,
    paddingBottom: spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  summaryLine: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginVertical: 1,
  },
  summaryLabel: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  summaryValue: {
    ...typography.captionBold,
    color: colors.text,
  },
  checkoutActionRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  grandTotalRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  grandTotalSub: {
    ...typography.captionBold,
    color: colors.textSecondary,
    fontSize: 11,
    letterSpacing: 0.5,
  },
  grandTotalText: {
    ...typography.priceLarge,
    color: colors.primary,
    fontSize: 22,
  },
  pauseBillButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#FEF7E6',
    borderWidth: 1,
    borderColor: '#FDE6A8',
    borderRadius: radii.md,
    height: 48,
    paddingHorizontal: spacing.md,
    marginRight: spacing.sm,
  },
  pauseBillButtonText: {
    ...typography.bodyBold,
    color: '#B45309',
    fontSize: 14,
    marginLeft: 6,
  },
  completeBillButton: {
    flex: 1,
  },
  pausedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#FEF9E7',
    borderBottomWidth: 1,
    borderBottomColor: '#FDE6A8',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm + 2,
  },
  pausedBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  pausedBannerText: {
    ...typography.captionBold,
    color: '#92400E',
    fontSize: 13,
    marginLeft: spacing.sm,
  },
  pausedBannerAction: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pausedBannerActionText: {
    ...typography.captionBold,
    color: '#B45309',
    fontSize: 13,
    marginRight: 2,
  },
  pausedItemCard: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    marginBottom: spacing.sm + 2,
  },
  pausedItemHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  pausedItemTitleWrap: {
    flex: 1,
    marginRight: spacing.sm,
  },
  pausedCustomerName: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 15,
  },
  pausedTimeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  pausedTimeText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  pausedAmountText: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 16,
  },
  pausedItemsPreview: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  pausedCardActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    marginTop: spacing.sm,
    paddingTop: spacing.xs,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  discardPausedBtn: {
    width: 36,
    height: 36,
    borderRadius: radii.sm,
    backgroundColor: '#FEE2E2',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  resumePausedBtn: {
    minWidth: 110,
  },
});

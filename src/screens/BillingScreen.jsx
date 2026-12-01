import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  SafeAreaView,
  Alert,
  FlatList,
} from 'react-native';
import {
  QrCode,
  Search,
  Plus,
  Minus,
  Trash2,
  Tag,
  User,
  CreditCard,
  Banknote,
  Smartphone,
  Layers,
  ChevronDown,
  ChevronUp,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Button, Input, Card, Badge } from '../components/common';
import { productService } from '../services/productService';
import { billingService } from '../services/billingService';
import { settingsService } from '../services/settingsService';
import { ScannerModal } from './ScannerModal';
import { AddEditProductModal } from './AddEditProductModal';
import { BillSuccessModal } from './BillSuccessModal';

const PAYMENT_METHODS = [
  { id: 'cash', label: 'Cash', icon: Banknote },
  { id: 'upi', label: 'UPI', icon: Smartphone },
  { id: 'card', label: 'Card', icon: CreditCard },
  { id: 'other', label: 'Other', icon: Layers },
];

const MANUAL_UNITS = ['pcs', 'kg', 'gm', 'ltr', 'ml', 'box', 'strip', 'bag'];

export const BillingScreen = ({ route, navigation }) => {
  // Cart state
  const [cart, setCart] = useState([]);
  const [billDiscount, setBillDiscount] = useState('0');
  const [paymentMethod, setPaymentMethod] = useState('cash');

  // Customer state
  const [showCustomerFields, setShowCustomerFields] = useState(false);
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  // Modals & Scanner
  const [scannerVisible, setScannerVisible] = useState(false);
  const [addProductModalVisible, setAddProductModalVisible] = useState(false);
  const [unrecognizedBarcode, setUnrecognizedBarcode] = useState('');
  const [successModalVisible, setSuccessModalVisible] = useState(false);
  const [lastCreatedBill, setLastCreatedBill] = useState(null);
  const [lastCreatedItems, setLastCreatedItems] = useState([]);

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

  // Settings
  const [billingSettings, setBillingSettings] = useState({});

  useEffect(() => {
    loadSettings();
  }, []);

  useEffect(() => {
    if (route.params?.openScanner) {
      setScannerVisible(true);
      navigation.setParams({ openScanner: undefined });
    }
  }, [route.params?.openScanner, navigation]);

  const loadSettings = async () => {
    const settings = await settingsService.getBillingSettings();
    setBillingSettings(settings);
    if (settings.defaultPaymentMethod) {
      setPaymentMethod(settings.defaultPaymentMethod);
    }
  };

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

  // Add product to cart
  const addProductToCart = useCallback(
    product => {
      setCart(prevCart => {
        const existingIndex = prevCart.findIndex(item => item.id === product.id);
        if (existingIndex > -1) {
          // Increment quantity
          const updated = [...prevCart];
          const current = updated[existingIndex];
          updated[existingIndex] = {
            ...current,
            quantity: (Number(current.quantity) || 1) + 1,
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
            unit: product.unit || 'pcs',
            unitPrice: Number(product.sellingPrice) || 0,
            purchasePrice: Number(product.purchasePrice) || 0,
            quantity: 1,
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

  const handleSelectManualProduct = product => {
    setSelectedManualProduct(product);
    setManualName(product.name || '');
    setManualPrice(
      product.sellingPrice !== undefined && product.sellingPrice !== null
        ? String(product.sellingPrice)
        : ''
    );
    setManualUnit(product.unit || 'pcs');
    setManualSuggestions([]);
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
      setManualError('Please enter an item name');
      return;
    }

    const parsedPrice = Number(manualPrice);
    if (manualPrice.trim() === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
      setManualError('Please enter a valid price');
      return;
    }

    const parsedQty = Number(manualQty);
    if (manualQty.trim() === '' || Number.isNaN(parsedQty) || parsedQty <= 0) {
      setManualError('Quantity must be greater than 0');
      return;
    }

    const matchedProduct = selectedManualProduct;
    if (matchedProduct) {
      setCart(prevCart => {
        const existingIndex = prevCart.findIndex(
          item => item.productId === matchedProduct.id && Number(item.unitPrice) === parsedPrice
        );
        if (existingIndex > -1) {
          const updated = [...prevCart];
          const current = updated[existingIndex];
          updated[existingIndex] = {
            ...current,
            quantity: (Number(current.quantity) || 1) + parsedQty,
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
            unit: manualUnit || matchedProduct.unit || 'pcs',
            unitPrice: parsedPrice,
            purchasePrice: Number(matchedProduct.purchasePrice) || 0,
            quantity: parsedQty,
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
        unit: manualUnit || 'pcs',
        unitPrice: parsedPrice,
        purchasePrice: 0,
        quantity: parsedQty,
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
        // Unknown barcode: prompt quick product creation
        setScannerVisible(false);
        setUnrecognizedBarcode(scannedCode);
        setAddProductModalVisible(true);
      }
    } catch (error) {
      console.error('Barcode handle error:', error);
    }
  };

  // When unknown product is saved from modal
  const handleProductCreated = newProduct => {
    if (newProduct) {
      addProductToCart(newProduct);
    }
  };

  // Update item quantity
  const updateQuantity = (index, delta) => {
    setCart(prevCart => {
      const updated = [...prevCart];
      const item = updated[index];
      const newQty = (Number(item.quantity) || 1) + delta;
      if (newQty <= 0) {
        return prevCart.filter((_, i) => i !== index);
      }
      updated[index] = { ...item, quantity: newQty };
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

  const resetBillState = () => {
    setCart([]);
    setBillDiscount('0');
    setCustomerName('');
    setCustomerPhone('');
    setCustomerAddress('');
    setShowManualForm(false);
    setManualName('');
    setManualPrice('');
    setManualQty('1');
    setManualUnit('pcs');
    setManualError('');
    setManualSuggestions([]);
    setSelectedManualProduct(null);
  };

  // Clear entire cart with confirmation
  const handleClearCart = () => {
    if (cart.length === 0) return;
    Alert.alert('Clear Cart', 'Are you sure you want to remove all items from the current bill?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Clear All',
        style: 'destructive',
        onPress: resetBillState,
      },
    ]);
  };

  // Checkout and persist bill
  const handleCheckout = async () => {
    if (cart.length === 0) {
      Alert.alert('Empty Cart', 'Please add products before checking out.');
      return;
    }

    try {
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

      // Save snapshots for success modal
      setLastCreatedBill(bill);
      setLastCreatedItems(billSummary.items);

      // Open success modal
      setSuccessModalVisible(true);
    } catch (err) {
      Alert.alert('Checkout Failed', err.message || 'Could not save bill');
    }
  };

  const handleStartNewBill = () => {
    setSuccessModalVisible(false);
    resetBillState();
    setLastCreatedBill(null);
    setLastCreatedItems([]);
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Action Bar */}
        <View style={styles.topBar}>
          {/* Search Input */}
          <View style={styles.searchContainer}>
            <Input
              placeholder="Search catalog..."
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
                  renderItem={({ item }) => (
                    <TouchableOpacity
                      style={styles.searchResultRow}
                      onPress={() => addProductToCart(item)}
                    >
                      <View style={{ flex: 1 }}>
                        <Text style={styles.searchResultName}>{item.name}</Text>
                        <Text style={styles.searchResultMeta}>
                          {item.barcode ? `${item.barcode} • ` : ''}
                          {item.category} • Stock: {item.stockQuantity}
                        </Text>
                      </View>
                      <Text style={styles.searchResultPrice}>₹{Number(item.sellingPrice).toFixed(2)}</Text>
                      <View style={styles.addIconCircle}>
                        <Plus size={16} color={colors.primary} />
                      </View>
                    </TouchableOpacity>
                  )}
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
            <Text style={styles.scannerButtonText}>Scan Product</Text>
          </TouchableOpacity>
        </View>

        {/* Cart Item List */}
        <ScrollView
          style={styles.cartList}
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
                    <Text style={styles.manualCardTitle}>Add Product Manually</Text>
                    <Text style={styles.manualCardSubtitle}>
                      Enter item details below, search catalog, or tap Scan Product above
                    </Text>
                  </View>
                </View>
                {cart.length > 0 && (
                  <TouchableOpacity onPress={() => setShowManualForm(false)}>
                    <Text style={styles.manualHideText}>Hide</Text>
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
                  label="Product / Item Name *"
                  placeholder="e.g. Milk, Loose Sugar, Carry Bag"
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
                      {manualSuggestions.map(item => (
                        <TouchableOpacity
                          key={item.id}
                          style={styles.searchResultRow}
                          onPress={() => handleSelectManualProduct(item)}
                        >
                          <View style={styles.manualSuggestionInfo}>
                            <Text style={styles.searchResultName}>{item.name}</Text>
                            <Text style={styles.searchResultMeta}>
                              {item.barcode ? `${item.barcode} • ` : ''}
                              {item.category} • Stock: {item.stockQuantity}
                            </Text>
                          </View>
                          <Text style={styles.searchResultPrice}>
                            ₹{Number(item.sellingPrice).toFixed(2)}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  </View>
                )}
              </View>

              <View style={styles.manualRow}>
                <Input
                  label="Price (₹) *"
                  placeholder="0.00"
                  value={manualPrice}
                  onChangeText={updateManualField(setManualPrice)}
                  keyboardType="decimal-pad"
                  containerStyle={styles.manualPriceInput}
                />
                <Input
                  label="Quantity *"
                  placeholder="1"
                  value={manualQty}
                  onChangeText={updateManualField(setManualQty)}
                  keyboardType="decimal-pad"
                  containerStyle={styles.manualQtyInput}
                />
              </View>

              <Text style={styles.manualUnitLabel}>Unit</Text>
              <View style={styles.manualUnitRow}>
                {MANUAL_UNITS.map(u => {
                  const active = manualUnit === u;
                  return (
                    <TouchableOpacity
                      key={u}
                      style={[styles.unitChip, active && styles.unitChipActive]}
                      onPress={() => setManualUnit(u)}
                    >
                      <Text style={[styles.unitChipText, active && styles.unitChipTextActive]}>
                        {u}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>

              <Button
                title="Add to Bill"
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
                <Text style={styles.cartSectionTitle}>Items in Bill ({cart.length})</Text>
                <View style={styles.cartHeaderActions}>
                  {!showManualForm && (
                    <TouchableOpacity
                      style={styles.addManualChip}
                      onPress={() => setShowManualForm(true)}
                    >
                      <Plus size={14} color={colors.primary} />
                      <Text style={styles.addManualChipText}>Add Manually</Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity onPress={handleClearCart}>
                    <Text style={styles.clearCartText}>Clear All</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Cart Items List */}
              {cart.map((item, index) => {
                const itemTotal = Number(item.quantity) * Number(item.unitPrice) - Number(item.discount || 0);
                return (
                  <Card key={`${item.id}-${index}`} style={styles.cartItemCard}>
                    <View style={styles.cartItemTop}>
                      <View style={{ flex: 1, marginRight: spacing.sm }}>
                        <Text style={styles.itemName}>{item.name}</Text>
                        <Text style={styles.itemMeta}>
                          ₹{Number(item.unitPrice).toFixed(2)} / {item.unit || 'pcs'}
                          {item.taxPercentage > 0 ? ` • GST ${item.taxPercentage}%` : ''}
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
                        <Text style={styles.stepQty}>{item.quantity}</Text>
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
                          <Text style={styles.discLabel}>Disc ₹:</Text>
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

              {/* Optional Customer Information Accordion */}
              <TouchableOpacity
                style={styles.customerHeader}
                onPress={() => setShowCustomerFields(!showCustomerFields)}
                activeOpacity={0.7}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                  <User size={18} color={colors.primary} style={{ marginRight: spacing.sm }} />
                  <Text style={styles.customerHeaderTitle}>Customer Details (Optional)</Text>
                  {customerName ? <Badge label={customerName} variant="primary" size="sm" style={{ marginLeft: 8 }} /> : null}
                </View>
                {showCustomerFields ? <ChevronUp size={18} color={colors.textSecondary} /> : <ChevronDown size={18} color={colors.textSecondary} />}
              </TouchableOpacity>

              {showCustomerFields && (
                <View style={styles.customerFieldsContainer}>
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
                  />
                </View>
              )}

              {/* Bill-level Discount */}
              {billingSettings.allowBillDiscount !== false && (
                <View style={styles.billDiscountRow}>
                  <Text style={styles.billDiscountLabel}>Bill-Level Discount (₹):</Text>
                  <Input
                    placeholder="0"
                    value={billDiscount}
                    onChangeText={setBillDiscount}
                    keyboardType="decimal-pad"
                    containerStyle={{ marginBottom: 0, width: 100 }}
                    style={{ minHeight: 40 }}
                    inputStyle={{ textAlign: 'right', fontWeight: '600' }}
                  />
                </View>
              )}

              {/* Payment Method Selector */}
              <Text style={styles.paymentMethodTitle}>Select Payment Method</Text>
              <View style={styles.paymentMethodsGrid}>
                {PAYMENT_METHODS.map(m => {
                  const Icon = m.icon;
                  const isSelected = paymentMethod === m.id;
                  return (
                    <TouchableOpacity
                      key={m.id}
                      style={[styles.paymentMethodCard, isSelected && styles.paymentMethodCardActive]}
                      onPress={() => setPaymentMethod(m.id)}
                    >
                      <Icon size={20} color={isSelected ? colors.primary : colors.textSecondary} />
                      <Text style={[styles.paymentMethodText, isSelected && styles.paymentMethodTextActive]}>
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </>
          )}
        </ScrollView>

        {/* Bottom Checkout Summary Bar */}
        {cart.length > 0 && (
          <View style={[styles.bottomBar, shadows.modal]}>
            <View style={styles.summaryBreakdown}>
              <View style={styles.summaryLine}>
                <Text style={styles.summaryLabel}>Subtotal:</Text>
                <Text style={styles.summaryValue}>₹{billSummary.subtotal.toFixed(2)}</Text>
              </View>
              {billSummary.itemDiscountTotal + billSummary.billDiscount > 0 && (
                <View style={styles.summaryLine}>
                  <Text style={styles.summaryLabel}>Total Discounts:</Text>
                  <Text style={[styles.summaryValue, { color: colors.danger }]}>
                    -₹{(billSummary.itemDiscountTotal + billSummary.billDiscount).toFixed(2)}
                  </Text>
                </View>
              )}
              {billSummary.taxTotal > 0 && (
                <View style={styles.summaryLine}>
                  <Text style={styles.summaryLabel}>GST / Tax:</Text>
                  <Text style={styles.summaryValue}>+₹{billSummary.taxTotal.toFixed(2)}</Text>
                </View>
              )}
            </View>

            <View style={styles.checkoutActionRow}>
              <View style={styles.grandTotalContainer}>
                <Text style={styles.grandTotalSub}>TOTAL PAYABLE</Text>
                <Text style={styles.grandTotalText}>₹{billSummary.finalAmount.toFixed(2)}</Text>
              </View>

              <Button
                title="Complete Bill"
                onPress={handleCheckout}
                variant="primary"
                size="lg"
                style={styles.completeBillButton}
              />
            </View>
          </View>
        )}

        {/* Scanner Modal */}
        <ScannerModal
          visible={scannerVisible}
          onClose={() => setScannerVisible(false)}
          onBarcodeScanned={code => {
            setScannerVisible(false);
            handleBarcodeScanned(code);
          }}
        />

        {/* Quick Add Product Modal */}
        <AddEditProductModal
          visible={addProductModalVisible}
          onClose={() => setAddProductModalVisible(false)}
          initialBarcode={unrecognizedBarcode}
          onProductSaved={handleProductCreated}
        />

        {/* Bill Success Modal */}
        <BillSuccessModal
          visible={successModalVisible}
          bill={lastCreatedBill}
          items={lastCreatedItems}
          onClose={handleStartNewBill}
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
  searchResultMeta: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  searchResultPrice: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 15,
    marginRight: spacing.sm,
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
  itemName: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 15,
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
  stepQty: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 14,
    minWidth: 24,
    textAlign: 'center',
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
  customerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: spacing.sm,
  },
  customerHeaderTitle: {
    ...typography.captionBold,
    color: colors.text,
    fontSize: 13,
  },
  customerFieldsContainer: {
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  billDiscountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surface,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: spacing.md,
  },
  billDiscountLabel: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 13,
  },
  paymentMethodTitle: {
    ...typography.captionBold,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  paymentMethodsGrid: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.xxxl,
  },
  paymentMethodCard: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radii.md,
    borderWidth: 1.5,
    borderColor: colors.border,
    marginHorizontal: 3,
  },
  paymentMethodCardActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySubtle,
  },
  paymentMethodText: {
    ...typography.captionBold,
    color: colors.textSecondary,
    marginTop: 4,
  },
  paymentMethodTextActive: {
    color: colors.primary,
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
    justifyContent: 'space-between',
  },
  grandTotalContainer: {
    flex: 1,
  },
  grandTotalSub: {
    ...typography.captionBold,
    color: colors.textSecondary,
    fontSize: 10,
    letterSpacing: 0.5,
  },
  grandTotalText: {
    ...typography.priceLarge,
    color: colors.primary,
    fontSize: 24,
  },
  completeBillButton: {
    minWidth: 160,
  },
});

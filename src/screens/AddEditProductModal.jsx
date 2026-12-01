import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
} from 'react-native';
import { QrCode } from 'lucide-react-native';
import { colors, spacing, radii, typography } from '../theme';
import { Modal, Input, Button } from '../components/common';
import { productService } from '../services/productService';

const COMMON_UNITS = ['pcs', 'kg', 'gm', 'ltr', 'ml', 'box', 'strip', 'bag'];
const COMMON_TAX_RATES = [0, 5, 12, 18, 28];

export const AddEditProductModal = ({
  visible,
  onClose,
  initialProduct = null,
  initialBarcode = '',
  onProductSaved,
  onOpenScanner,
}) => {
  const isEditing = Boolean(initialProduct && initialProduct.id);

  const [barcode, setBarcode] = useState('');
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [category, setCategory] = useState('Grocery');
  const [unit, setUnit] = useState('pcs');
  const [mrp, setMrp] = useState('');
  const [sellingPrice, setSellingPrice] = useState('');
  const [purchasePrice, setPurchasePrice] = useState('');
  const [stockQuantity, setStockQuantity] = useState('');
  const [taxPercentage, setTaxPercentage] = useState(0);
  const [description, setDescription] = useState('');

  const [categories, setCategories] = useState(['Grocery', 'Snacks', 'Beverages', 'Personal Care', 'Dairy', 'Pharmacy', 'General']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setError('');
      if (initialProduct) {
        setBarcode(initialProduct.barcode || '');
        setName(initialProduct.name || '');
        setBrand(initialProduct.brand || '');
        setCategory(initialProduct.category || 'Grocery');
        setUnit(initialProduct.unit || 'pcs');
        setMrp(initialProduct.mrp ? String(initialProduct.mrp) : '');
        setSellingPrice(initialProduct.sellingPrice ? String(initialProduct.sellingPrice) : '');
        setPurchasePrice(initialProduct.purchasePrice ? String(initialProduct.purchasePrice) : '');
        setStockQuantity(initialProduct.stockQuantity !== undefined ? String(initialProduct.stockQuantity) : '0');
        setTaxPercentage(initialProduct.taxPercentage || 0);
        setDescription(initialProduct.description || '');
      } else {
        // New Product
        setBarcode(initialBarcode || '');
        setName('');
        setBrand('');
        setCategory('Grocery');
        setUnit('pcs');
        setMrp('');
        setSellingPrice('');
        setPurchasePrice('');
        setStockQuantity('10');
        setTaxPercentage(0);
        setDescription('');
      }

      loadCategories();
    }
  }, [visible, initialProduct, initialBarcode]);

  const loadCategories = async () => {
    const cats = await productService.getCategories();
    const filtered = cats.filter(c => c !== 'All');
    if (filtered.length > 0) setCategories(filtered);
  };

  const handleSave = async () => {
    try {
      setError('');
      if (!name.trim()) {
        setError('Please enter a product name');
        return;
      }

      const sPrice = Number(sellingPrice);
      if (isNaN(sPrice) || sPrice < 0) {
        setError('Please enter a valid selling price');
        return;
      }

      setLoading(true);

      const productPayload = {
        barcode: barcode.trim(),
        name: name.trim(),
        brand: brand.trim(),
        category: category.trim(),
        unit: unit.trim(),
        mrp: mrp ? Number(mrp) : sPrice,
        sellingPrice: sPrice,
        purchasePrice: purchasePrice ? Number(purchasePrice) : 0,
        stockQuantity: stockQuantity ? Number(stockQuantity) : 0,
        taxPercentage: Number(taxPercentage) || 0,
        description: description.trim(),
      };

      let savedProduct;
      if (isEditing) {
        savedProduct = await productService.updateProduct(initialProduct.id, productPayload);
      } else {
        savedProduct = await productService.createProduct(productPayload);
      }

      if (onProductSaved) {
        onProductSaved(savedProduct);
      }
      onClose();
    } catch (err) {
      setError(err.message || 'Failed to save product');
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      onClose={onClose}
      title={isEditing ? 'Edit Product' : 'Add New Product'}
      subtitle={isEditing ? 'Update item details' : 'Fill details to add to catalog & cart'}
      footer={
        <View style={styles.footerRow}>
          <Button
            title="Cancel"
            onPress={onClose}
            variant="ghost"
            style={{ flex: 1, marginRight: spacing.sm }}
          />
          <Button
            title={isEditing ? 'Update Product' : 'Save Product'}
            onPress={handleSave}
            variant="primary"
            loading={loading}
            style={{ flex: 2 }}
          />
        </View>
      }
    >
      <ScrollView showsVerticalScrollIndicator={false}>
        {error ? <Text style={styles.errorBanner}>{error}</Text> : null}

        {/* Barcode Field with Scan Button */}
        <Input
          label="Barcode (Optional)"
          value={barcode}
          onChangeText={setBarcode}
          placeholder="Scan or enter barcode"
          keyboardType="number-pad"
          suffix={
            <TouchableOpacity
              onPress={() => {
                if (onOpenScanner) onOpenScanner(code => setBarcode(code));
              }}
              style={styles.scanButton}
            >
              <QrCode size={18} color={colors.primary} />
              <Text style={styles.scanButtonText}>Scan</Text>
            </TouchableOpacity>
          }
        />

        {/* Product Name */}
        <Input
          label="Product Name *"
          value={name}
          onChangeText={setName}
          placeholder="e.g. Tata Salt 1kg"
        />

        {/* Brand */}
        <Input
          label="Brand"
          value={brand}
          onChangeText={setBrand}
          placeholder="e.g. Tata"
        />

        {/* Category Selector */}
        <Text style={styles.fieldLabel}>Category</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
          {categories.map(cat => (
            <TouchableOpacity
              key={cat}
              style={[styles.chip, category === cat && styles.chipActive]}
              onPress={() => setCategory(cat)}
            >
              <Text style={[styles.chipText, category === cat && styles.chipTextActive]}>{cat}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Unit Selector */}
        <Text style={styles.fieldLabel}>Unit of Measure</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.chipsScroll}>
          {COMMON_UNITS.map(u => (
            <TouchableOpacity
              key={u}
              style={[styles.chip, unit === u && styles.chipActive]}
              onPress={() => setUnit(u)}
            >
              <Text style={[styles.chipText, unit === u && styles.chipTextActive]}>{u}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Prices Row: MRP & Selling Price */}
        <View style={styles.row}>
          <Input
            label="Selling Price (₹) *"
            value={sellingPrice}
            onChangeText={setSellingPrice}
            placeholder="0.00"
            keyboardType="decimal-pad"
            containerStyle={{ flex: 1, marginRight: spacing.sm }}
          />
          <Input
            label="MRP (₹)"
            value={mrp}
            onChangeText={setMrp}
            placeholder="0.00"
            keyboardType="decimal-pad"
            containerStyle={{ flex: 1 }}
          />
        </View>

        {/* Purchase Price & Stock */}
        <View style={styles.row}>
          <Input
            label="Purchase Price (₹)"
            value={purchasePrice}
            onChangeText={setPurchasePrice}
            placeholder="0.00"
            keyboardType="decimal-pad"
            containerStyle={{ flex: 1, marginRight: spacing.sm }}
          />
          <Input
            label="Stock Quantity"
            value={stockQuantity}
            onChangeText={setStockQuantity}
            placeholder="0"
            keyboardType="number-pad"
            containerStyle={{ flex: 1 }}
          />
        </View>

        {/* Tax Rates Chips */}
        <Text style={styles.fieldLabel}>GST / Tax Rate (%)</Text>
        <View style={styles.taxRow}>
          {COMMON_TAX_RATES.map(rate => (
            <TouchableOpacity
              key={rate}
              style={[styles.taxChip, taxPercentage === rate && styles.taxChipActive]}
              onPress={() => setTaxPercentage(rate)}
            >
              <Text style={[styles.taxChipText, taxPercentage === rate && styles.taxChipTextActive]}>
                {rate}%
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Description */}
        <Input
          label="Description / Notes"
          value={description}
          onChangeText={setDescription}
          placeholder="Optional notes or details"
          multiline
          numberOfLines={2}
        />
      </ScrollView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  errorBanner: {
    ...typography.captionBold,
    color: colors.danger,
    backgroundColor: '#FEE2E2',
    padding: spacing.sm,
    borderRadius: radii.sm,
    marginBottom: spacing.md,
  },
  scanButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  scanButtonText: {
    ...typography.captionBold,
    color: colors.primary,
    marginLeft: 4,
  },
  fieldLabel: {
    ...typography.captionBold,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  chipsScroll: {
    marginBottom: spacing.md,
  },
  chip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.sm,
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
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  taxRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
  },
  taxChip: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: spacing.sm,
    borderRadius: radii.md,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    marginHorizontal: 2,
  },
  taxChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  taxChipText: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  taxChipTextActive: {
    color: colors.textInverse,
  },
});

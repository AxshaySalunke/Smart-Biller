import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  FlatList,
  TouchableOpacity,
  SafeAreaView,
  Alert,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import {
  Search,
  Plus,
  Package,
  Edit2,
  Trash2,
  AlertTriangle,
  ArrowUpDown,
  Filter,
  Sparkles,
} from 'lucide-react-native';
import { colors, spacing, radii, typography, shadows } from '../theme';
import { Card, Input, Button, Badge, EmptyState } from '../components/common';
import { productService } from '../services/productService';
import { AddEditProductModal } from './AddEditProductModal';
import { ScannerModal } from './ScannerModal';

const SORT_OPTIONS = [
  { id: 'name', label: 'Name (A-Z)' },
  { id: 'price', label: 'Price (Low to High)' },
  { id: 'stock', label: 'Stock (Low to High)' },
];

export const ProductsScreen = ({ route, navigation }) => {
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState(['All']);
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('name');
  const [showLowStockOnly, setShowLowStockOnly] = useState(false);
  const [loading, setLoading] = useState(true);

  // Modals
  const [editModalVisible, setEditModalVisible] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState(null);
  const [scannerVisible, setScannerVisible] = useState(false);
  const [scannerTargetCallback, setScannerTargetCallback] = useState(null);

  useEffect(() => {
    if (route.params?.filter === 'low_stock') {
      setShowLowStockOnly(true);
    }
    if (route.params?.openAddModal) {
      setSelectedProduct(null);
      setEditModalVisible(true);
    }
  }, [route.params]);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [allProducts, allCategories] = await Promise.all([
        productService.getProducts({
          search: searchQuery,
          category: selectedCategory,
          sortBy: sortBy,
        }),
        productService.getCategories(),
      ]);

      let filtered = allProducts;
      if (showLowStockOnly) {
        filtered = filtered.filter(p => (p.stockQuantity || 0) <= 5);
      }

      setProducts(filtered);
      setCategories(allCategories);
    } catch (error) {
      console.error('Failed to load products catalog:', error);
    } finally {
      setLoading(false);
    }
  }, [searchQuery, selectedCategory, sortBy, showLowStockOnly]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  const handleDeleteProduct = product => {
    Alert.alert(
      'Delete Product',
      `Are you sure you want to remove "${product.name}"? Historical bills will preserve this product's record.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await productService.deleteProduct(product.id);
              loadData();
            } catch (err) {
              Alert.alert('Error', err.message || 'Could not delete product');
            }
          },
        },
      ]
    );
  };

  const handleLoadDemo = async () => {
    try {
      setLoading(true);
      await productService.loadDemoProducts();
      loadData();
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const renderProductItem = ({ item }) => {
    const isLowStock = (item.stockQuantity || 0) <= 5;
    const hasDiscount = item.mrp && item.mrp > item.sellingPrice;

    return (
      <Card style={styles.productCard}>
        <View style={styles.cardHeaderRow}>
          <View style={{ flex: 1, marginRight: spacing.sm }}>
            <Text style={styles.productName}>{item.name}</Text>
            <View style={styles.tagsRow}>
              <Badge label={item.category || 'General'} variant="primary" size="sm" />
              {item.barcode ? (
                <Text style={styles.barcodeText}>{item.barcode}</Text>
              ) : null}
            </View>
          </View>

          {/* Action Icons */}
          <View style={styles.cardActionsRow}>
            <TouchableOpacity
              style={styles.actionIconBtn}
              onPress={() => {
                setSelectedProduct(item);
                setEditModalVisible(true);
              }}
            >
              <Edit2 size={16} color={colors.primary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.actionIconBtn}
              onPress={() => handleDeleteProduct(item)}
            >
              <Trash2 size={16} color={colors.danger} />
            </TouchableOpacity>
          </View>
        </View>

        {/* Pricing & Stock Details */}
        <View style={styles.cardBottomRow}>
          <View style={styles.priceContainer}>
            <Text style={styles.sellingPrice}>₹{Number(item.sellingPrice).toFixed(2)}</Text>
            {hasDiscount && (
              <Text style={styles.mrpPrice}>MRP ₹{Number(item.mrp).toFixed(2)}</Text>
            )}
            <Text style={styles.unitText}>/ {item.unit || 'pcs'}</Text>
          </View>

          {/* Stock Status Badge */}
          <View style={styles.stockBadgeContainer}>
            <Badge
              label={`Stock: ${item.stockQuantity} ${item.unit || 'pcs'}`}
              variant={isLowStock ? 'warning' : 'success'}
              icon={isLowStock ? <AlertTriangle size={12} color="#92400E" /> : null}
            />
          </View>
        </View>
      </Card>
    );
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        {/* Top Header & Search Bar */}
        <View style={styles.topContainer}>
          <View style={styles.headerTitleRow}>
            <View>
              <Text style={styles.pageTitle}>Product Catalog</Text>
              <Text style={styles.pageSubtitle}>{products.length} products listed</Text>
            </View>

            <Button
              title="Add Product"
              onPress={() => {
                setSelectedProduct(null);
                setEditModalVisible(true);
              }}
              variant="primary"
              size="sm"
              icon={<Plus size={16} color={colors.textInverse} />}
            />
          </View>

          {/* Search Input */}
          <Input
            placeholder="Search by name, barcode or brand..."
            value={searchQuery}
            onChangeText={setSearchQuery}
            onClear={() => setSearchQuery('')}
            prefix={<Search size={18} color={colors.textSecondary} />}
            containerStyle={{ marginBottom: spacing.sm }}
            style={{ minHeight: 44 }}
          />

          {/* Category Chips Scroll */}
          <FlatList
            horizontal
            data={categories}
            keyExtractor={item => item}
            showsHorizontalScrollIndicator={false}
            style={styles.categoryScroll}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={[styles.categoryChip, selectedCategory === item && styles.categoryChipActive]}
                onPress={() => setSelectedCategory(item)}
              >
                <Text style={[styles.categoryChipText, selectedCategory === item && styles.categoryChipTextActive]}>
                  {item}
                </Text>
              </TouchableOpacity>
            )}
          />

          {/* Sort & Low Stock Filters */}
          <View style={styles.filterRow}>
            <TouchableOpacity
              style={[styles.filterToggle, showLowStockOnly && styles.filterToggleActive]}
              onPress={() => setShowLowStockOnly(!showLowStockOnly)}
            >
              <AlertTriangle size={14} color={showLowStockOnly ? '#92400E' : colors.textSecondary} />
              <Text style={[styles.filterToggleText, showLowStockOnly && styles.filterToggleTextActive]}>
                Low Stock Only
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.sortToggle}
              onPress={() => {
                const nextSort = sortBy === 'name' ? 'price' : sortBy === 'price' ? 'stock' : 'name';
                setSortBy(nextSort);
              }}
            >
              <ArrowUpDown size={14} color={colors.primary} />
              <Text style={styles.sortToggleText}>
                Sort: {sortBy === 'name' ? 'Name' : sortBy === 'price' ? 'Price' : 'Stock'}
              </Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Product List */}
        <FlatList
          data={products}
          keyExtractor={item => item.id}
          renderItem={renderProductItem}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          ListEmptyComponent={
            !loading && (
              <EmptyState
                icon={<Package size={36} color={colors.primary} />}
                title={searchQuery ? 'No Products Found' : 'Catalog is Empty'}
                description={
                  searchQuery
                    ? `No product matches "${searchQuery}". Check spelling or create a new product.`
                    : 'Add products with prices, barcodes, and stock to start billing.'
                }
                actionTitle={searchQuery ? 'Create This Product' : 'Load Sample Products'}
                onAction={searchQuery ? () => setEditModalVisible(true) : handleLoadDemo}
              />
            )
          }
        />

        {/* Add/Edit Product Modal */}
        <AddEditProductModal
          visible={editModalVisible}
          onClose={() => setEditModalVisible(false)}
          initialProduct={selectedProduct}
          initialBarcode={searchQuery}
          onProductSaved={loadData}
          onOpenScanner={cb => {
            setScannerTargetCallback(() => cb);
            setScannerVisible(true);
          }}
        />

        {/* Barcode Scanner Modal */}
        <ScannerModal
          visible={scannerVisible}
          onClose={() => setScannerVisible(false)}
          onBarcodeScanned={code => {
            setScannerVisible(false);
            if (scannerTargetCallback) {
              scannerTargetCallback(code);
              setScannerTargetCallback(null);
            }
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
  topContainer: {
    backgroundColor: colors.surface,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.md,
    paddingBottom: spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  headerTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  pageTitle: {
    ...typography.h2,
    color: colors.text,
  },
  pageSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
    marginTop: 2,
  },
  categoryScroll: {
    marginBottom: spacing.sm,
  },
  categoryChip: {
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.full,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    marginRight: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  categoryChipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  categoryChipText: {
    ...typography.captionBold,
    color: colors.textSecondary,
  },
  categoryChipTextActive: {
    color: colors.textInverse,
  },
  filterRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.xs,
  },
  filterToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterToggleActive: {
    backgroundColor: '#FEF3C7',
    borderColor: '#FCD34D',
  },
  filterToggleText: {
    ...typography.captionBold,
    color: colors.textSecondary,
    marginLeft: 4,
    fontSize: 11,
  },
  filterToggleTextActive: {
    color: '#92400E',
  },
  sortToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySubtle,
    paddingHorizontal: spacing.sm,
    paddingVertical: 5,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.primaryBorder,
  },
  sortToggleText: {
    ...typography.captionBold,
    color: colors.primary,
    marginLeft: 4,
    fontSize: 11,
  },
  listContent: {
    padding: spacing.lg,
    paddingBottom: spacing.xxxl,
  },
  productCard: {
    padding: spacing.md,
    marginBottom: spacing.sm,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: spacing.sm,
  },
  productName: {
    ...typography.bodyBold,
    color: colors.text,
    fontSize: 15,
  },
  tagsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  barcodeText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: spacing.sm,
    fontSize: 11,
  },
  cardActionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  actionIconBtn: {
    width: 34,
    height: 34,
    borderRadius: radii.sm,
    backgroundColor: colors.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
  cardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: spacing.sm,
    borderTopWidth: 1,
    borderTopColor: colors.borderLight,
  },
  priceContainer: {
    flexDirection: 'row',
    alignItems: 'baseline',
  },
  sellingPrice: {
    ...typography.bodyBold,
    color: colors.primary,
    fontSize: 18,
  },
  mrpPrice: {
    ...typography.caption,
    color: colors.textMuted,
    textDecorationLine: 'line-through',
    marginLeft: spacing.sm,
  },
  unitText: {
    ...typography.caption,
    color: colors.textSecondary,
    marginLeft: 4,
  },
  stockBadgeContainer: {
    alignItems: 'flex-end',
  },
});

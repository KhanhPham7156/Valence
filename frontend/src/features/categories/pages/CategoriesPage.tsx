import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowDownRight,
  ArrowUpRight,
  FolderTree,
  List,
  Plus,
  Search,
  Tag,
  X,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { Input } from '@/components/ui/Input';
import { SkeletonTableRows } from '@/components/ui/Skeleton';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';
import type { Category, CategoryType } from '@/types/domain';
import { categoriesApi } from '../api/categoriesApi';
import { CategoryModal } from '../components/CategoryModal';
import { CategoryTreeList } from '../components/CategoryTreeList';
import { filterCategoryTree } from '../utils/categoryUtils';

type ViewMode = 'tree' | 'flat';

export function CategoriesPage() {
  const { t } = useTranslation();
  const [activeType, setActiveType] = useState<CategoryType>('EXPENSE');
  const [viewMode, setViewMode] = useState<ViewMode>('tree');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [initialParent, setInitialParent] = useState<Category | null>(null);
  const [initialConfirmDelete, setInitialConfirmDelete] = useState(false);

  const isTree = viewMode === 'tree';

  const categoriesQuery = useQuery({
    queryKey: ['categories', activeType, isTree],
    queryFn: () =>
      categoriesApi.getCategories({
        type: activeType,
        tree: isTree,
      }),
  });

  // Full tree query used by CategoryModal for accurate parent candidates across types and subcategory cascade counts.
  const allTreeQuery = useQuery({
    queryKey: ['categories', 'tree'],
    queryFn: () => categoriesApi.getCategories({ tree: true }),
  });

  const categories = useMemo(
    () => categoriesQuery.data ?? [],
    [categoriesQuery.data],
  );

  const allTreeCategories = useMemo(
    () => allTreeQuery.data ?? categories,
    [allTreeQuery.data, categories],
  );

  const filteredCategories = useMemo(
    () => filterCategoryTree(categories, searchQuery),
    [categories, searchQuery],
  );

  const handleOpenCreateRoot = () => {
    setEditingCategory(null);
    setInitialParent(null);
    setInitialConfirmDelete(false);
    setModalOpen(true);
  };

  const handleOpenAddSubcategory = (parent: Category) => {
    setEditingCategory(null);
    setInitialParent(parent);
    setInitialConfirmDelete(false);
    setModalOpen(true);
  };

  const handleOpenEdit = (category: Category) => {
    setEditingCategory(category);
    setInitialParent(null);
    setInitialConfirmDelete(false);
    setModalOpen(true);
  };

  const handleOpenDelete = (category: Category) => {
    setEditingCategory(category);
    setInitialParent(null);
    setInitialConfirmDelete(true);
    setModalOpen(true);
  };

  return (
    <div className="min-w-0 space-y-6">
      {/* Header */}
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3 sm:items-center">
        <div className="min-w-0 flex-1">
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            {t('categories.title')}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {t('categories.subtitle')}
          </p>
        </div>

        <Button
          variant="primary"
          size="md"
          leftIcon={<Plus className="size-4" />}
          onClick={handleOpenCreateRoot}
          className="shrink-0 self-start sm:self-auto"
        >
          {t('categories.addCategory')}
        </Button>
      </div>

      {/* Controls: Type Tabs + View Toggle + Search */}
      <div className="flex min-w-0 flex-col gap-3 lg:flex-row lg:flex-wrap lg:items-center lg:justify-between">
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          {/* Expense / Income Tabs */}
          <div
            role="tablist"
            aria-label={t('categories.typeAria')}
            className="inline-flex rounded-lg border border-border bg-muted/40 p-1"
          >
            {(
              [
                {
                  type: 'EXPENSE',
                  label: t('common.expense'),
                  icon: ArrowDownRight,
                },
                {
                  type: 'INCOME',
                  label: t('common.income'),
                  icon: ArrowUpRight,
                },
              ] as const
            ).map(({ type, label, icon: Icon }) => {
              const selected = activeType === type;
              return (
                <button
                  key={type}
                  id={`cat-tab-${type}`}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  aria-controls="categories-panel"
                  onClick={() => setActiveType(type)}
                  className={cn(
                    'inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                    selected
                      ? type === 'INCOME'
                        ? 'bg-income-subtle text-income shadow-xs'
                        : 'bg-expense-subtle text-expense shadow-xs'
                      : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  <Icon className="size-4" aria-hidden="true" />
                  {label}
                </button>
              );
            })}
          </div>

          {/* Tree / Flat Toggle */}
          <div
            role="group"
            aria-label={t('categories.viewModeAria')}
            className="inline-flex rounded-lg border border-border bg-muted/40 p-1"
          >
            <button
              type="button"
              aria-pressed={viewMode === 'tree'}
              onClick={() => setViewMode('tree')}
              className={cn(
                'inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                viewMode === 'tree'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <FolderTree className="size-3.5" aria-hidden="true" />
              {t('categories.tree')}
            </button>
            <button
              type="button"
              aria-pressed={viewMode === 'flat'}
              onClick={() => setViewMode('flat')}
              className={cn(
                'inline-flex min-h-11 sm:min-h-8 items-center gap-1.5 rounded-md px-3 text-sm font-medium transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                viewMode === 'flat'
                  ? 'bg-card text-foreground shadow-xs'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <List className="size-3.5" aria-hidden="true" />
              {t('categories.flat')}
            </button>
          </div>
        </div>

        {/* Search Input */}
        <div className="w-full min-w-0 lg:w-72 lg:max-w-xs">
          <Input
            aria-label={t('categories.searchAria')}
            placeholder={t('categories.searchPlaceholder')}
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            leftSlot={<Search className="size-4" />}
            rightSlot={
              searchQuery ? (
                <button
                  type="button"
                  aria-label={t('categories.clearSearchAria')}
                  onClick={() => setSearchQuery('')}
                  className="inline-flex min-h-11 min-w-11 -mr-2 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-ring sm:mr-0 sm:size-7 sm:min-h-7 sm:min-w-7"
                >
                  <X className="size-3.5" />
                </button>
              ) : undefined
            }
          />
        </div>
      </div>

      {/* Category List Panel */}
      <div
        id="categories-panel"
        role="tabpanel"
        aria-labelledby={`cat-tab-${activeType}`}
      >
        {categoriesQuery.isLoading ? (
          <SkeletonTableRows rows={6} columns={3} />
        ) : categoriesQuery.isError ? (
          <EmptyState
            variant="error"
            title={t('categories.errorTitle')}
            description={t('categories.errorDesc')}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => categoriesQuery.refetch()}
              >
                {t('common.retry')}
              </Button>
            }
          />
        ) : categories.length === 0 ? (
          <EmptyState
            icon={<Tag className="size-6" />}
            title={t('categories.emptyTitle', {
              type: (
                activeType === 'INCOME' ? t('common.income') : t('common.expense')
              ).toLowerCase(),
            })}
            description={t('categories.emptyDesc')}
            action={
              <Button
                variant="primary"
                size="md"
                leftIcon={<Plus className="size-4" />}
                onClick={handleOpenCreateRoot}
              >
                {t('categories.addCategory')}
              </Button>
            }
          />
        ) : filteredCategories.length === 0 ? (
          <EmptyState
            icon={<Search className="size-6" />}
            title={t('categories.emptySearchTitle')}
            description={t('categories.emptySearchDesc', {
              type: (
                activeType === 'INCOME' ? t('common.income') : t('common.expense')
              ).toLowerCase(),
              query: searchQuery.trim(),
            })}
            action={
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setSearchQuery('')}
              >
                {t('categories.clearSearch')}
              </Button>
            }
          />
        ) : (
          <CategoryTreeList
            categories={filteredCategories}
            allCategories={allTreeCategories}
            viewMode={viewMode}
            onAddSubcategory={handleOpenAddSubcategory}
            onEdit={handleOpenEdit}
            onDelete={handleOpenDelete}
          />
        )}
      </div>

      {/* Create / Edit / Delete Modal */}
      <CategoryModal
        open={modalOpen}
        category={editingCategory}
        defaultType={activeType}
        initialParentCategory={initialParent}
        initialConfirmDelete={initialConfirmDelete}
        allCategories={allTreeCategories}
        onClose={() => {
          setModalOpen(false);
          setEditingCategory(null);
          setInitialParent(null);
          setInitialConfirmDelete(false);
        }}
      />
    </div>
  );
}

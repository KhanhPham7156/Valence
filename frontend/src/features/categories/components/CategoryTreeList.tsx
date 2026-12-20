import { useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  FolderTree,
  Pencil,
  Plus,
  Shield,
  Tag,
  Trash2,
} from 'lucide-react';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { useTranslation } from '@/i18n';
import { cn } from '@/lib/cn';
import type { Category } from '@/types/domain';
import { countSubcategories } from '../utils/categoryUtils';

export interface CategoryTreeListProps {
  categories: readonly Category[];
  allCategories?: readonly Category[];
  viewMode: 'tree' | 'flat';
  onAddSubcategory: (parentCategory: Category) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

interface CategoryRowProps {
  category: Category;
  isChild?: boolean;
  parentName?: string;
  subcategoryCount: number;
  hasChildren?: boolean;
  isExpanded?: boolean;
  onToggleExpand?: () => void;
  onAddSubcategory: (parentCategory: Category) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
}

function CategoryRow({
  category,
  isChild = false,
  parentName,
  subcategoryCount,
  hasChildren = false,
  isExpanded = true,
  onToggleExpand,
  onAddSubcategory,
  onEdit,
  onDelete,
}: CategoryRowProps) {
  const { t } = useTranslation();
  const isRoot = category.parentId === null;
  const isDefault = category.isDefault;

  return (
    <div
      className={cn(
        'flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between',
        isChild && 'bg-muted/20 pl-8 sm:pl-12',
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {hasChildren && onToggleExpand ? (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-expanded={isExpanded}
            aria-label={
              isExpanded
                ? `Collapse ${category.name} subcategories`
                : `Expand ${category.name} subcategories`
            }
            className="inline-flex size-11 sm:size-8 shrink-0 items-center justify-center rounded-sm text-muted-foreground hover:bg-muted hover:text-foreground cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
          >
            {isExpanded ? (
              <ChevronDown className="size-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="size-4" aria-hidden="true" />
            )}
          </button>
        ) : (
          <span
            className={cn(
              'inline-flex size-8 shrink-0 items-center justify-center rounded-md border border-border bg-muted/40 text-muted-foreground',
              isChild && 'size-7',
            )}
            aria-hidden="true"
          >
            {isRoot ? (
              <FolderTree className="size-4" />
            ) : (
              <Tag className="size-3.5" />
            )}
          </span>
        )}

        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {category.color && (
              <span
                className="inline-block size-3 shrink-0 rounded-full border border-border"
                style={{ backgroundColor: category.color }}
                aria-hidden="true"
              />
            )}
            <span className="truncate text-sm font-semibold text-foreground">
              {category.name}
            </span>

            {isDefault ? (
              <Badge variant="muted" icon={<Shield className="size-3" />}>
                {t('common.default')}
              </Badge>
            ) : (
              <Badge variant="transfer">{t('common.custom')}</Badge>
            )}

            {isRoot && subcategoryCount > 0 && (
              <Badge variant="muted" className="mono-num">
                {t(
                  subcategoryCount === 1
                    ? 'categories.subcategorySingular'
                    : 'categories.subcategoryPlural',
                  { count: subcategoryCount },
                )}
              </Badge>
            )}

            {!isRoot && parentName && (
              <Badge variant="muted">
                {t('categories.parentLabel', { name: parentName })}
              </Badge>
            )}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-1.5 shrink-0">
        {isRoot && (
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<Plus className="size-3.5" />}
            onClick={() => onAddSubcategory(category)}
          >
            {t('categories.addSubcategory')}
          </Button>
        )}

        <Button
          variant="ghost"
          size="icon"
          disabled={isDefault}
          title={
            isDefault
              ? t('categories.defaultCannotEdit')
              : t('accounts.editAria', { name: category.name })
          }
          aria-label={t('accounts.editAria', { name: category.name })}
          onClick={() => onEdit(category)}
        >
          <Pencil className="size-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          disabled={isDefault}
          title={
            isDefault
              ? t('categories.defaultCannotDelete')
              : `${t('common.delete')} ${category.name}`
          }
          aria-label={`${t('common.delete')} ${category.name}`}
          className={!isDefault ? 'hover:text-expense' : undefined}
          onClick={() => onDelete(category)}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </div>
  );
}

export function CategoryTreeList({
  categories,
  allCategories,
  viewMode,
  onAddSubcategory,
  onEdit,
  onDelete,
}: CategoryTreeListProps) {
  const [collapsedIds, setCollapsedIds] = useState<Record<number, boolean>>({});

  const parentNameById = useMemo(() => {
    const map = new Map<number, string>();
    const source = allCategories ?? categories;
    for (const cat of source) {
      map.set(cat.id, cat.name);
      if (Array.isArray(cat.subcategories)) {
        for (const sub of cat.subcategories) {
          map.set(sub.id, sub.name);
        }
      }
    }
    return map;
  }, [allCategories, categories]);

  const toggleExpand = (id: number) => {
    setCollapsedIds((prev) => ({
      ...prev,
      [id]: !prev[id],
    }));
  };

  if (viewMode === 'flat') {
    return (
      <div className="divide-y divide-border rounded-md border border-border bg-card">
        {categories.map((category) => (
          <CategoryRow
            key={category.id}
            category={category}
            isChild={category.parentId !== null}
            parentName={
              category.parentId !== null
                ? parentNameById.get(category.parentId)
                : undefined
            }
            subcategoryCount={countSubcategories(category, allCategories ?? categories)}
            onAddSubcategory={onAddSubcategory}
            onEdit={onEdit}
            onDelete={onDelete}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="divide-y divide-border rounded-md border border-border bg-card">
      {categories.map((root) => {
        const children = Array.isArray(root.subcategories)
          ? root.subcategories
          : [];
        const hasChildren = children.length > 0;
        const isExpanded = !collapsedIds[root.id];

        return (
          <div key={root.id} className="divide-y divide-border/70">
            <CategoryRow
              category={root}
              subcategoryCount={children.length}
              hasChildren={hasChildren}
              isExpanded={isExpanded}
              onToggleExpand={() => toggleExpand(root.id)}
              onAddSubcategory={onAddSubcategory}
              onEdit={onEdit}
              onDelete={onDelete}
            />

            {hasChildren &&
              isExpanded &&
              children.map((child) => (
                <CategoryRow
                  key={child.id}
                  category={child}
                  isChild
                  subcategoryCount={0}
                  onAddSubcategory={onAddSubcategory}
                  onEdit={onEdit}
                  onDelete={onDelete}
                />
              ))}
          </div>
        );
      })}
    </div>
  );
}

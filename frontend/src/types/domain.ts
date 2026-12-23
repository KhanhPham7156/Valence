import type { MoneyAmount, PageResponse } from './api';

export type { MoneyAmount, PageResponse };

// ---------------------------------------------------------------------------
// Backend Enums
// ---------------------------------------------------------------------------

export type AccountType = 'CASH' | 'BANK' | 'E_WALLET' | 'CREDIT_CARD';

export type CategoryType = 'INCOME' | 'EXPENSE';

export type BudgetPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export type BudgetAlertLevel = 'WARNING' | 'EXCEEDED';

export type AnalyticsPeriod = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export type RecurringFrequency = 'DAILY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY';

export type SecurityAuditEventType =
  | 'LOGIN_SUCCESS'
  | 'LOGIN_FAILED'
  | 'ACCOUNT_LOCKED'
  | 'LOGOUT'
  | 'SESSION_REVOKED'
  | 'PASSWORD_CHANGED'
  | 'EMAIL_VERIFIED'
  | 'PASSWORD_RESET_REQUESTED'
  | 'PASSWORD_RESET_COMPLETED'
  | 'ADMIN_USER_DISABLED'
  | 'ADMIN_USER_ENABLED'
  | 'ADMIN_USER_UNLOCKED'
  | 'ADMIN_USER_DELETED'
  | 'ADMIN_USER_RESTORED'
  | 'SEPAY_WEBHOOK_AUTH_FAILED';

export type UserRole = 'USER' | 'ADMIN' | 'ROLE_USER' | 'ROLE_ADMIN';

export type SortDirection = 'asc' | 'desc' | 'ASC' | 'DESC';

export interface MessageResponse {
  message: string;
}

export interface VerifyEmailRequest {
  token: string;
}

export interface EmailRequest {
  email: string;
}

export interface ResetPasswordRequest {
  token: string;
  newPassword: string;
  confirmPassword: string;
}

// ---------------------------------------------------------------------------
// Auth Sessions & User Profile
// ---------------------------------------------------------------------------

export interface Session {
  id: number;
  deviceName: string;
  userAgent: string | null;
  ipAddress: string | null;
  createdAt: string;
  expiresAt: string;
}

export interface UserProfile {
  id: number;
  email: string;
  username: string;
  fullName: string | null;
  phoneNumber: string | null;
  avatarUrl: string | null;
  defaultCurrency: string;
  language: string | null;
  timezone: string | null;
  role: string;
  emailVerified: boolean;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface UpdateProfileRequest {
  fullName?: string;
  phoneNumber?: string;
  avatarUrl?: string;
  defaultCurrency?: string;
  language?: string;
  timezone?: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

// ---------------------------------------------------------------------------
// Accounts
// ---------------------------------------------------------------------------

export interface Account {
  id: number;
  userId: number;
  name: string;
  type: AccountType;
  currencyCode: string;
  initialBalance: MoneyAmount;
  currentBalance: MoneyAmount;
  icon: string | null;
  color: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateAccountRequest {
  name: string;
  type: AccountType;
  currencyCode?: string;
  initialBalance: MoneyAmount;
  icon?: string;
  color?: string;
}

export interface UpdateAccountRequest {
  name?: string;
  type?: AccountType;
  currencyCode?: string;
  icon?: string;
  color?: string;
  isActive?: boolean;
}

// ---------------------------------------------------------------------------
// Categories
// ---------------------------------------------------------------------------

export interface Category {
  id: number;
  userId: number | null;
  name: string;
  type: CategoryType;
  icon: string | null;
  color: string | null;
  isDefault: boolean;
  parentId: number | null;
  subcategories?: Category[] | null;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryRequest {
  name: string;
  type: CategoryType;
  parent_category_id?: number | null;
  icon?: string;
  color?: string;
}

export interface UpdateCategoryRequest {
  name?: string;
  type?: CategoryType;
  parent_category_id?: number | null;
  icon?: string;
  color?: string;
}

export interface CategoryQueryParams {
  type?: CategoryType;
  tree?: boolean;
}

// ---------------------------------------------------------------------------
// Transactions
// ---------------------------------------------------------------------------

export interface Transaction {
  id: number;
  userId: number;
  accountId: number;
  accountName: string;
  categoryId: number;
  categoryName: string;
  categoryType: CategoryType;
  receiptId: number | null;
  amount: MoneyAmount;
  currencyCode: string;
  merchant: string | null;
  location: string | null;
  description: string | null;
  transactionDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateTransactionRequest {
  accountId: number;
  categoryId: number;
  receiptId?: number | null;
  amount: MoneyAmount;
  currencyCode?: string;
  merchant?: string;
  location?: string;
  description?: string;
  transactionDate?: string;
}

export interface UpdateTransactionRequest {
  accountId?: number;
  categoryId: number;
  receiptId?: number | null;
  amount: MoneyAmount;
  currencyCode?: string;
  merchant?: string;
  location?: string;
  description?: string;
  transactionDate?: string;
}

export interface TransactionQueryParams {
  startDate?: string;
  endDate?: string;
  accountId?: number;
  categoryId?: number;
  type?: CategoryType;
  minAmount?: MoneyAmount;
  maxAmount?: MoneyAmount;
  search?: string;
  page?: number;
  size?: number;
  sortBy?: string;
  sortDir?: SortDirection;
}

// ---------------------------------------------------------------------------
// Budgets & Alerts
// ---------------------------------------------------------------------------

export interface Budget {
  id: number;
  userId: number;
  categoryId: number | null;
  categoryName: string | null;
  name: string;
  limitAmount: MoneyAmount;
  spentAmount: MoneyAmount;
  remainingAmount: MoneyAmount;
  spentPercentage: MoneyAmount;
  currencyCode: string;
  period: BudgetPeriod;
  startDate: string;
  endDate: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  daysRemaining: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface BudgetProgress {
  budgetId: number;
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  period: BudgetPeriod;
  currencyCode: string;
  limitAmount: MoneyAmount;
  spentAmount: MoneyAmount;
  remainingAmount: MoneyAmount;
  spentPercentage: MoneyAmount;
  isOverBudget: boolean;
  isActive: boolean;
  startDate: string;
  endDate: string | null;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  daysRemaining: number;
}

export interface BudgetAlert {
  budgetId: number;
  name: string;
  categoryId: number | null;
  categoryName: string | null;
  period: BudgetPeriod;
  currencyCode: string;
  limitAmount: MoneyAmount;
  spentAmount: MoneyAmount;
  remainingAmount: MoneyAmount;
  exceededAmount: MoneyAmount;
  spentPercentage: MoneyAmount;
  alertLevel: BudgetAlertLevel;
  thresholdPercentage: MoneyAmount;
  message: string;
  currentPeriodStart: string;
  currentPeriodEnd: string;
  daysRemaining: number;
}

export interface CreateBudgetRequest {
  categoryId?: number | null;
  name: string;
  limitAmount: MoneyAmount;
  currencyCode?: string;
  period: BudgetPeriod;
  startDate?: string;
  endDate?: string | null;
  isActive?: boolean;
}

export interface UpdateBudgetRequest {
  categoryId?: number | null;
  name: string;
  limitAmount: MoneyAmount;
  currencyCode?: string;
  period: BudgetPeriod;
  startDate?: string;
  endDate?: string | null;
  isActive?: boolean;
}

// ---------------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------------

export interface AnalyticsSummary {
  period: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  currencyCode: string;
  totalIncome: MoneyAmount;
  totalExpense: MoneyAmount;
  netCashFlow: MoneyAmount;
  savingsRate: MoneyAmount;
  transactionCount: number;
}

export interface CategoryBreakdownItem {
  categoryId: number;
  categoryName: string;
  icon: string | null;
  color: string | null;
  amount: MoneyAmount;
  percentage: MoneyAmount;
  transactionCount: number;
}

export interface CategoryAnalytics {
  type: CategoryType;
  startDate: string;
  endDate: string;
  currencyCode: string;
  totalAmount: MoneyAmount;
  categories: CategoryBreakdownItem[];
}

export interface BalanceHistoryPoint {
  date: string;
  periodStart: string;
  periodEnd: string;
  balance: MoneyAmount;
  income: MoneyAmount;
  expense: MoneyAmount;
  netChange: MoneyAmount;
}

export interface BalanceHistory {
  accountId: number | null;
  accountName: string | null;
  interval: AnalyticsPeriod;
  startDate: string;
  endDate: string;
  currencyCode: string;
  openingBalance: MoneyAmount;
  closingBalance: MoneyAmount;
  netChange: MoneyAmount;
  points: BalanceHistoryPoint[];
}

export interface TopCategories {
  startDate: string;
  endDate: string;
  currencyCode: string;
  limit: number;
  totalCategories: number;
  totalExpense: MoneyAmount;
  topCategoriesTotal: MoneyAmount;
  categories: CategoryBreakdownItem[];
}

export interface PeriodMetricsSummary {
  startDate: string;
  endDate: string;
  totalIncome: MoneyAmount;
  totalExpense: MoneyAmount;
  netCashFlow: MoneyAmount;
  savingsRate: MoneyAmount;
  transactionCount: number;
}

export interface ComparisonMetricDelta {
  current: MoneyAmount;
  previous: MoneyAmount;
  change: MoneyAmount;
  percentageChange: MoneyAmount;
}

export interface PeriodComparison {
  period: AnalyticsPeriod;
  referenceDate: string;
  currencyCode: string;
  currentPeriod: PeriodMetricsSummary;
  previousPeriod: PeriodMetricsSummary;
  income: ComparisonMetricDelta;
  expense: ComparisonMetricDelta;
  netCashFlow: ComparisonMetricDelta;
  savingsRate: ComparisonMetricDelta;
  transactionCountChange: number;
}

export interface AnalyticsSummaryParams {
  period?: AnalyticsPeriod;
  startDate?: string;
  endDate?: string;
}

export interface CategoryAnalyticsParams {
  type?: CategoryType;
  startDate?: string;
  endDate?: string;
}

export interface BalanceHistoryParams {
  accountId?: number;
  startDate?: string;
  endDate?: string;
  interval?: AnalyticsPeriod;
}

export interface TopCategoriesParams {
  limit?: number;
  startDate?: string;
  endDate?: string;
}

export interface PeriodComparisonParams {
  period?: AnalyticsPeriod;
  date?: string;
}

// ---------------------------------------------------------------------------
// Admin
// ---------------------------------------------------------------------------

export type AdminUser = UserProfile;

export type AdminAccount = Account;

export type AdminCategory = Category;

export interface AdminAccountsQueryParams {
  userId?: number;
  includeDeleted?: boolean;
}

export interface AdminCategoriesQueryParams {
  type?: CategoryType;
  tree?: boolean;
  includeDeleted?: boolean;
}

export interface SeedCategoriesResponse {
  message: string;
  count: number;
}

export interface SecurityAuditLog {
  id: number;
  userId: number | null;
  actorUserId: number | null;
  eventType: SecurityAuditEventType;
  ipAddress: string | null;
  userAgent: string | null;
  details: string | null;
  createdAt: string;
}

export interface AdminAuditLogsQueryParams {
  userId?: number;
  eventType?: SecurityAuditEventType;
  page?: number;
  size?: number;
}

// ---------------------------------------------------------------------------
// Recurring Transactions
// ---------------------------------------------------------------------------

export interface RecurringTransaction {
  id: number;
  userId: number;
  accountId: number;
  accountName: string;
  categoryId: number;
  categoryName: string;
  categoryType: CategoryType;
  amount: MoneyAmount;
  currencyCode: string;
  merchant: string | null;
  location: string | null;
  description: string | null;
  frequency: RecurringFrequency;
  startDate: string;
  endDate: string | null;
  nextExecutionDate: string;
  lastExecutedDate: string | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface RecurringTransactionQueryParams {
  isActive?: boolean;
}

export interface CreateRecurringTransactionRequest {
  accountId: number;
  categoryId: number;
  amount: MoneyAmount;
  currencyCode?: string;
  merchant?: string;
  location?: string;
  description?: string;
  frequency: RecurringFrequency;
  startDate?: string;
  endDate?: string;
  isActive?: boolean;
}

export interface UpdateRecurringTransactionRequest {
  accountId?: number;
  categoryId: number;
  amount: MoneyAmount;
  currencyCode?: string;
  merchant?: string;
  location?: string;
  description?: string;
  frequency: RecurringFrequency;
  startDate?: string;
  endDate?: string;
  nextExecutionDate?: string;
  isActive?: boolean;
}

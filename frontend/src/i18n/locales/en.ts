export const en = {
  // Navigation & Layout
  'nav.dashboard': 'Dashboard',
  'nav.transactions': 'Transactions',
  'nav.accounts': 'Accounts',
  'nav.budgets': 'Budgets',
  'nav.categories': 'Categories',
  'nav.settings': 'Settings',
  'nav.admin': 'Admin',
  'nav.adminConsole': 'Admin Console',
  'nav.overview': 'Overview',
  'nav.planning': 'Planning',
  'nav.skipToMain': 'Skip to main content',
  'nav.primaryNav': 'Primary navigation',
  'nav.sidebarNav': 'Sidebar navigation',
  'nav.mobileNav': 'Mobile navigation',
  'nav.navMenu': 'Navigation menu',
  'nav.openMenu': 'Open navigation menu',
  'nav.closeMenu': 'Close navigation menu',
  'nav.help': 'Help',
  'nav.helpAria': 'Keyboard shortcuts and accounting help',
  'nav.logout': 'Log out',
  'nav.switchToLight': 'Switch to light mode',
  'nav.switchToDark': 'Switch to dark mode',

  // Common
  'common.retry': 'Retry',
  'common.cancel': 'Cancel',
  'common.close': 'Close',
  'common.save': 'Save',
  'common.saveChanges': 'Save Changes',
  'common.edit': 'Edit',
  'common.delete': 'Delete',
  'common.confirmDelete': 'Confirm Delete',
  'common.keepEditing': 'Keep Editing',
  'common.reset': 'Reset',
  'common.clear': 'Clear',
  'common.clearFilters': 'Clear Filters',
  'common.all': 'All',
  'common.active': 'Active',
  'common.inactive': 'Inactive',
  'common.disabled': 'Disabled',
  'common.deleted': 'Deleted',
  'common.default': 'Default',
  'common.custom': 'Custom',
  'common.restore': 'Restore',
  'common.actions': 'Actions',
  'common.status': 'Status',
  'common.type': 'Type',
  'common.date': 'Date',
  'common.amount': 'Amount',
  'common.category': 'Category',
  'common.account': 'Account',
  'common.currency': 'Currency',
  'common.income': 'Income',
  'common.expense': 'Expense',
  'common.daily': 'Daily',
  'common.weekly': 'Weekly',
  'common.monthly': 'Monthly',
  'common.yearly': 'Yearly',
  'common.today': 'Today',
  'common.thisWeek': 'This Week',
  'common.thisMonth': 'This Month',
  'common.thisYear': 'This Year',
  'common.yesterday': 'yesterday',
  'common.lastWeek': 'last week',
  'common.lastMonth': 'last month',
  'common.lastYear': 'last year',
  'common.showingRange': 'Showing {{start}}–{{end}} of {{total}}',
  'common.gotIt': 'Got it',
  'common.add': 'Add',
  'common.show': 'Show',
  'common.hide': 'Hide',
  'common.use': 'Use',
  'common.never': 'Never',
  'common.you': 'You',

  // Account Types
  'accountType.CASH': 'Cash',
  'accountType.BANK': 'Bank',
  'accountType.E_WALLET': 'E-Wallet',
  'accountType.CREDIT_CARD': 'Credit Card',

  // Shortcuts Help Modal
  'shortcuts.title': 'Keyboard Shortcuts & Accounting Help',
  'shortcuts.description':
    'Navigate faster with keyboard controls and review how cashflow totals are calculated.',
  'shortcuts.sectionTitle': 'Keyboard Shortcuts',
  'shortcuts.slash': 'Focus transaction search input (on Transactions page)',
  'shortcuts.newTx':
    'Open Add Transaction modal from any page (when not typing)',
  'shortcuts.help': 'Open this Keyboard Shortcuts & Help dialog',
  'shortcuts.esc': 'Close active modal, drawer, or blur search',
  'shortcuts.undo': 'Undo recent deletion while Undo toast is visible',
  'shortcuts.accountingTitle': 'How Totals Are Calculated',
  'shortcuts.accountingBody':
    'Transactions are recorded as either Income or Expense against an account. Net cashflow equals total Income minus total Expenses for the selected period, and each entry automatically updates your account balance and matching category budgets.',
  'shortcuts.decimalNote':
    'All monetary calculations use exact decimal arithmetic to prevent floating-point rounding drift.',

  // Auth
  'auth.loginTitle': 'Sign in to Valence',
  'auth.loginSubtitle':
    'Access your accounts, budgets, and spending analytics.',
  'auth.emailOrUsername': 'Email or username',
  'auth.emailOrUsernamePlaceholder': 'name@example.com or username',
  'auth.password': 'Password',
  'auth.passwordPlaceholder': 'Enter your password',
  'auth.showPassword': 'Show password',
  'auth.hidePassword': 'Hide password',
  'auth.signIn': 'Sign in',
  'auth.signingIn': 'Signing in...',
  'auth.noAccount': "Don't have an account?",
  'auth.createAccountLink': 'Create an account',
  'auth.loginSuccess': 'Signed in successfully.',
  'auth.loginError':
    'Unable to sign in. Please check your credentials and try again.',
  'auth.registerTitle': 'Create your account',
  'auth.registerSubtitle':
    'Start tracking accounts, budgets, and cashflow in one place.',
  'auth.fullName': 'Full name',
  'auth.fullNamePlaceholder': 'Alex Morgan',
  'auth.username': 'Username',
  'auth.usernamePlaceholder': 'alex_morgan',
  'auth.usernameHint': '3 to 100 characters',
  'auth.emailAddress': 'Email address',
  'auth.emailPlaceholder': 'alex@example.com',
  'auth.passwordMinPlaceholder': 'At least 6 characters',
  'auth.confirmPassword': 'Confirm password',
  'auth.confirmPasswordPlaceholder': 'Re-enter your password',
  'auth.showConfirmPassword': 'Show confirm password',
  'auth.hideConfirmPassword': 'Hide confirm password',
  'auth.createAccount': 'Create account',
  'auth.creatingAccount': 'Creating account...',
  'auth.alreadyHaveAccount': 'Already have an account?',
  'auth.registerSuccess': 'Account created. Welcome to Valence!',
  'auth.registerSuccessLogin':
    'Account created! Please sign in with your new credentials.',
  'auth.registerError':
    'Unable to create your account. Please verify your details and try again.',

  // Dashboard
  'dashboard.title': 'Dashboard',
  'dashboard.subtitle':
    'Cashflow summary, account balances, and spending analytics.',
  'dashboard.budgetAlertSingular': '{{count}} budget alert',
  'dashboard.budgetAlertPlural': '{{count}} budget alerts',
  'dashboard.addTransaction': 'Add Transaction',
  'dashboard.periodAria': 'Dashboard analytics period',
  'dashboard.recentTitle': 'Recent Transactions',
  'dashboard.recentSubtitle': 'Latest 5 recorded entries across all accounts',
  'dashboard.viewAll': 'View all',
  'dashboard.recentErrorTitle': 'Unable to load recent transactions',
  'dashboard.recentErrorDesc':
    'Your latest transactions could not be fetched right now.',
  'dashboard.recentEmptyTitle': 'No transactions yet',
  'dashboard.recentEmptyDesc':
    'Add your first income or expense to start tracking cashflow.',
  'dashboard.kpiAria': 'Key financial metrics',
  'dashboard.kpiErrorTitle': 'Unable to load summary metrics',
  'dashboard.kpiErrorDesc':
    "We couldn't fetch your latest balances and period totals.",
  'dashboard.totalNetWorth': 'Total Net Worth',
  'dashboard.netCashflowLabel': '{{period}} Net Cashflow:',
  'dashboard.activeAccountSingular': '{{count}} active account',
  'dashboard.activeAccountPlural': '{{count}} active accounts',
  'dashboard.periodIncome': '{{period}} Income',
  'dashboard.periodExpenses': '{{period}} Expenses',
  'dashboard.noIncomeRecorded': 'No income recorded',
  'dashboard.deltaVs': '{{delta}} vs {{previous}}',
  'dashboard.deficitRate': 'Deficit {{rate}}%',
  'dashboard.savedRate': 'Saved {{rate}}%',
  'dashboard.accountsHeading': 'Accounts',
  'dashboard.manageAccounts': 'Manage accounts',
  'dashboard.accountsErrorTitle': 'Could not load accounts',
  'dashboard.accountsErrorDesc': 'Account balances are temporarily unavailable.',
  'dashboard.accountsEmptyTitle': 'No active accounts yet',
  'dashboard.accountsEmptyDesc':
    'Add your bank, cash, or e-wallet account to start tracking balances.',
  'dashboard.addAccount': 'Add Account',
  'dashboard.balanceHistoryTitle': 'Balance History',
  'dashboard.balanceHistoryFallbackDesc':
    'Track cumulative balance movement over time',
  'dashboard.balanceHistoryDesc': '{{account}} · {{start}} to {{end}}',
  'dashboard.allAccounts': 'All Accounts',
  'dashboard.accountScopeAria': 'Account scope for balance history',
  'dashboard.intervalAria': 'Balance history interval',
  'dashboard.openingBalance': 'Opening Balance',
  'dashboard.closingBalance': 'Closing Balance',
  'dashboard.netChange': 'Net Change',
  'dashboard.balance': 'Balance',
  'dashboard.balanceHistoryErrorTitle': 'Unable to load balance history',
  'dashboard.balanceHistoryErrorDesc':
    'Please retry to fetch your historical balance curve.',
  'dashboard.balanceHistoryEmptyTitle': 'No balance history points yet',
  'dashboard.balanceHistoryEmptyDesc':
    'Record transactions to visualize how your balance evolves over time.',
  'dashboard.spendingMixTitle': 'Spending Mix',
  'dashboard.spendingMixDesc': 'Category share of expenses',
  'dashboard.spendingMixRange': ' · {{start}} to {{end}}',
  'dashboard.deficitBadge': 'Deficit ({{rate}}%)',
  'dashboard.savingsBadge': 'Savings {{rate}}%',
  'dashboard.spendingMixErrorTitle': 'Unable to load spending mix',
  'dashboard.spendingMixErrorDesc':
    'Category breakdown is temporarily unavailable.',
  'dashboard.spendingMixEmptyTitle': 'No expenses in this period',
  'dashboard.spendingMixEmptyDesc':
    'Once you log expenses, your category distribution will appear here.',
  'dashboard.totalSpent': 'Total Spent',
  'dashboard.spendingMixBarAria': 'Spending mix percentage bar',
  'dashboard.topCategoriesTitle': 'Top Spending Categories',
  'dashboard.topCategoriesDesc': 'Top {{count}} of {{total}} categories',
  'dashboard.topCategoriesFallbackDesc':
    'Highest expense categories in this period',
  'dashboard.allCategories': 'All categories',
  'dashboard.topCategoriesErrorTitle': 'Unable to load top categories',
  'dashboard.topCategoriesErrorDesc':
    'Ranked category data is temporarily unavailable.',
  'dashboard.topCategoriesEmptyTitle': 'No top categories yet',
  'dashboard.topCategoriesEmptyDesc':
    'Log expense transactions to see your highest spending categories.',
  'dashboard.txCountSingular': '{{count}} transaction',
  'dashboard.txCountPlural': '{{count}} transactions',

  // Transactions
  'transactions.title': 'Transactions',
  'transactions.subtitle':
    'Search, filter, and manage your income and expense entries.',
  'transactions.toolbarAria': 'Transaction filters and actions',
  'transactions.searchPlaceholder': 'Search merchant, notes...',
  'transactions.searchAria': 'Search transactions',
  'transactions.clearSearch': 'Clear search',
  'transactions.clearSelection': 'Clear Selection',
  'transactions.deleteSelected': 'Delete Selected ({{count}})',
  'transactions.exportCsv': 'Export CSV',
  'transactions.exportedCsv': 'Exported {{count}} transactions to CSV',
  'transactions.addTransaction': 'Add Transaction',
  'transactions.filterTypeAria': 'Filter by transaction type',
  'transactions.allTypes': 'All Types',
  'transactions.filterCategoryAria': 'Filter by category',
  'transactions.allCategories': 'All Categories',
  'transactions.filterAccountAria': 'Filter by account',
  'transactions.allAccounts': 'All Accounts',
  'transactions.moreFilters': 'More Filters',
  'transactions.startDate': 'Start Date',
  'transactions.endDate': 'End Date',
  'transactions.minAmount': 'Min Amount',
  'transactions.maxAmount': 'Max Amount',
  'transactions.activeFiltersAria': 'Active filters',
  'transactions.removeFilterAria': 'Remove filter {{label}}',
  'transactions.errorTitle': 'Could not load transactions',
  'transactions.errorDesc':
    'There was a problem fetching your ledger. Please try again.',
  'transactions.emptyFilteredTitle': 'No matching transactions',
  'transactions.emptyFilteredDesc':
    'Try adjusting or clearing your active filters to see more results.',
  'transactions.emptyTitle': 'No transactions recorded yet',
  'transactions.emptyDesc':
    'Add your first income or expense transaction to start tracking your cashflow.',
  'transactions.sortDate': 'Sort: Date',
  'transactions.sortAmount': 'Sort: Amount',
  'transactions.tableCaption':
    'Transactions ledger showing date, merchant or description, category, account, and amount',
  'transactions.selectAllAria': 'Select all transactions on this page',
  'transactions.details': 'Details',
  'transactions.selectTxAria': 'Select transaction {{label}}',
  'transactions.editTxAria': 'Edit {{label}}',
  'transactions.selectedCount': '{{count}} selected',
  'transactions.bulkSelectionAria': 'Bulk selection actions',
  'transactions.restoredSingular': 'Transaction restored',
  'transactions.restoredPlural': '{{count}} transactions restored',
  'transactions.restoreError': 'Could not restore deleted transaction(s).',
  'transactions.deletedSingle': 'Transaction deleted',
  'transactions.deletedMultipleSingular': '{{count}} transaction deleted',
  'transactions.deletedMultiplePlural': '{{count}} transactions deleted',
  'transactions.deleteSelectedError': 'Could not delete selected transactions.',
  'transactions.bulkDeleteTitleSingular':
    'Delete {{count}} selected transaction?',
  'transactions.bulkDeleteTitlePlural':
    'Delete {{count}} selected transactions?',
  'transactions.bulkDeleteDesc':
    'This will remove the selected entries from your ledger and recalculate affected account balances.',
  'transactions.bulkDeleteBtnSingular': 'Delete {{count}} Transaction',
  'transactions.bulkDeleteBtnPlural': 'Delete {{count}} Transactions',
  'transactions.bulkDeleteUndoNote':
    'You can undo this deletion immediately after confirming via the Undo notification.',
  'transactions.modalEditTitle': 'Edit Transaction',
  'transactions.modalAddTitle': 'Add Transaction',
  'transactions.modalEditDesc':
    'Update transaction details or remove it from your ledger.',
  'transactions.modalAddDesc': 'Record a new income or expense transaction.',
  'transactions.saveTransaction': 'Save Transaction',
  'transactions.updated': 'Transaction updated',
  'transactions.added': 'Transaction added',
  'transactions.updateError':
    'Could not update transaction. Please check your inputs.',
  'transactions.createError':
    'Could not create transaction. Please check your inputs.',
  'transactions.deleteError': 'Could not delete transaction.',
  'transactions.deleteConfirmTitle': 'Delete this transaction?',
  'transactions.deleteConfirmDesc':
    'Account balance and budget totals will recalculate automatically.',
  'transactions.transactionType': 'Transaction Type',
  'transactions.selectAccount': 'Select account',
  'transactions.selectCategory': 'Select category',
  'transactions.accountBalanceLabel': 'Account balance:',
  'transactions.budgetLabel': 'Budget ({{name}}):',
  'transactions.budgetOver': '{{amount}} over',
  'transactions.budgetLeft': '{{amount}} left',
  'transactions.impactPlaceholder':
    'Select an account and enter an amount to preview balance impact.',
  'transactions.moreDetails': 'More details',
  'transactions.merchant': 'Merchant',
  'transactions.merchantPlaceholder': 'e.g. Highlands Coffee',
  'transactions.location': 'Location',
  'transactions.locationPlaceholder': 'e.g. District 1, HCMC',
  'transactions.notesLabel': 'Notes / Description',
  'transactions.notesPlaceholder': 'Optional details about this transaction...',

  // Accounts & Bank Sync
  'accounts.title': 'Accounts',
  'accounts.subtitle':
    'Track cash, bank accounts, e-wallets, and credit cards across your net worth.',
  'accounts.addAccount': 'Add Account',
  'accounts.totalNetWorthActive': 'Total Net Worth (Active Accounts)',
  'accounts.accountCountSingular': '({{count}} account)',
  'accounts.accountCountPlural': '({{count}} accounts)',
  'accounts.activeCount': '{{count}} active',
  'accounts.inactiveCount': '{{count}} inactive',
  'accounts.filterAria': 'Filter accounts by type',
  'accounts.errorTitle': 'Could not load accounts',
  'accounts.errorDesc':
    "We couldn't retrieve your accounts right now. Please try again.",
  'accounts.emptyTitle': 'No accounts yet',
  'accounts.emptyDesc':
    'Add your first cash wallet, bank account, e-wallet, or credit card to start tracking balances.',
  'accounts.emptyTypeTitle': 'No {{type}} accounts',
  'accounts.emptyTypeDesc':
    'Try switching to All accounts or create a new account of this type.',
  'accounts.showAllAccounts': 'Show All Accounts',
  'accounts.initialBalanceShort': 'Initial: {{amount}} · {{currency}}',
  'accounts.editAria': 'Edit {{name}}',
  'accounts.deltaBadge': 'Delta: {{amount}}',
  'accounts.inSync': 'In Sync',
  'accounts.noSepayBalance': 'No SePay balance',
  'accounts.hideAccountNumber': 'Hide full account number',
  'accounts.showAccountNumber': 'Show full account number',
  'accounts.autoSync': 'Auto-sync',
  'accounts.toggleAutoSyncAria': 'Toggle auto-sync for {{name}}',
  'accounts.sepayLabel': 'SePay:',
  'accounts.notReported': 'Not reported',
  'accounts.syncedLabel': 'Synced: {{time}}',
  'accounts.syncNow': 'Sync Now',
  'accounts.webhookMode': 'Webhook mode',
  'accounts.reconcile': 'Reconcile',
  'accounts.autoSyncEnabled': 'Auto-sync enabled for {{name}}',
  'accounts.autoSyncPaused': 'Auto-sync paused for {{name}}',
  'accounts.autoSyncError': 'Could not update auto-sync setting.',
  'accounts.syncSuccess':
    'Synced: {{imported}} imported, {{matched}} matched, {{skipped}} skipped.',
  'accounts.syncError':
    'Manual SePay sync failed. Check your SEPAY_API_TOKEN or try again.',
  'accounts.modalEditTitle': 'Edit Account',
  'accounts.modalAddTitle': 'Add Account',
  'accounts.modalEditDesc':
    'Update account details or deactivate/remove this account.',
  'accounts.modalAddDesc':
    'Create a cash, bank, e-wallet, or credit card account.',
  'accounts.createAccount': 'Create Account',
  'accounts.accountName': 'Account Name',
  'accounts.accountNamePlaceholder': 'e.g. Vietcombank Checking',
  'accounts.accountType': 'Account Type',
  'accounts.initialBalance': 'Initial Balance',
  'accounts.initialBalanceHintCreate':
    'Starting balance for this account (cannot be changed later).',
  'accounts.initialBalanceHintEdit':
    'Initial balance cannot be modified after account creation. Add a transaction to adjust the current balance.',
  'accounts.accentColor': 'Accent Color (optional)',
  'accounts.selectColorAria': 'Select color {{color}}',
  'accounts.isActiveLabel':
    'Account is active (included in Net Worth and transaction selectors)',
  'accounts.createdToast': 'Account "{{name}}" created',
  'accounts.updatedToast': 'Account "{{name}}" updated',
  'accounts.deletedToast': 'Account "{{name}}" deleted',
  'accounts.createError':
    'Could not create account. Please verify your inputs.',
  'accounts.updateError': 'Could not update account. Please check your inputs.',
  'accounts.deleteError': 'Could not delete account.',
  'accounts.sepayLinkFailedCreate':
    'Account "{{name}}" created, but SePay link failed. Open Edit Account to retry.',
  'accounts.sepayLinkFailedUpdate':
    'Account "{{name}}" updated, but SePay link update failed.',
  'accounts.sepayAccountNumberRequired':
    'Bank account number is required when linking SePay.',
  'accounts.deleteConfirmTitle': 'Delete "{{name}}"?',
  'accounts.deleteConfirmDesc':
    'This account will be deactivated and hidden from your active accounts list. Existing transactions remain preserved in history.',
  'accounts.drawerDefaultTitle': 'Account Details',
  'accounts.drawerDesc':
    'Balances, metadata, and latest transactions for this account.',
  'accounts.drawerCloseAria': 'Close account details',
  'accounts.drawerErrorTitle': 'Could not load account details',
  'accounts.drawerErrorDesc':
    'The account information is temporarily unavailable.',
  'accounts.currentBalance': 'Current Balance',
  'accounts.created': 'Created',
  'accounts.lastUpdated': 'Last Updated',
  'accounts.recentTransactions': 'Recent Transactions',
  'accounts.viewAllTransactions': 'View all transactions',
  'accounts.drawerTxErrorDesc': 'Recent activity could not be fetched right now.',
  'accounts.drawerTxEmpty': 'No transactions recorded for this account yet.',

  // Bank Sync (SePay)
  'bankSync.linkedAccountsAria': 'Linked bank accounts',
  'bankSync.errorTitle': 'Could not load bank sync mappings',
  'bankSync.errorDesc':
    "We couldn't retrieve your SePay bank mappings right now.",
  'bankSync.valenceBalance': 'Valence Balance',
  'bankSync.sepayReportedBalance': 'SePay Reported Balance',
  'bankSync.lastSynced': 'Last synced: {{time}}',
  'bankSync.webhookModeHint': 'Webhook mode (API v2 token not set)',
  'bankSync.removeMappingTitle': 'Remove this bank mapping?',
  'bankSync.removeMappingDesc':
    'New SePay transfers will no longer sync here, but all existing imported transactions remain preserved.',
  'bankSync.confirmRemove': 'Confirm Remove',
  'bankSync.mappingRemoved':
    'Bank mapping removed. Existing transactions remain preserved.',
  'bankSync.deleteMappingError': 'Could not delete bank mapping.',
  'bankSync.syncDisabledTitle':
    'Set SEPAY_API_TOKEN on the server to enable manual API v2 sync',
  'bankSync.reconcileBalance': 'Reconcile Balance',
  'bankSync.linkWithSepay': 'Link with SePay',
  'bankSync.linked': 'Linked',
  'bankSync.linkWithSepayDesc':
    'Automatically import transfers from this bank account via SePay.',
  'bankSync.loadFromSepay': 'Load from SePay',
  'bankSync.fetchRemoteError':
    'Could not fetch SePay accounts. Enter your bank account details manually.',
  'bankSync.selectSepayAccount': 'Select a SePay account to autofill',
  'bankSync.noRemoteAccounts':
    'No bank accounts returned by SePay API v2. Enter the details manually below.',
  'bankSync.bankAccountNumber': 'Bank Account Number',
  'bankSync.bankAccountNumberPlaceholder': 'e.g. 0987654321',
  'bankSync.gatewayOptional': 'Bank / Gateway (optional)',
  'bankSync.gatewayPlaceholder': 'e.g. MBBank',
  'bankSync.subAccountOptional': 'Sub-account / VA (optional)',
  'bankSync.subAccountPlaceholder':
    'Leave blank unless using a virtual account',
  'bankSync.enableAutoSyncCheckbox':
    'Enable automatic webhook sync for this account',
  'bankSync.modalEditTitle': 'Edit Bank Mapping',
  'bankSync.modalCreateTitle': 'Link Bank Account (SePay)',
  'bankSync.modalEditDesc':
    'Update bank account matching details or toggle automatic webhook sync.',
  'bankSync.modalCreateDesc':
    'Map a real bank account in SePay to one of your Valence accounts.',
  'bankSync.saveMapping': 'Save Mapping',
  'bankSync.linkAccount': 'Link Account',
  'bankSync.valenceAccount': 'Valence Account',
  'bankSync.selectAccountPlaceholder': 'Select an account...',
  'bankSync.valenceAccountHintEdit':
    'Linked Valence account cannot be changed after creation.',
  'bankSync.valenceAccountHintCreate':
    'Bank accounts are listed first. Incoming SePay transfers will be recorded here.',
  'bankSync.importFromSepayApi': 'Import from SePay API',
  'bankSync.importFromSepayDesc':
    'Autofill bank gateway, account number, and SePay ID.',
  'bankSync.fetchFromSepay': 'Fetch from SePay',
  'bankSync.noRemoteAccountsShort': 'No bank accounts returned by SePay API.',
  'bankSync.gatewayLabel': 'Bank / Gateway',
  'bankSync.gatewayExamples': 'e.g. Vietcombank, MBBank, ACB',
  'bankSync.subAccountLabel': 'Sub-Account / Virtual Account (optional)',
  'bankSync.subAccountHint':
    'Only needed if you receive transfers via a SePay Virtual Account (VA).',
  'bankSync.autoSyncModalCheckbox':
    'Enable automatic webhook sync (record incoming & outgoing bank transfers)',
  'bankSync.mappingUpdated': 'Updated SePay mapping for {{name}}',
  'bankSync.mappingCreated': 'Linked {{gateway}} account to {{name}}',
  'bankSync.mappingUpdateError':
    'Could not update bank mapping. Please check your inputs.',
  'bankSync.mappingCreateError':
    'Could not create bank mapping. Please check your inputs.',
  'bankSync.reconcileTitle': 'Reconcile Account Balance',
  'bankSync.reconcileDesc':
    'Align your Valence account balance with your real bank statement.',
  'bankSync.valenceCurrentBalance': 'Valence Current Balance',
  'bankSync.asOf': 'As of {{time}}',
  'bankSync.notReportedByBank': 'Not reported by bank (e.g. MBBank)',
  'bankSync.reconcileExplain':
    "Reconciling adjusts this account's initial balance so its current balance matches the target amount. Existing transactions and reports stay untouched.",
  'bankSync.useSepayTitle': 'Use SePay reported balance',
  'bankSync.targetLabel': 'Target: {{amount}}',
  'bankSync.useSepayBtn': 'Use SePay Balance',
  'bankSync.manualBalanceLabel': 'Or enter actual bank balance ({{currency}})',
  'bankSync.manualBalancePlaceholder': 'e.g. 10500000',
  'bankSync.manualBalanceHint':
    'Useful when your bank does not report accumulated balance or after missed transfers.',
  'bankSync.applyManualBalance': 'Apply Manual Balance',
  'bankSync.reconcileSepayError':
    'Could not reconcile balance using SePay reported balance.',
  'bankSync.reconcileManualError':
    'Could not apply manual balance reconciliation.',
  'bankSync.reconcileSuccess': 'Reconciled "{{name}}" to {{amount}}',

  // Budgets
  'budgets.title': 'Budgets',
  'budgets.subtitle':
    'Track spending limits and threshold alerts across categories.',
  'budgets.createBudget': 'Create Budget',
  'budgets.filterPeriodAria': 'Filter budgets by period',
  'budgets.currencyBudgets': '{{currency}} Budgets',
  'budgets.spentTotalLimit': 'Spent / Total Limit',
  'budgets.overTotalLimit': '{{amount}} over total limit',
  'budgets.leftOverall': '{{amount}} left overall',
  'budgets.activeAlerts': 'Active Alerts',
  'budgets.allOnTrack': 'All on track',
  'budgets.attentionNeeded': 'Attention needed',
  'budgets.nearLimit': 'Near limit',
  'budgets.noThresholdAlerts': 'No budgets at or above 80% threshold.',
  'budgets.alertsBreakdown': '{{exceeded}} exceeded · {{warning}} warning',
  'budgets.errorTitle': 'Unable to load budgets',
  'budgets.errorDesc':
    'Your budgets could not be fetched right now. Please try again.',
  'budgets.emptyTitle': 'No active budgets yet',
  'budgets.emptyDesc':
    'Create a daily, weekly, monthly, or yearly spending limit to monitor categories and receive threshold alerts.',
  'budgets.emptyPeriodTitle': 'No {{period}} budgets',
  'budgets.emptyPeriodDesc':
    'Try switching to another period filter or create a new budget for this period.',
  'budgets.showAllPeriods': 'Show All Periods',
  'budgets.allExpenseCategories': 'All Expense Categories',
  'budgets.allExpenseCategoriesOverall': 'All Expense Categories (Overall)',
  'budgets.exceeded': 'Exceeded',
  'budgets.warning': 'Warning',
  'budgets.onTrack': 'On track',
  'budgets.progressError': 'Unable to load live budget progress.',
  'budgets.currentPeriod': 'Current period',
  'budgets.liveSpent': 'Live spent',
  'budgets.statusAndBalance': 'Status & balance',
  'budgets.overBudgetBy': 'Over budget by {{amount}}',
  'budgets.remainingAmount': '{{amount}} remaining',
  'budgets.timeRemaining': 'Time remaining',
  'budgets.hideProgress': 'Hide progress',
  'budgets.viewProgress': 'View progress',
  'budgets.activeAlertsBannerTitle': 'Active Budget Alerts ({{count}})',
  'budgets.exceededCount': '{{count}} exceeded',
  'budgets.warningCount': '{{count}} warning',
  'budgets.modalEditTitle': 'Edit Budget',
  'budgets.modalCreateTitle': 'Create Budget',
  'budgets.modalEditDesc':
    'Adjust spending limits, timeframe, or deactivate this budget.',
  'budgets.modalCreateDesc':
    'Set a spending limit for an expense category or overall spending.',
  'budgets.updated': 'Budget updated',
  'budgets.created': 'Budget created',
  'budgets.deleted': 'Budget deleted',
  'budgets.updateError': 'Could not update budget. Please check your inputs.',
  'budgets.createError': 'Could not create budget. Please check your inputs.',
  'budgets.deleteError': 'Could not delete budget.',
  'budgets.deleteConfirmTitle': 'Delete budget "{{name}}"?',
  'budgets.deleteConfirmDesc':
    'This removes the budget from active tracking. Existing transactions will not be affected.',
  'budgets.budgetName': 'Budget Name',
  'budgets.budgetNamePlaceholder': 'e.g. Monthly Groceries',
  'budgets.expenseCategory': 'Expense Category',
  'budgets.expenseCategoryHint': 'Only expense categories can have budgets.',
  'budgets.period': 'Period',
  'budgets.limitAmount': 'Limit Amount',
  'budgets.currencyCode': 'Currency Code',
  'budgets.currencyCodeHint':
    '3-letter ISO code (defaults to your profile currency).',
  'budgets.startDateHint': 'Optional. Defaults to today on creation.',
  'budgets.endDateHint': 'Optional. Defaults to end of period on creation.',
  'budgets.activeBudget': 'Active budget',
  'budgets.activeBudgetHint':
    'Uncheck to pause this budget without deleting it.',
  'budgets.hiddenWarning':
    'Inactive budgets or budgets with an end date before today ({{date}}) will not appear in the active budgets list.',

  // Categories
  'categories.title': 'Categories',
  'categories.subtitle':
    'Manage system defaults and custom 2-level income and expense categories.',
  'categories.addCategory': 'Add Category',
  'categories.typeAria': 'Category type',
  'categories.viewModeAria': 'Category view mode',
  'categories.tree': 'Tree',
  'categories.flat': 'Flat',
  'categories.searchAria': 'Search categories',
  'categories.searchPlaceholder': 'Search categories...',
  'categories.clearSearchAria': 'Clear category search',
  'categories.errorTitle': 'Could not load categories',
  'categories.errorDesc':
    'Category data is temporarily unavailable. Please try again.',
  'categories.emptyTitle': 'No {{type}} categories yet',
  'categories.emptyDesc':
    'Create a custom category to start organizing your transactions.',
  'categories.emptySearchTitle': 'No matching categories',
  'categories.emptySearchDesc': 'No {{type}} categories match "{{query}}".',
  'categories.clearSearch': 'Clear Search',
  'categories.subcategorySingular': '{{count}} subcategory',
  'categories.subcategoryPlural': '{{count}} subcategories',
  'categories.parentLabel': 'Parent: {{name}}',
  'categories.addSubcategory': 'Add Subcategory',
  'categories.defaultCannotEdit': 'Default system categories cannot be edited',
  'categories.defaultCannotDelete':
    'Default system categories cannot be deleted',
  'categories.modalEditTitle': 'Edit Category',
  'categories.modalAddSubTitle': 'Add Subcategory under "{{name}}"',
  'categories.modalAddTitle': 'Add Category',
  'categories.modalEditDesc':
    'Modify category properties or soft-delete this custom category.',
  'categories.modalAddDesc':
    'Organize your income and expense categories up to 2 levels deep.',
  'categories.createCategory': 'Create Category',
  'categories.noneRoot': 'None (Root Category)',
  'categories.defaultSuffix': '{{name}} (Default)',
  'categories.updated': 'Category "{{name}}" updated',
  'categories.created': 'Category "{{name}}" created',
  'categories.deleted': 'Category "{{name}}" deleted',
  'categories.updateError':
    'Could not update category. Please check your inputs.',
  'categories.createError':
    'Could not create category. Please check your inputs.',
  'categories.deleteError': 'Could not delete category.',
  'categories.deleteConfirmTitle': 'Delete "{{name}}"?',
  'categories.deleteCascadeWarningSingular':
    'Warning: This category has {{count}} subcategory. Deleting it will also cascade-delete all subcategories.',
  'categories.deleteCascadeWarningPlural':
    'Warning: This category has {{count}} subcategories. Deleting it will also cascade-delete all subcategories.',
  'categories.deleteSoftDesc':
    'This custom category will be soft-deleted and hidden from new transactions.',
  'categories.categoryName': 'Category Name',
  'categories.categoryNamePlaceholder': 'e.g. Groceries, Freelance',
  'categories.categoryType': 'Category Type',
  'categories.lockedHasSubs': 'Locked because this category has subcategories.',
  'categories.parentCategory': 'Parent Category',
  'categories.parentCannotNest':
    'Cannot nest a category that already contains subcategories.',
  'categories.parentSubMoveHint':
    'Subcategories can be moved to another parent category of the same type, but cannot be promoted to root.',
  'categories.parentOptionalHint':
    'Optional. Select a root category to make this a subcategory.',
  'categories.lockedBannerSingular':
    'Type and parent category are locked while this category has {{count}} subcategory.',
  'categories.lockedBannerPlural':
    'Type and parent category are locked while this category has {{count}} subcategories.',
  'categories.iconName': 'Icon Name (optional)',
  'categories.iconPlaceholder': 'e.g. shopping-bag, coffee',
  'categories.color': 'Color (optional)',

  // Settings
  'settings.title': 'Account Settings',
  'settings.subtitle':
    'Manage your personal details, appearance, password, and active device sessions.',
  'settings.profileSectionAria': 'Profile and appearance',
  'settings.securitySectionAria': 'Security and password',
  'settings.sessionsSectionAria': 'Active sessions',
  'settings.loadingProfile': 'Loading profile settings',
  'settings.loadProfileErrorTitle': 'Could not load profile',
  'settings.loadProfileErrorDesc':
    'An unexpected error occurred while loading your profile.',
  'settings.roleAdmin': 'Administrator',
  'settings.roleUser': 'Member',
  'settings.emailVerified': 'Email verified',
  'settings.emailUnverified': 'Email unverified',
  'settings.appearance': 'Appearance',
  'settings.appearanceDesc':
    'Choose between Light and Dark theme for the application.',
  'settings.colorThemeAria': 'Color theme',
  'settings.light': 'Light',
  'settings.dark': 'Dark',
  'settings.avatarLabel': 'Profile photo',
  'settings.uploadPhoto': 'Upload photo',
  'settings.changePhoto': 'Change photo',
  'settings.removePhoto': 'Remove photo',
  'settings.avatarHint': 'JPG, PNG, or WebP. Max size 2 MB.',
  'settings.avatarInvalidType':
    'Please choose a JPG, PNG, or WebP image file.',
  'settings.avatarTooLarge': 'Image must be 2 MB or smaller.',
  'settings.avatarUploadSuccess': 'Profile photo updated.',
  'settings.avatarUploadError':
    'Unable to upload profile photo. Please try again.',
  'settings.avatarRemoveSuccess': 'Profile photo removed.',
  'settings.avatarRemoveError':
    'Unable to remove profile photo. Please try again.',
  'settings.fullName': 'Full name',
  'settings.fullNamePlaceholder': 'Your full name',
  'settings.phoneNumber': 'Phone number',
  'settings.defaultCurrency': 'Default currency',
  'settings.language': 'Language',
  'settings.timezone': 'Timezone',
  'settings.saveProfile': 'Save profile',
  'settings.profileUpdated': 'Profile and preferences updated.',
  'settings.profileUpdateError':
    'Unable to update profile. Please try again.',
  'settings.changePasswordTitle': 'Change Password',
  'settings.changePasswordDesc':
    'Use a strong password between 6 and 128 characters.',
  'settings.currentPassword': 'Current password',
  'settings.currentPasswordPlaceholder': 'Enter current password',
  'settings.newPassword': 'New password',
  'settings.newPasswordPlaceholder': 'At least 6 characters',
  'settings.confirmNewPassword': 'Confirm new password',
  'settings.confirmNewPasswordPlaceholder': 'Re-enter new password',
  'settings.updatePassword': 'Update password',
  'settings.passwordUpdated': 'Password updated successfully.',
  'settings.currentPasswordIncorrect': 'Current password is incorrect',
  'settings.passwordUpdateError':
    'Unable to update password. Please check your inputs and try again.',
  'settings.activeSessionsTitle': 'Active Sessions',
  'settings.activeSessionsDesc':
    'Devices currently signed in with an active refresh session.',
  'settings.loadingSessions': 'Loading active sessions',
  'settings.sessionsErrorTitle': 'Could not load active sessions',
  'settings.sessionsErrorDesc':
    'An unexpected error occurred while fetching your sessions.',
  'settings.noSessionsTitle': 'No active sessions',
  'settings.noSessionsDesc':
    'There are no active refresh token sessions associated with your account.',
  'settings.expiringSoon': 'Expiring soon',
  'settings.unknownIp': 'Unknown IP',
  'settings.signedInAt': 'Signed in:',
  'settings.expiresAt': 'Expires:',
  'settings.revoke': 'Revoke',
  'settings.revokeTitle': 'Revoke active session',
  'settings.revokeDesc':
    'This will immediately invalidate the session for {{device}} ({{ip}}).',
  'settings.revokeSessionBtn': 'Revoke session',
  'settings.browserOs': 'Browser / OS:',
  'settings.ipAddress': 'IP address:',
  'settings.revokeNote':
    'The device will need to sign in again when its current access token expires.',
  'settings.sessionRevoked': 'Session revoked successfully.',
  'settings.sessionRevokeError':
    'Unable to revoke session. Please try again.',

  // Admin
  'admin.title': 'Admin Console',
  'admin.subtitle':
    'Manage user access, recover soft-deleted accounts, and maintain system default categories.',
  'admin.tabsAria': 'Admin console sections',
  'admin.tabUsers': 'Users',
  'admin.tabAccounts': 'Accounts',
  'admin.tabCategories': 'Default Categories',
  'admin.searchUsers': 'Search users',
  'admin.searchUsersPlaceholder': 'Search by ID, username, email, or name...',
  'admin.allUsersCount': 'All active & disabled ({{count}})',
  'admin.activeUsersCount': 'Active ({{count}})',
  'admin.disabledUsersCount': 'Disabled ({{count}})',
  'admin.restoreUserById': 'Restore User by ID',
  'admin.usersErrorTitle': 'Unable to load users',
  'admin.usersErrorDesc': 'An error occurred while fetching system users.',
  'admin.noUsersFound': 'No users found',
  'admin.noUsersMatch': 'No users match your filters',
  'admin.noUsersEmptyDesc':
    'Soft-deleted users can still be restored using their numeric user ID.',
  'admin.noUsersFilterDesc':
    'Try adjusting your search query or status filter.',
  'admin.userCol': 'User',
  'admin.roleCol': 'Role',
  'admin.lastLoginCol': 'Last Login',
  'admin.disable': 'Disable',
  'admin.enable': 'Enable',
  'admin.softDelete': 'Soft Delete',
  'admin.cannotDisableSelf':
    'Cannot disable your own signed-in admin account',
  'admin.cannotDeleteSelf':
    'Cannot soft-delete your own signed-in admin account',
  'admin.disableUserTitle': 'Disable user "{{username}}"?',
  'admin.enableUserTitle': 'Enable user "{{username}}"?',
  'admin.deleteUserTitle': 'Soft-delete user "{{username}}"?',
  'admin.confirmAction': 'Confirm action',
  'admin.disableUserBtn': 'Disable User',
  'admin.enableUserBtn': 'Enable User',
  'admin.deleteUserBtn': 'Soft Delete User',
  'admin.disableUserDesc':
    'Disabling {{username}} immediately revokes all active refresh tokens and prevents new sign-ins until re-enabled.',
  'admin.enableUserDesc':
    'Enabling {{username}} restores their ability to sign in to the application.',
  'admin.deleteUserDesc':
    'Soft-deleting {{username}} deactivates the user, revokes all refresh tokens, and removes them from the active user list. You can recover them later via Restore User by ID.',
  'admin.userDisabledToast': 'User "{{username}}" has been disabled.',
  'admin.userEnabledToast': 'User "{{username}}" has been enabled.',
  'admin.userDeletedToast': 'User "{{username}}" has been soft-deleted.',
  'admin.userStatusError': 'Failed to update user status.',
  'admin.restoreUserDesc':
    'Restore a soft-deleted user account and reactivate access.',
  'admin.restoreUserBtn': 'Restore User',
  'admin.userIdLabel': 'User ID',
  'admin.userIdHint':
    'Enter the numeric ID of the soft-deleted user (soft-deleted users are excluded from GET /admin/users).',
  'admin.userRestoredToast': 'User #{{id}} has been restored and reactivated.',
  'admin.userRestoreError':
    'Failed to restore user. Verify the user ID exists.',
  'admin.filterByUser': 'Filter by user',
  'admin.allUsersOption': 'All users',
  'admin.filterByUserId': 'Or filter by numeric User ID',
  'admin.invalidUserIdError': 'Enter a positive integer User ID',
  'admin.includeDeletedAccounts': 'Include deleted accounts',
  'admin.invalidUserIdTitle': 'Invalid User ID filter',
  'admin.invalidUserIdDesc': 'User ID must be a positive whole number.',
  'admin.clearUserId': 'Clear User ID',
  'admin.userNotFoundTitle': 'User not found',
  'admin.userNotFoundDesc': 'No user exists with ID #{{id}}.',
  'admin.accountsErrorTitle': 'Unable to load accounts',
  'admin.accountsErrorDesc':
    'An error occurred while fetching system accounts.',
  'admin.clearFilter': 'Clear Filter',
  'admin.noAccountsFound': 'No accounts found',
  'admin.noAccountsDeletedDesc':
    'No active or soft-deleted accounts matched the current filter.',
  'admin.noAccountsActiveDesc':
    'No active accounts matched the current filter. Enable "Include deleted accounts" to inspect soft-deleted accounts.',
  'admin.ownerCol': 'Owner',
  'admin.restoreAccountBtn': 'Restore Account',
  'admin.restoreAccountTitle': 'Restore account "{{name}}"?',
  'admin.restoreAccountDefaultTitle': 'Restore account',
  'admin.restoreAccountDesc':
    'Restoring {{name}} clears its soft-deletion timestamp and marks the account active again with current balance {{balance}}.',
  'admin.accountRestoredToast': 'Account "{{name}}" has been restored.',
  'admin.accountRestoreError': 'Failed to restore account.',
  'admin.layout': 'Layout',
  'admin.treeView': 'Tree view',
  'admin.flatList': 'Flat list',
  'admin.includeDeleted': 'Include deleted',
  'admin.seedDefaults': 'Seed Defaults',
  'admin.newDefaultCategory': 'New Default Category',
  'admin.categoriesErrorTitle': 'Unable to load default categories',
  'admin.categoriesErrorDesc':
    'An error occurred while fetching system default categories.',
  'admin.noCategoriesFound': 'No default categories found',
  'admin.noCategoriesDesc':
    'Seed the built-in system defaults or create a new default category.',
  'admin.hierarchyStatusCol': 'Hierarchy & Status',
  'admin.root': 'Root',
  'admin.subcategory': 'Subcategory',
  'admin.deleteCategoryTitle': 'Delete default category "{{name}}"?',
  'admin.deleteCategoryDefaultTitle': 'Delete default category',
  'admin.deleteCategoryBtn': 'Delete Category',
  'admin.deleteCategoryCascadeSingular':
    'Soft-deleting {{name}} will also cascade and soft-delete {{count}} active subcategory.',
  'admin.deleteCategoryCascadePlural':
    'Soft-deleting {{name}} will also cascade and soft-delete {{count}} active subcategories.',
  'admin.deleteCategoryRootDesc':
    'Soft-deleting {{name}} will cascade and soft-delete any subcategories belonging to it.',
  'admin.deleteCategorySubDesc':
    'Soft-deleting {{name}} hides this default subcategory from users until restored.',
  'admin.restoreCategoryTitle': 'Restore default category "{{name}}"?',
  'admin.restoreCategoryDefaultTitle': 'Restore default category',
  'admin.restoreCategoryBtn': 'Restore Category',
  'admin.restoreCategoryRootDesc':
    'Restoring {{name}} makes this default category active again and also restores its subcategories.',
  'admin.restoreCategorySubDesc':
    'Restoring {{name}} makes this default category active again.',
  'admin.seedModalTitle': 'Seed Default Categories',
  'admin.seedModalDesc':
    'Populate built-in system income and expense categories.',
  'admin.runSeed': 'Run Seed',
  'admin.seedBody':
    'Missing system default categories and subcategories will be created automatically.',
  'admin.seedOverrideLabel':
    'Overwrite existing default category icons and colors',
  'admin.seedOverrideHint':
    'When enabled, existing default categories also update their icon and color to seed defaults.',
  'admin.categoryDeletedToast': 'Default category "{{name}}" soft-deleted.',
  'admin.categoryDeleteError': 'Failed to delete default category.',
  'admin.categoryRestoredToast': 'Default category "{{name}}" restored.',
  'admin.categoryRestoreError': 'Failed to restore default category.',
  'admin.seedSuccessToast': '{{message}} ({{count}} categories seeded/updated).',
  'admin.seedError': 'Failed to seed default categories.',
  'admin.editDefaultCategory': 'Edit Default Category',
  'admin.defaultCategoryModalDesc':
    'System default categories are shared across all users and support up to 2 hierarchy levels.',
  'admin.categoryUpdatedToast': 'Default category "{{name}}" updated.',
  'admin.categoryCreatedToast': 'Default category "{{name}}" created.',
  'admin.categorySaveError':
    'Unable to save default category. Please check your input.',
  'admin.selectParentError':
    'Select an active parent category of the same type.',
  'admin.subTypeMustMatch': 'Subcategory type must match its parent category.',
  'admin.hasSubsCannotChangeType':
    'Categories with subcategories cannot change type.',
  'admin.rootHasSubsCannotNest':
    'Root categories with active subcategories cannot be nested.',
  'admin.parentRootOrActiveHint':
    'Leave as root or choose an active root parent.',
  'admin.iconHint': 'Lucide icon identifier (max 50 chars).',
  'admin.colorHexLabel': 'Color Hex (optional)',
  'admin.colorHexHint': 'Optional 3- or 6-digit hex color.',
  'admin.tabAuditLogs': 'Audit Logs',
  'admin.unlock': 'Unlock',
  'admin.cannotUnlockSelf': 'Cannot unlock your own signed-in admin account',
  'admin.unlockUserTitle': 'Unlock user "{{username}}"?',
  'admin.unlockUserBtn': 'Unlock User',
  'admin.unlockUserDesc':
    'Unlocking {{username}} resets failed login attempts and clears any temporary account lockout immediately.',
  'admin.userUnlockedToast': 'User "{{username}}" has been unlocked.',
  'admin.auditFilterUserId': 'Filter by User ID',
  'admin.auditFilterEventType': 'Event Type',
  'admin.allEventTypes': 'All event types',
  'admin.auditLogsErrorTitle': 'Unable to load security audit logs',
  'admin.auditLogsErrorDesc':
    'An error occurred while fetching security audit logs.',
  'admin.auditLogsEmptyTitle': 'No audit logs found',
  'admin.auditLogsEmptyDesc':
    'No security audit events match the current filter.',
  'admin.auditTimestampCol': 'Timestamp',
  'admin.auditEventCol': 'Event',
  'admin.auditTargetUserCol': 'Target User',
  'admin.auditActorCol': 'Actor',
  'admin.auditIpCol': 'IP Address',
  'admin.auditDetailsCol': 'Details',

  // Navigation & Common additions
  'nav.recurring': 'Recurring',
  'common.none': 'None',

  // Auth Verification & Password Reset
  'auth.email': 'Email address',
  'auth.forgotPasswordLink': 'Forgot password?',
  'auth.verifyEmailLink': 'Verify email',
  'auth.forgotPasswordTitle': 'Forgot your password?',
  'auth.forgotPasswordSubtitle':
    'Enter your email address and we will send you a password reset link.',
  'auth.sendResetLink': 'Send reset link',
  'auth.sendingResetLink': 'Sending reset link...',
  'auth.forgotPasswordSentDefault':
    'If an account exists for that email, a password reset link has been sent.',
  'auth.forgotPasswordError':
    'Unable to request a password reset. Please try again.',
  'auth.haveResetTokenLink': 'I already have a reset token',
  'auth.tryAnotherEmail': 'Try another email',
  'auth.backToLogin': 'Back to sign in',
  'auth.resetPasswordTitle': 'Reset your password',
  'auth.resetPasswordSubtitle':
    'Enter your reset token and choose a new password.',
  'auth.resetTokenLabel': 'Reset token',
  'auth.resetTokenPlaceholder': 'Paste the token from your email',
  'auth.newPasswordLabel': 'New password',
  'auth.newPasswordPlaceholder': 'At least 6 characters',
  'auth.resetPasswordSubmit': 'Reset password',
  'auth.resettingPassword': 'Resetting password...',
  'auth.resetPasswordSuccess':
    'Password has been reset successfully. You can now sign in.',
  'auth.resetPasswordError':
    'Unable to reset password. The token may be invalid or expired.',
  'auth.requestNewLink': 'Request a new link',
  'auth.verifyEmailTitle': 'Verify your email',
  'auth.verifyEmailSubtitle':
    'Confirm your email address using the verification link or token.',
  'auth.verifyingEmail': 'Verifying your email address...',
  'auth.verifyEmailSuccess': 'Your email address has been verified.',
  'auth.verifyEmailError':
    'Verification failed. The token may be invalid or expired.',
  'auth.continueToLogin': 'Continue to sign in',
  'auth.verificationTokenLabel': 'Verification token',
  'auth.verificationTokenPlaceholder': 'Paste the token from your email',
  'auth.verifyEmailSubmit': 'Verify email',
  'auth.resendVerificationTitle': 'Need a new verification link?',
  'auth.resendVerificationSubtitle':
    'Enter your account email and we will send a fresh verification link.',
  'auth.resendVerificationSubmit': 'Resend verification email',
  'auth.resendVerificationSent':
    'If an unverified account exists for that email, a verification link has been sent.',
  'auth.resendVerificationError':
    'Unable to resend verification email. Please try again.',
  'settings.emailUnverifiedBannerTitle': 'Your email is not verified',
  'settings.emailUnverifiedBannerDesc':
    'Verify your email address to secure your account and enable password recovery.',

  // Recurring Transactions
  'recurring.title': 'Recurring Transactions',
  'recurring.subtitle':
    'Automate scheduled bills, subscriptions, and regular income.',
  'recurring.newSchedule': 'New Schedule',
  'recurring.activeCountLabel': 'Active schedules',
  'recurring.pausedCountLabel': 'Paused schedules',
  'recurring.nextDueLabel': 'Next scheduled run',
  'recurring.searchLabel': 'Search schedules',
  'recurring.searchPlaceholder':
    'Search by merchant, category, account, or note...',
  'recurring.filterAll': 'All schedules ({{count}})',
  'recurring.filterActive': 'Active ({{count}})',
  'recurring.filterPaused': 'Paused ({{count}})',
  'recurring.loadErrorTitle': 'Unable to load recurring schedules',
  'recurring.loadErrorDesc':
    'An error occurred while fetching your recurring transactions.',
  'recurring.emptyTitle': 'No recurring schedules yet',
  'recurring.emptyDesc':
    'Create a recurring schedule to automatically record regular bills or income.',
  'recurring.noMatchTitle': 'No schedules match your filters',
  'recurring.noMatchDesc':
    'Try clearing your search query or changing the status filter.',
  'recurring.scheduleCol': 'Schedule',
  'recurring.accountCol': 'Account',
  'recurring.nextRunCol': 'Next Run',
  'recurring.paused': 'Paused',
  'recurring.pauseAction': 'Pause',
  'recurring.resumeAction': 'Resume',
  'recurring.freqDaily': 'Daily',
  'recurring.freqWeekly': 'Weekly',
  'recurring.freqMonthly': 'Monthly',
  'recurring.freqYearly': 'Yearly',
  'recurring.createTitle': 'Create Recurring Schedule',
  'recurring.createSubtitle':
    'Set up an automatically recurring income or expense transaction.',
  'recurring.editTitle': 'Edit Recurring Schedule',
  'recurring.editSubtitle':
    'Update the amount, frequency, or next execution date for this schedule.',
  'recurring.createBtn': 'Create Schedule',
  'recurring.accountLabel': 'Account',
  'recurring.categoryLabel': 'Category',
  'recurring.amountLabel': 'Amount',
  'recurring.frequencyLabel': 'Frequency',
  'recurring.startDateLabel': 'Start Date',
  'recurring.endDateLabel': 'End Date (optional)',
  'recurring.nextExecutionDateLabel': 'Next Execution Date',
  'recurring.merchantLabel': 'Merchant (optional)',
  'recurring.merchantPlaceholder': 'e.g. Netflix, Landlord',
  'recurring.locationLabel': 'Location (optional)',
  'recurring.locationPlaceholder': 'e.g. Online',
  'recurring.descriptionLabel': 'Description (optional)',
  'recurring.descriptionPlaceholder': 'Optional note about this schedule',
  'recurring.isActiveLabel': 'Schedule is active',
  'recurring.createdToast': 'Recurring schedule created.',
  'recurring.updatedToast': 'Recurring schedule updated.',
  'recurring.pausedToast': 'Recurring schedule paused.',
  'recurring.resumedToast': 'Recurring schedule resumed.',
  'recurring.deletedToast': 'Recurring schedule deleted.',
  'recurring.saveError': 'Unable to save recurring schedule.',
  'recurring.deleteError': 'Unable to delete recurring schedule.',
  'recurring.deleteConfirmTitle': 'Delete recurring schedule?',
  'recurring.deleteConfirmDesc':
    'This stops future automatic transactions for this schedule. Past transactions already recorded will remain intact.',
} as const;

export type TranslationKey = keyof typeof en;
